import assert from 'assert';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { Event } from '../src/models/Event.js';
import { Registration } from '../src/models/Registration.js';
import { Pass } from '../src/models/Pass.js';
import { ScanRecord } from '../src/models/ScanRecord.js';
import { qrPassService } from '../src/modules/passes/qrPass.service.js';
import { assertSafeTestEnvironment } from './helpers/testSafetyGuard.js';
import {
  getEventLiveAttendanceStats,
  handleOnlineScan,
  prepareOfflineEvent,
  getAdmittedPassDeltas,
  getScannerLiveFeed,
  handleResetScannerAttendance
} from '../src/modules/scanner/scanner.controller.js';

function createMockRes() {
  return {
    statusCode: 200,
    headers: {},
    data: null,
    ended: false,
    status(code) {
      this.statusCode = code;
      return this;
    },
    set(k, v) {
      this.headers[k.toLowerCase()] = v;
      return this;
    },
    setHeader(k, v) {
      this.headers[k.toLowerCase()] = v;
      return this;
    },
    json(payload) {
      this.data = payload;
      return this;
    },
    end() {
      this.ended = true;
      return this;
    }
  };
}

async function runConcurrencyTests() {
  console.log('=== RUNNING 10-DEVICE SCANNER CONCURRENCY & CACHE TESTS ===\n');
  assertSafeTestEnvironment({ requireSafeFlag: false });
  await mongoose.connect(env.MONGO_URI, { family: 4, serverSelectionTimeoutMS: 15000 });

  const eventId = 'prog-scan-conc-test';
  const cleanup = async () => {
    await Pass.deleteMany({ eventId });
    await Registration.deleteMany({ programId: eventId });
    await ScanRecord.deleteMany({ eventId });
    await Event.deleteMany({ id: eventId });
  };

  await cleanup();

  try {
    await Event.create({
      id: eventId,
      slug: eventId,
      name: 'Scanner Concurrency Stress Event',
      date: '2026-12-28',
      time: '8:30 PM',
      venue: 'Main Arena',
      city: 'Surat',
      capacity: 500,
      isActive: true
    });

    // Seed 6 approved registrations + passes
    const passes = [];
    for (let i = 1; i <= 6; i++) {
      const reg = await Registration.create({
        inquiryId: `TEST-CONC-0${i}`,
        programId: eventId,
        programName: 'Scanner Concurrency Stress Event',
        programDate: '2026-12-28',
        husbandName: `PartnerA${i}`,
        wifeName: `PartnerB${i}`,
        surname: 'Tester',
        phoneNumber: `982519000${i}`,
        status: 'approved',
        attendance: 'unmarked'
      });
      const pass = await qrPassService.ensurePass(reg, { id: eventId });
      passes.push(pass);
    }

    // 1. Concurrent /prepare requests (8 devices simultaneously) coalesce cleanly & set ETag
    {
      const prepResults = await Promise.all(
        Array.from({ length: 8 }, () => {
          const res = createMockRes();
          return prepareOfflineEvent({ body: { eventId }, headers: {} }, res).then(() => res);
        })
      );
      for (const r of prepResults) {
        assert.strictEqual(r.statusCode, 200);
        assert.strictEqual(r.data?.success, true);
        assert.strictEqual(Object.keys(r.data?.roster || {}).length, 6);
        assert.ok(r.headers.etag, 'Prepare response must emit ETag');
      }
      console.log('  ✓ 8 concurrent /prepare requests coalesced cleanly and emitted deterministic ETag');
    }

    // 2. Prime live stats cache, then admit 3 different passes across different gates
    {
      const initialStats = await getEventLiveAttendanceStats(eventId);
      assert.strictEqual(initialStats.totalConfirmed, 6);
      assert.strictEqual(initialStats.presentCount, 0);

      for (let i = 0; i < 3; i++) {
        const res = createMockRes();
        await handleOnlineScan(
          {
            body: {
              qrToken: passes[i].qrToken,
              eventId,
              deviceId: `GATE-DEV-${i + 1}`,
              deviceSequence: 1
            },
            headers: {},
            query: {},
            user: { role: 'STAFF', username: `guard_${i + 1}` }
          },
          res
        );
        assert.strictEqual(res.statusCode, 200);
        assert.strictEqual(res.data?.result, 'VALID');
        assert.strictEqual(res.data?.liveStats?.presentCount, i + 1, 'Cached liveStats presentCount must stay exact without flushing cache');
      }

      // 3. Same pass scanned concurrently by 5 devices at exact millisecond -> exactly 1 VALID, 4 ALREADY_SCANNED
      const raceRes = await Promise.all(
        Array.from({ length: 5 }, (_, idx) => {
          const res = createMockRes();
          return handleOnlineScan(
            {
              body: {
                qrToken: passes[3].qrToken,
                eventId,
                deviceId: `RACE-DEV-${idx + 1}`,
                deviceSequence: 1
              },
              headers: {},
              query: {},
              user: { role: 'STAFF', username: `race_guard_${idx + 1}` }
            },
            res
          ).then(() => res);
        })
      );
      const validWinners = raceRes.filter((r) => r.data?.result === 'VALID');
      const dupRejects = raceRes.filter((r) => r.data?.result === 'ALREADY_SCANNED');
      assert.strictEqual(validWinners.length, 1, 'Exactly 1 concurrent scanner may admit a pass');
      assert.strictEqual(dupRejects.length, 4, 'Other 4 concurrent devices must reject as ALREADY_SCANNED');
      console.log('  ✓ Online scans keep liveStats cache hot and 5-way race yields 1 VALID + 4 ALREADY_SCANNED');
    }

    // 4. Multi-device deltas & feed caching + 304 ETag + reset invalidation
    {
      const deltaRes = createMockRes();
      await getAdmittedPassDeltas(
        { query: { eventId, since: String(Date.now() - 60 * 1000) }, headers: {} },
        deltaRes
      );
      assert.strictEqual(deltaRes.statusCode, 200);
      assert.strictEqual(deltaRes.data?.count, 4, 'All 4 admitted passes must appear in deltas immediately');

      const feedRes1 = createMockRes();
      await getScannerLiveFeed({ query: { eventId }, headers: {} }, feedRes1);
      assert.strictEqual(feedRes1.statusCode, 200);
      assert.ok(feedRes1.headers.etag, 'Live feed must include ETag');
      assert.ok((feedRes1.data?.feed?.length || 0) >= 4);

      const feedRes304 = createMockRes();
      await getScannerLiveFeed(
        { query: { eventId }, headers: { 'if-none-match': feedRes1.headers.etag } },
        feedRes304
      );
      assert.strictEqual(feedRes304.statusCode, 304, 'Matching ETag must return lightweight 304 Not Modified');

      // Ensure reset clears all caches cleanly
      const resetRes = createMockRes();
      await handleResetScannerAttendance(
        { body: { eventId }, user: { role: 'SUPER_ADMIN' } },
        resetRes
      );
      assert.strictEqual(resetRes.statusCode, 200);
      assert.strictEqual(resetRes.data?.stats?.presentCount, 0);

      const deltaAfterReset = createMockRes();
      await getAdmittedPassDeltas(
        { query: { eventId, since: String(Date.now() - 60 * 1000) }, headers: {} },
        deltaAfterReset
      );
      assert.strictEqual(deltaAfterReset.data?.count, 0, 'Reset must immediately clear delta cache');
      console.log('  ✓ Deltas & feed caching, 304 ETag handling, and Super Admin reset invalidation all verified');
    }

    console.log('\nALL 10-DEVICE SCANNER CONCURRENCY & CACHE TESTS PASSED.');
  } finally {
    await cleanup();
    await mongoose.disconnect();
  }
}

runConcurrencyTests().catch((err) => {
  console.error('Concurrency test failed:', err);
  process.exit(1);
});
