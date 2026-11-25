import assert from 'assert';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import {
  buildScannerEventConfig,
  handleOnlineScan,
  prepareOfflineEvent,
  handleOfflineSync,
  handleManualAttendance,
  getScannerStats,
  handleResetScannerAttendance,
  getAdmittedPassDeltas,
  getScannerStations,
  createScannerStation,
  handleStationLogin,
  getScannerLiveFeed,
  getStationAccessToken
} from '../src/modules/scanner/scanner.controller.js';
import { markAttendance } from '../src/modules/registrations/admin-registration.controller.js';
import { qrPassService, canonicalStringify } from '../src/modules/passes/qrPass.service.js';
import { eventService } from '../src/modules/events/event.service.js';
import { Event } from '../src/models/Event.js';
import { Registration } from '../src/models/Registration.js';
import { Pass } from '../src/models/Pass.js';
import { ScannerStation } from '../src/models/ScannerStation.js';
import { ScanRecord } from '../src/models/ScanRecord.js';

function createMockRes() {
  return {
    statusCode: 200,
    headers: {},
    data: null,
    set(k, v) { this.headers[k] = v; },
    setHeader(k, v) { this.headers[k] = v; },
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.data = payload; return this; },
    end() { return this; }
  };
}

function createMockReq({ body = {}, query = {}, params = {}, user = { username: 'bruteforce_admin', role: 'SUPER_ADMIN' } } = {}) {
  return {
    body,
    query,
    params,
    headers: {},
    user,
    protocol: 'https',
    get(header) {
      if (String(header).toLowerCase() === 'host') return 'www.ekdujekeliye.in';
      return '';
    }
  };
}

function verifyTokenWithSpki(qrToken, publicKeySpkiBase64) {
  const [encoded, sig] = String(qrToken || '').split('.');
  if (!encoded || !sig) return false;
  const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
  const canonicalJson = canonicalStringify(payload);
  const derBuf = Buffer.from(publicKeySpkiBase64, 'base64');
  const pubKey = crypto.createPublicKey({ key: derBuf, format: 'der', type: 'spki' });
  const sigBuf = Buffer.from(sig, 'base64url');
  return crypto.verify(null, Buffer.from(canonicalJson, 'utf8'), pubKey, sigBuf);
}

async function cleanupFixtures() {
  await Event.deleteMany({ id: /^prog-bf-/ });
  await Registration.deleteMany({ inquiryId: /^TEST-BF-/ });
  await Pass.deleteMany({ inquiryId: /^TEST-BF-/ });
  await Pass.deleteMany({ eventId: /^prog-bf-/ });
  await ScannerStation.deleteMany({ eventId: /^prog-bf-/ });
  await ScanRecord.deleteMany({ eventId: /^prog-bf-/ });
  eventService.invalidateCache();
}

async function runBruteForceSuite() {
  console.log('===============================================================');
  console.log('EVENT-DAY SCANNER BRUTE-FORCE & EDGE-CASE STRESS SUITE');
  console.log('===============================================================\n');

  await mongoose.connect(env.MONGO_URI);
  await cleanupFixtures();

  try {
    // 1. Seed 6 Dec & 13 Dec mirror events (2 categories each, no separate gates)
    const dec06 = await Event.create({
      id: 'prog-bf-dec06',
      slug: 'bf-seminar-dec-06',
      sequenceNumber: 9,
      name: 'Ek Duje Ke Liye - Sardar Patel Smruti Bhavan (Mock 6 Dec)',
      date: '2026-12-06',
      time: '8:30 PM',
      venue: 'Sardar Patel Smruti Bhavan, Surat',
      capacity: 535,
      status: 'upcoming',
      isMegaEvent: false,
      hasZones: true,
      zones: [
        { id: 'zone-warm-hug', name: 'Warm Hug', price: 1500, capacity: 435, gate: '', badge: 'Classic Couple Pass' },
        { id: 'zone-pure-love', name: 'Pure Love', price: 3000, capacity: 100, gate: '', badge: 'Premium Couple Pass' }
      ]
    });

    const dec13 = await Event.create({
      id: 'prog-bf-dec13',
      slug: 'bf-seminar-dec-13',
      sequenceNumber: 10,
      name: 'Ek Duje Ke Liye - Sanjeev Kumar Auditorium (Mock 13 Dec)',
      date: '2026-12-13',
      time: '8:30 PM',
      venue: 'Sanjeev Kumar Auditorium, Surat',
      capacity: 550,
      status: 'upcoming',
      isMegaEvent: false,
      hasZones: true,
      zones: [
        { id: 'zone-warm-hug', name: 'Warm Hug', price: 1500, capacity: 450, gate: '', badge: 'Classic Couple Pass' },
        { id: 'zone-pure-love', name: 'Pure Love', price: 3000, capacity: 100, gate: '', badge: 'Premium Couple Pass' }
      ]
    });
    eventService.invalidateCache();

    // =========================================================================
    // BATCH 1: Station Fleet, Auth, Paused Guard, Pairing URL & Event Config
    // =========================================================================
    console.log('[Batch 1] Guard auth, station setup & dynamic eventConfig...');
    const s1Res = createMockRes();
    await createScannerStation(createMockReq({
      body: { eventId: dec06.id, stationNumber: 1, name: 'Main Desk 01', gate: '', allowedTiers: ['ALL'], quota: 0, operatorName: 'Guard Mahesh', operatorPhone: '9800000001', pin: '1111' }
    }), s1Res);
    assert.strictEqual(s1Res.statusCode, 200);
    assert.strictEqual(s1Res.data.station.gate, 'All Gates');

    const s2Res = createMockRes();
    await createScannerStation(createMockReq({
      body: { eventId: dec06.id, stationNumber: 2, name: 'Pure Love Desk', gate: '', allowedTiers: ['PL'], quota: 2, operatorPhone: '9800000002', pin: '2222' }
    }), s2Res);
    assert.strictEqual(s2Res.statusCode, 200);

    const s3Res = createMockRes();
    await createScannerStation(createMockReq({
      body: { eventId: dec06.id, stationNumber: 3, name: 'Backup Paused Desk', gate: '', allowedTiers: ['ALL'], quota: 0, operatorPhone: '9800000003', pin: '3333' }
    }), s3Res);
    await ScannerStation.updateOne({ eventId: dec06.id, stationNumber: 3 }, { $set: { status: 'PAUSED' } });

    const sDec13 = createMockRes();
    await createScannerStation(createMockReq({
      body: { eventId: dec13.id, stationNumber: 1, name: 'Dec 13 Main Desk', gate: '', allowedTiers: ['ALL'], quota: 0, operatorPhone: '9800000004', pin: '4444' }
    }), sDec13);

    // Wrong PIN -> 401
    const badPinRes = createMockRes();
    await handleStationLogin(createMockReq({ body: { eventId: dec06.id, mobile: '9800000001', pin: '9999' } }), badPinRes);
    assert.strictEqual(badPinRes.statusCode, 401);

    // Unknown phone -> 404
    const badPhoneRes = createMockRes();
    await handleStationLogin(createMockReq({ body: { eventId: dec06.id, mobile: '9899999999', pin: '1111' } }), badPhoneRes);
    assert.strictEqual(badPhoneRes.statusCode, 404);

    // Paused station -> 403
    const pausedRes = createMockRes();
    await handleStationLogin(createMockReq({ body: { eventId: dec06.id, mobile: '9800000003', pin: '3333' } }), pausedRes);
    assert.strictEqual(pausedRes.statusCode, 403);

    // Valid Guard Login -> 200 + token + dynamic eventConfig
    const loginRes = createMockRes();
    await handleStationLogin(createMockReq({ body: { eventId: dec13.id, mobile: '9800000004', pin: '4444' } }), loginRes);
    assert.strictEqual(loginRes.statusCode, 200);
    assert.ok(loginRes.data.token);
    assert.deepStrictEqual(loginRes.data.eventConfig.categories.map(c => c.id), ['WH', 'PL']);
    assert.deepStrictEqual(loginRes.data.eventConfig.gates, []);

    // Access token link includes event query parameter
    const tokRes = createMockRes();
    await getStationAccessToken(createMockReq({ params: { stationNumber: '1' }, query: { eventId: dec13.id } }), tokRes);
    assert(tokRes.data.scannerUrl.includes(`event=${dec13.id}`), 'Pairing URL must carry target eventId');
    console.log('  ✓ Batch 1 passed');

    // =========================================================================
    // BATCH 2: All QR Formats + Adversarial No-500 Tests + Auto-Heal on Scan
    // =========================================================================
    console.log('[Batch 2] Testing QR formats, WhatsApp pass URL, auto-heal & adversarial inputs...');
    const regFormats = [];
    for (let i = 1; i <= 5; i++) {
      const reg = await Registration.create({
        inquiryId: `TEST-BF-WH-${String(i).padStart(3, '0')}`,
        husbandName: `Husband${i}`,
        wifeName: `Wife${i}`,
        surname: 'Patel',
        phoneNumber: `981000000${i}`,
        programId: dec06.id,
        programDate: dec06.date,
        zoneId: 'zone-warm-hug',
        zoneName: 'Warm Hug',
        zonePrice: 1500,
        status: 'approved',
        attendance: 'unmarked'
      });
      // Leave i === 5 WITHOUT pre-created Pass doc to verify auto-heal during gate scan
      const pass = i < 5 ? await qrPassService.ensurePass(reg, dec06) : null;
      regFormats.push({ reg, pass });
    }

    // 2a. Valid Ed25519 qrToken
    const qr1Res = createMockRes();
    await handleOnlineScan(createMockReq({ body: { qrToken: regFormats[0].pass.qrToken, eventId: dec06.id, deviceId: 'DEV-A', stationNumber: 1 } }), qr1Res);
    assert.strictEqual(qr1Res.data.result, 'VALID');
    assert.strictEqual(qr1Res.data.gate, null);

    // 2b. Raw passId string
    const qr2Res = createMockRes();
    await handleOnlineScan(createMockReq({ body: { qrToken: regFormats[1].pass.passId, eventId: dec06.id, deviceId: 'DEV-A', stationNumber: 1 } }), qr2Res);
    assert.strictEqual(qr2Res.data.result, 'VALID');

    // 2c. Lowercase raw inquiryId
    const qr3Res = createMockRes();
    await handleOnlineScan(createMockReq({ body: { qrToken: regFormats[2].reg.inquiryId.toLowerCase(), eventId: dec06.id, deviceId: 'DEV-A', stationNumber: 1 } }), qr3Res);
    assert.strictEqual(qr3Res.data.result, 'VALID');

    // 2d. WhatsApp Pass URL containing query token & punctuation
    const qr4Res = createMockRes();
    await handleOnlineScan(createMockReq({
      body: { qrToken: `https://www.ekdujekeliye.in/pass/${regFormats[3].reg.inquiryId}?token=abc.def+123`, eventId: dec06.id, deviceId: 'DEV-A', stationNumber: 1 }
    }), qr4Res);
    assert.strictEqual(qr4Res.data.result, 'VALID');

    // 2e. Auto-Heal: approved registration missing Pass document gets auto-issued and admitted on scan
    const qr5Res = createMockRes();
    await handleOnlineScan(createMockReq({ body: { qrToken: regFormats[4].reg.inquiryId, eventId: dec06.id, deviceId: 'DEV-A', stationNumber: 1 } }), qr5Res);
    assert.strictEqual(qr5Res.data.result, 'VALID', 'Approved registration without Pass doc must auto-heal & admit');

    // 2f. Adversarial non-EDKL barcodes (UPI, regex injection, corrupt base64) -> zero 500 errors
    const adversarialInputs = [
      'upi://pay?pa=merchant@okaxis&pn=Shop(2026)&am=1500&tn=Tea+Snacks*',
      '^$.*+?()[{\\|',
      'EK09-WH-(01)',
      'invalidbase64.invalidsig.extra',
      '{{broken}}.sig',
      '<script>alert(1)</script>'
    ];
    for (const badQr of adversarialInputs) {
      const badRes = createMockRes();
      await handleOnlineScan(createMockReq({ body: { qrToken: badQr, eventId: dec06.id, deviceId: 'DEV-A', stationNumber: 1 } }), badRes);
      assert.strictEqual(badRes.statusCode, 200, `Adversarial QR caused HTTP ${badRes.statusCode}: ${badQr}`);
      assert.strictEqual(badRes.data.result, 'INVALID_SIGNATURE');
    }
    console.log('  ✓ Batch 2 passed (all QR formats + auto-heal + 6 adversarial inputs without 500)');

    // =========================================================================
    // BATCH 3: Concurrency Race Condition Brute Force (10 Parallel Online + 5 Parallel Manual)
    // =========================================================================
    console.log('[Batch 3] Concurrency race-condition brute force (10 parallel scans + 5 manual)...');
    const raceRegOnline = await Registration.create({
      inquiryId: 'TEST-BF-RACE-01',
      husbandName: 'Race1H',
      wifeName: 'Race1W',
      surname: 'Shah',
      phoneNumber: '9820000001',
      programId: dec06.id,
      zoneId: 'zone-warm-hug',
      zoneName: 'Warm Hug',
      zonePrice: 1500,
      status: 'approved'
    });
    const racePassOnline = await qrPassService.ensurePass(raceRegOnline, dec06);

    const beforeRaceStation = await ScannerStation.findOne({ eventId: dec06.id, stationNumber: 1 }).lean();
    const parallelOnlineResults = await Promise.all(
      Array.from({ length: 10 }, (_, idx) => {
        const r = createMockRes();
        return handleOnlineScan(
          createMockReq({
            body: { qrToken: racePassOnline.qrToken, eventId: dec06.id, deviceId: `RACE-DEV-${idx}`, stationNumber: 1 }
          }),
          r
        ).then(() => r.data);
      })
    );
    const validOnlineWins = parallelOnlineResults.filter((x) => x.result === 'VALID').length;
    const dupOnlineBlocks = parallelOnlineResults.filter((x) => x.result === 'ALREADY_SCANNED').length;
    assert.strictEqual(validOnlineWins, 1, `Expected strictly 1 VALID win in 10-way race, got ${validOnlineWins}`);
    assert.strictEqual(dupOnlineBlocks, 9, `Expected 9 ALREADY_SCANNED blocks, got ${dupOnlineBlocks}`);
    const afterRaceStation = await ScannerStation.findOne({ eventId: dec06.id, stationNumber: 1 }).lean();
    assert.strictEqual(afterRaceStation.admittedCount, beforeRaceStation.admittedCount + 1, 'Station admittedCount must increment by strictly 1');

    // Manual concurrent race
    const raceRegManual = await Registration.create({
      inquiryId: 'TEST-BF-RACE-02',
      husbandName: 'Race2H',
      wifeName: 'Race2W',
      surname: 'Shah',
      phoneNumber: '9820000002',
      programId: dec06.id,
      zoneId: 'zone-warm-hug',
      zoneName: 'Warm Hug',
      zonePrice: 1500,
      status: 'approved'
    });
    const racePassManual = await qrPassService.ensurePass(raceRegManual, dec06);
    const parallelManualResults = await Promise.all(
      Array.from({ length: 5 }, (_, idx) => {
        const r = createMockRes();
        return handleManualAttendance(
          createMockReq({
            body: { identifier: raceRegManual.inquiryId, eventId: dec06.id, deviceId: `MANUAL-RACE-${idx}`, stationNumber: 1 }
          }),
          r
        ).then(() => r.data);
      })
    );
    const validManualWins = parallelManualResults.filter((x) => x.result === 'VALID').length;
    const dupManualBlocks = parallelManualResults.filter((x) => x.result === 'ALREADY_SCANNED').length;
    assert.strictEqual(validManualWins, 1, `Expected strictly 1 manual VALID win in 5-way race, got ${validManualWins}`);
    assert.strictEqual(dupManualBlocks, 4, `Expected 4 manual ALREADY_SCANNED blocks, got ${dupManualBlocks}`);
    console.log('  ✓ Batch 3 passed (10-way QR race: 1/9, 5-way manual race: 1/4)');

    // =========================================================================
    // BATCH 4: Same-Device 8s Echo vs Cross-Device Duplicate + 4s Debounce
    // =========================================================================
    console.log('[Batch 4] Same-device echo vs cross-device duplicate & debounce...');
    const echoReg = await Registration.create({
      inquiryId: 'TEST-BF-ECHO-01',
      husbandName: 'EchoH',
      wifeName: 'EchoW',
      surname: 'Desai',
      phoneNumber: '9830000001',
      programId: dec06.id,
      zoneId: 'zone-warm-hug',
      zoneName: 'Warm Hug',
      status: 'approved'
    });
    const echoPass = await qrPassService.ensurePass(echoReg, dec06);

    const e1 = createMockRes();
    await handleOnlineScan(createMockReq({ body: { qrToken: echoPass.qrToken, eventId: dec06.id, deviceId: 'SAME-PHONE', stationNumber: 1 } }), e1);
    assert.strictEqual(e1.data.result, 'VALID');
    const admittedAfterFirst = (await ScannerStation.findOne({ eventId: dec06.id, stationNumber: 1 }).lean()).admittedCount;

    const eEcho = createMockRes();
    await handleOnlineScan(createMockReq({ body: { qrToken: echoPass.qrToken, eventId: dec06.id, deviceId: 'SAME-PHONE', stationNumber: 1 } }), eEcho);
    assert.strictEqual(eEcho.data.result, 'VALID');
    assert(eEcho.data.message.includes('Already verified on this scanner'));
    const admittedAfterEcho = (await ScannerStation.findOne({ eventId: dec06.id, stationNumber: 1 }).lean()).admittedCount;
    assert.strictEqual(admittedAfterEcho, admittedAfterFirst, 'Same-device echo must NOT double increment station admittedCount');

    // Different device -> ALREADY_SCANNED + debounce on immediate 2nd try
    const eDup1 = createMockRes();
    await handleOnlineScan(createMockReq({ body: { qrToken: echoPass.qrToken, eventId: dec06.id, deviceId: 'OTHER-PHONE', stationNumber: 1 } }), eDup1);
    assert.strictEqual(eDup1.data.result, 'ALREADY_SCANNED');
    const dupCount1 = (await ScannerStation.findOne({ eventId: dec06.id, stationNumber: 1 }).lean()).duplicateCount;

    const eDup2 = createMockRes();
    await handleOnlineScan(createMockReq({ body: { qrToken: echoPass.qrToken, eventId: dec06.id, deviceId: 'OTHER-PHONE', stationNumber: 1 } }), eDup2);
    assert.strictEqual(eDup2.data.result, 'ALREADY_SCANNED');
    const dupCount2 = (await ScannerStation.findOne({ eventId: dec06.id, stationNumber: 1 }).lean()).duplicateCount;
    assert.strictEqual(dupCount2, dupCount1, '4-second duplicate debounce on same second device must avoid counter inflation');
    console.log('  ✓ Batch 4 passed');

    // =========================================================================
    // BATCH 5: Category Restriction & Station Quota Enforcement (6 Dec)
    // =========================================================================
    console.log('[Batch 5] Category mismatch (WH -> PL-only) and station quota=2 enforcement...');
    const regWH6 = await Registration.create({
      inquiryId: 'TEST-BF-WH-099',
      husbandName: 'Wh99',
      wifeName: 'Mrs99',
      surname: 'Joshi',
      phoneNumber: '9840000099',
      programId: dec06.id,
      zoneId: 'zone-warm-hug',
      zoneName: 'Warm Hug',
      status: 'approved'
    });
    const passWH6 = await qrPassService.ensurePass(regWH6, dec06);

    const plPasses = [];
    for (let i = 1; i <= 3; i++) {
      const reg = await Registration.create({
        inquiryId: `TEST-BF-PL-00${i}`,
        husbandName: `PlH${i}`,
        wifeName: `PlW${i}`,
        surname: 'Mehta',
        phoneNumber: `984000000${i}`,
        programId: dec06.id,
        zoneId: 'zone-pure-love',
        zoneName: 'Pure Love',
        zonePrice: 3000,
        status: 'approved'
      });
      plPasses.push(await qrPassService.ensurePass(reg, dec06));
    }

    // WH scanned at PL-only Station #2 -> TIER_MISMATCH (not marked present, no fake Gate C leak)
    const mismatchRes = createMockRes();
    await handleOnlineScan(createMockReq({ body: { qrToken: passWH6.qrToken, eventId: dec06.id, deviceId: 'DEV-ST2', stationNumber: 2 } }), mismatchRes);
    assert.strictEqual(mismatchRes.data.result, 'TIER_MISMATCH');
    assert(!String(mismatchRes.data.message).includes('Gate C'), 'Must not leak Oct-25 gate');
    const whFreshCheck = await Pass.findById(passWH6._id).lean();
    assert.strictEqual(whFreshCheck.firstScannedAt, null, 'Mismatched pass must remain unscanned');

    // Same WH pass immediately accepted at ALL-category Station #1
    const whAcceptRes = createMockRes();
    await handleOnlineScan(createMockReq({ body: { qrToken: passWH6.qrToken, eventId: dec06.id, deviceId: 'DEV-ST1', stationNumber: 1 } }), whAcceptRes);
    assert.strictEqual(whAcceptRes.data.result, 'VALID');

    // Admit 2 PL passes at Station #2 (quota = 2)
    for (let i = 0; i < 2; i++) {
      const okRes = createMockRes();
      await handleOnlineScan(createMockReq({ body: { qrToken: plPasses[i].qrToken, eventId: dec06.id, deviceId: 'DEV-ST2', stationNumber: 2 } }), okRes);
      assert.strictEqual(okRes.data.result, 'VALID');
    }

    // 3rd PL pass at quota-full Station #2 -> QUOTA_EXCEEDED, stays ACTIVE/unscanned
    const qRes = createMockRes();
    await handleOnlineScan(createMockReq({ body: { qrToken: plPasses[2].qrToken, eventId: dec06.id, deviceId: 'DEV-ST2', stationNumber: 2 } }), qRes);
    assert.strictEqual(qRes.data.result, 'QUOTA_EXCEEDED');
    assert.strictEqual((await Pass.findById(plPasses[2]._id).lean()).firstScannedAt, null, 'Quota-rejected pass must stay unscanned');

    // Moving to Station #1 immediately admits 3rd PL pass
    const qMoveRes = createMockRes();
    await handleOnlineScan(createMockReq({ body: { qrToken: plPasses[2].qrToken, eventId: dec06.id, deviceId: 'DEV-ST1', stationNumber: 1 } }), qMoveRes);
    assert.strictEqual(qMoveRes.data.result, 'VALID');
    console.log('  ✓ Batch 5 passed');

    // =========================================================================
    // BATCH 6: Cross-Event Isolation (6 Dec vs 13 Dec), Same Phone in Both, Revoked, & Replaced
    // =========================================================================
    console.log('[Batch 6] Cross-event isolation, same phone in Dec 6 & Dec 13, revoked, pending/replaced...');
    const regDec6SamePhone = await Registration.create({
      inquiryId: 'TEST-BF-DUAL-06',
      husbandName: 'DualH',
      wifeName: 'DualW',
      surname: 'Vora',
      phoneNumber: '9877777777',
      wife: { phone: '9877777778' },
      programId: dec06.id,
      zoneId: 'zone-warm-hug',
      zoneName: 'Warm Hug',
      status: 'approved'
    });
    const passDec6Dual = await qrPassService.ensurePass(regDec6SamePhone, dec06);

    // An older replaced draft on Dec 13 with same phone (seeded raw to mirror production replaced docs)
    const replacedDraft = await Registration.create({
      inquiryId: 'TEST-BF-DUAL-13-OLD',
      husbandName: 'DualH',
      wifeName: 'DualW',
      surname: 'Vora',
      phoneNumber: '9877777777',
      wife: { phone: '9877777778' },
      programId: dec13.id,
      zoneId: 'zone-warm-hug',
      zoneName: 'Warm Hug',
      status: 'pending'
    });
    await Registration.collection.updateOne({ _id: replacedDraft._id }, { $set: { status: 'replaced' } });

    // Active approved registration on Dec 13 with same phone
    const regDec13SamePhone = await Registration.create({
      inquiryId: 'TEST-BF-DUAL-13',
      husbandName: 'DualH',
      wifeName: 'DualW',
      surname: 'Vora',
      phoneNumber: '9877777777',
      wife: { phone: '9877777778' },
      programId: dec13.id,
      zoneId: 'zone-pure-love',
      zoneName: 'Pure Love',
      status: 'approved'
    });
    const passDec13Dual = await qrPassService.ensurePass(regDec13SamePhone, dec13);

    // Scan Dec 6 QR on Dec 13 scanner -> WRONG_EVENT
    const cross1 = createMockRes();
    await handleOnlineScan(createMockReq({ body: { qrToken: passDec6Dual.qrToken, eventId: dec13.id, deviceId: 'DEV-13', stationNumber: 1 } }), cross1);
    assert.strictEqual(cross1.data.result, 'WRONG_EVENT');
    assert.strictEqual(cross1.data.passEventId, dec06.id);

    // Manual lookup by Wife's phone on Dec 13 scanner -> MUST match & admit Dec 13 registration (NOT Dec 6 or replaced draft!)
    const dualManual = createMockRes();
    await handleManualAttendance(createMockReq({ body: { identifier: '9877777778', eventId: dec13.id, deviceId: 'DEV-13', stationNumber: 1 } }), dualManual);
    assert.strictEqual(dualManual.data.result, 'VALID', `Expected VALID for Dec 13 couple via wife phone, got ${dualManual.data.result}: ${dualManual.data.message}`);
    assert.strictEqual(dualManual.data.inquiryId, regDec13SamePhone.inquiryId);
    assert.strictEqual(dualManual.data.zoneName, 'Pure Love');

    // Revoked pass blocked cleanly in BOTH Online QR AND Manual lookup
    const revokedReg = await Registration.create({
      inquiryId: 'TEST-BF-REV-01',
      husbandName: 'RevH',
      wifeName: 'RevW',
      surname: 'Kulkarni',
      phoneNumber: '9855555555',
      programId: dec06.id,
      zoneId: 'zone-warm-hug',
      zoneName: 'Warm Hug',
      status: 'approved'
    });
    const revokedPass = await qrPassService.ensurePass(revokedReg, dec06);
    await qrPassService.revokePass(revokedPass.passId, 'Test cancellation');

    const revOnline = createMockRes();
    await handleOnlineScan(createMockReq({ body: { qrToken: revokedPass.qrToken, eventId: dec06.id, deviceId: 'DEV-A', stationNumber: 1 } }), revOnline);
    assert.strictEqual(revOnline.data.result, 'REVOKED');

    const revManual = createMockRes();
    await handleManualAttendance(createMockReq({ body: { identifier: revokedReg.inquiryId, eventId: dec06.id, deviceId: 'DEV-A', stationNumber: 1 } }), revManual);
    assert.strictEqual(revManual.data.result, 'REVOKED');

    // Pending unpaid couple on manual lookup -> 404 NOT_FOUND with clear pending message
    await Registration.create({
      inquiryId: 'TEST-BF-PEND-01',
      husbandName: 'PendH',
      wifeName: 'PendW',
      surname: 'Modi',
      phoneNumber: '9866666666',
      programId: dec06.id,
      zoneId: 'zone-warm-hug',
      zoneName: 'Warm Hug',
      status: 'pending'
    });
    const pendManual = createMockRes();
    await handleManualAttendance(createMockReq({ body: { identifier: '9866666666', eventId: dec06.id, deviceId: 'DEV-A', stationNumber: 1 } }), pendManual);
    assert.strictEqual(pendManual.statusCode, 404);
    assert.strictEqual(pendManual.data.result, 'NOT_FOUND');
    assert(pendManual.data.message.includes('pending'));
    console.log('  ✓ Batch 6 passed');

    // =========================================================================
    // BATCH 7: Brute-Force Load Test — 100 Couples Prepare Offline + Crypto Verify + 120 Offline Sync Flood
    // =========================================================================
    console.log('[Batch 7] Seeding 100 couples -> prepareOfflineEvent -> offline Ed25519 verify -> 120-scan offline sync...');
    const bulkRegs = [];
    for (let i = 1; i <= 100; i++) {
      const isPL = i <= 30;
      bulkRegs.push({
        inquiryId: `TEST-BF-LOAD-${String(i).padStart(3, '0')}`,
        husbandName: `CoupleH${i}`,
        wifeName: `CoupleW${i}`,
        surname: 'Surat',
        phoneNumber: `98900${String(10000 + i)}`,
        programId: dec06.id,
        programDate: dec06.date,
        zoneId: isPL ? 'zone-pure-love' : 'zone-warm-hug',
        zoneName: isPL ? 'Pure Love' : 'Warm Hug',
        zonePrice: isPL ? 3000 : 1500,
        status: 'approved',
        attendance: 'unmarked'
      });
    }
    const insertedRegs = await Registration.insertMany(bulkRegs);
    const insertedPasses = [];
    for (const r of insertedRegs) {
      insertedPasses.push(await qrPassService.ensurePass(r, dec06));
    }

    const prepStart = Date.now();
    const prepRes = createMockRes();
    await prepareOfflineEvent(createMockReq({ body: { eventId: dec06.slug } }), prepRes);
    const prepMs = Date.now() - prepStart;
    assert.strictEqual(prepRes.statusCode, 200);
    assert.ok(Array.isArray(prepRes.data.validEventIds) && prepRes.data.validEventIds.includes(dec06.id) && prepRes.data.validEventIds.includes(dec06.slug), 'Offline bundle must carry validEventIds aliases');
    assert.ok(Object.keys(prepRes.data.roster).length >= 100, 'Offline roster must contain all seeded active passes');
    assert.ok(prepRes.data.revokedPassIds.includes(revokedPass.passId), 'Offline bundle must carry revokedPassIds');
    assert.deepStrictEqual(prepRes.data.eventConfig.categories.map(c => c.id), ['WH', 'PL']);
    assert.deepStrictEqual(prepRes.data.eventConfig.gates, []);

    // Cryptographically verify all 100 tokens offline using exported SPKI public key
    const spkiB64 = prepRes.data.publicKey.publicKeySpkiBase64;
    for (const p of insertedPasses) {
      assert.strictEqual(verifyTokenWithSpki(p.qrToken, spkiB64), true, `Offline Ed25519 verification failed for ${p.passId}`);
      const rItem = prepRes.data.roster[p.passId];
      assert.ok(rItem && (rItem.tierCode === 'WH' || rItem.tierCode === 'PL'));
      assert.strictEqual(rItem.gate, null);
      assert.strictEqual(rItem.tokenHash, crypto.createHash('sha256').update(p.qrToken).digest('hex'), 'Offline roster item must carry matching SHA-256 tokenHash');
      assert.strictEqual(rItem.qrToken, undefined, 'Offline roster must NOT expose raw qrToken');
    }

    // Build 120 offline scans: 100 fresh on Device A + 20 duplicate conflicts on Device B
    const offlineBatch = [
      ...insertedPasses.map((p, idx) => ({
        scanLocalId: `OFF-A-${idx}`,
        qrToken: p.qrToken,
        passId: p.passId,
        scannedAtDevice: new Date(Date.now() - 60000 + idx * 100).toISOString(),
        deviceSequence: idx + 1
      })),
      ...insertedPasses.slice(0, 20).map((p, idx) => ({
        scanLocalId: `OFF-B-DUP-${idx}`,
        qrToken: p.qrToken,
        passId: p.passId,
        scannedAtDevice: new Date(Date.now() - 10000 + idx * 100).toISOString(),
        deviceSequence: idx + 1
      }))
    ];

    const stBeforeSync = await ScannerStation.findOne({ eventId: dec06.id, stationNumber: 1 }).lean();
    const syncStart = Date.now();
    const syncRes1 = createMockRes();
    await handleOfflineSync(
      createMockReq({
        body: { deviceId: 'GARUDA-01-9900112201', eventId: dec06.id, stationNumber: 1, scans: offlineBatch }
      }),
      syncRes1
    );
    const syncMs = Date.now() - syncStart;
    assert.strictEqual(syncRes1.statusCode, 200);
    assert.strictEqual(syncRes1.data.results.filter(r => r.result === 'ACCEPTED').length, 100);
    assert.strictEqual(syncRes1.data.results.filter(r => r.result === 'CONFLICT').length, 20);
    assert.ok(syncRes1.data.liveStats && syncRes1.data.liveStats.presentCount >= 100, 'Offline sync must return refreshed liveStats');

    const stAfterSync = await ScannerStation.findOne({ eventId: dec06.id, stationNumber: 1 }).lean();
    assert.strictEqual(stAfterSync.admittedCount, stBeforeSync.admittedCount + 100, 'Offline sync must increment station admittedCount by 100');
    assert.strictEqual(stAfterSync.duplicateCount, stBeforeSync.duplicateCount + 20, 'Offline sync must increment station duplicateCount by 20');
    const syncedScanDoc = await ScanRecord.findOne({ scanLocalId: 'OFF-A-0' }).lean();
    assert.strictEqual(Number(syncedScanDoc.stationNumber), 1, 'Offline ScanRecord must preserve stationNumber');
    assert.strictEqual(syncedScanDoc.operatorName, 'Guard Mahesh', 'Offline ScanRecord must attribute guard operatorName');
    assert.strictEqual(syncedScanDoc.operatorPhone, '9800000001', 'Offline ScanRecord must attribute guard operatorPhone');
    assert.strictEqual(syncedScanDoc.gate, 'All Gates', 'Offline ScanRecord must preserve station gate');

    // Replay exact same batch -> 100% idempotent ALREADY_SYNCED
    const syncResReplay = createMockRes();
    await handleOfflineSync(
      createMockReq({
        body: { deviceId: 'GARUDA-01-9900112201', eventId: dec06.id, stationNumber: 1, scans: offlineBatch }
      }),
      syncResReplay
    );
    assert.strictEqual(syncResReplay.data.results.filter(r => r.status === 'ALREADY_SYNCED').length, 120);

    // Prepare refresh must now list admittedPassIds cleanly
    const postSyncPrep = createMockRes();
    await prepareOfflineEvent(createMockReq({ body: { eventId: dec06.id } }), postSyncPrep);
    assert.ok(Array.isArray(postSyncPrep.data.admittedPassIds) && postSyncPrep.data.admittedPassIds.length >= 100, 'Prepare must include admittedPassIds');
    console.log(`  ✓ Batch 7 passed (prepareOffline: ${prepMs}ms, 120-scan sync: ${syncMs}ms, station attribution + replay idempotency)`);

    // =========================================================================
    // BATCH 8: Telemetry Endpoints + Scoped Event Reset Isolation
    // =========================================================================
    console.log('[Batch 8] Verifying live stats, deltas, live feed & isolated reset...');
    const statsRes = createMockRes();
    await getScannerStats(createMockReq({ query: { eventId: dec06.id } }), statsRes);
    assert.strictEqual(statsRes.statusCode, 200);
    assert(statsRes.data.presentCount >= 110);
    assert.ok(typeof statsRes.data.qrKeyFingerprint === 'string' && statsRes.data.qrKeyFingerprint.length === 16, 'Stats must expose 16-char qrKeyFingerprint for cache invalidation');

    const deltaRes = createMockRes();
    await getAdmittedPassDeltas(createMockReq({ query: { eventId: dec06.id, since: String(Date.now() - 3600000) } }), deltaRes);
    assert.strictEqual(deltaRes.statusCode, 200);
    assert(deltaRes.data.count >= 110);

    const feedRes = createMockRes();
    await getScannerLiveFeed(createMockReq({ query: { eventId: dec06.id } }), feedRes);
    assert.strictEqual(feedRes.statusCode, 200);
    assert.strictEqual(feedRes.data.count, 25);

    const stFeedRes = createMockRes();
    await getScannerLiveFeed(createMockReq({ query: { eventId: dec06.id, stationNumber: 1 } }), stFeedRes);
    assert.strictEqual(stFeedRes.statusCode, 200);
    assert.ok(stFeedRes.data.count >= 1, 'Station-filtered feed must return station #1 scans');
    assert.ok(stFeedRes.data.feed.every((item) => Number(item.stationNumber) === 1));

    const stListRes = createMockRes();
    await getScannerStations(createMockReq({ query: { eventId: dec06.id } }), stListRes);
    assert.strictEqual(stListRes.statusCode, 200);
    assert.strictEqual(stListRes.data.stations.length, 3);

    // Reset ONLY Dec 6 -> Dec 13 attendance must remain untouched ('present')
    const resetRes = createMockRes();
    await handleResetScannerAttendance(createMockReq({ body: { eventId: dec06.id }, user: { role: 'SUPER_ADMIN', username: 'krishna' } }), resetRes);
    assert.strictEqual(resetRes.statusCode, 200);
    assert.ok(resetRes.data.resetAt, 'Reset endpoint must return authoritative resetAt timestamp');
    const dec6PassAfterReset = await Pass.findById(racePassOnline._id).lean();
    const dec13PassAfterReset = await Pass.findById(passDec13Dual._id).lean();
    assert.strictEqual(dec6PassAfterReset.firstScannedAt, null, 'Dec 6 passes must reset cleanly');
    assert.ok(dec13PassAfterReset.firstScannedAt, 'Dec 13 passes must remain untouched during Dec 6 reset');

    const postResetStatsRes = createMockRes();
    await getScannerStats(createMockReq({ query: { eventId: dec06.id } }), postResetStatsRes);
    assert.strictEqual(postResetStatsRes.statusCode, 200);
    assert.strictEqual(postResetStatsRes.data.presentCount, 0);
    assert.strictEqual(postResetStatsRes.data.lastResetAt, resetRes.data.resetAt, 'Stats must broadcast lastResetAt for connected scanners');

    const postResetFeedRes = createMockRes();
    await getScannerLiveFeed(createMockReq({ query: { eventId: dec06.id } }), postResetFeedRes);
    assert.strictEqual(postResetFeedRes.statusCode, 200);
    assert.strictEqual(postResetFeedRes.data.count, 0, 'Recent gate feed must be empty right after reset');
    assert.strictEqual(postResetFeedRes.data.lastResetAt, resetRes.data.resetAt);
    console.log('  ✓ Batch 8 passed');

    // =========================================================================
    // BATCH 9: Ephemeral Key-Rotation Offline Verification (TokenHash + Sync)
    // =========================================================================
    console.log('[Batch 9] Simulating pass signed by older ephemeral key + offline tokenHash recovery + sync...');
    const oldKeyPair = crypto.generateKeyPairSync('ed25519');
    const rotatedReg = await Registration.create({
      inquiryId: 'TEST-BF-ROT-01',
      husbandName: 'RotatedH',
      wifeName: 'RotatedW',
      surname: 'Patel',
      phoneNumber: '9890000001',
      programId: dec06.id,
      zoneId: 'zone-warm-hug',
      zoneName: 'Warm Hug',
      zonePrice: 1500,
      status: 'approved'
    });
    const rotatedPassId = `EDKL-P-${crypto.randomBytes(7).toString('hex').toUpperCase()}`;
    const rotatedPayload = {
      v: 1,
      eventId: dec06.slug,
      passId: rotatedPassId,
      version: 1,
      issuedAt: Math.floor(Date.now() / 1000) - 86400,
      keyId: 'edkl-k1'
    };
    const canonicalRot = canonicalStringify(rotatedPayload);
    const rotSig = crypto.sign(null, Buffer.from(canonicalRot, 'utf8'), oldKeyPair.privateKey).toString('base64url');
    const rotatedQrToken = `${Buffer.from(canonicalRot, 'utf8').toString('base64url')}.${rotSig}`;

    await Pass.create({
      passId: rotatedPassId,
      eventId: dec06.id,
      registrationId: rotatedReg._id,
      inquiryId: rotatedReg.inquiryId,
      version: 1,
      qrVersion: 1,
      status: 'ACTIVE',
      qrToken: rotatedQrToken,
      keyId: 'edkl-k1',
      issuedAt: new Date(Date.now() - 86400000)
    });

    // Current server public key must FAIL direct Ed25519 check on old-key pass,
    // while prepareOfflineEvent MUST provide valid SHA-256 tokenHash and handleOfflineSync MUST ACCEPT it.
    const rotPrepRes = createMockRes();
    await prepareOfflineEvent(createMockReq({ body: { eventId: dec06.id } }), rotPrepRes);
    assert.strictEqual(rotPrepRes.statusCode, 200);
    assert.strictEqual(verifyTokenWithSpki(rotatedQrToken, rotPrepRes.data.publicKey.publicKeySpkiBase64), false);

    const rotRosterEntry = rotPrepRes.data.roster[rotatedPassId];
    assert.ok(rotRosterEntry && rotRosterEntry.tokenHash, 'Rotated-key active pass must have tokenHash in offline roster');
    const scannedHash = crypto.createHash('sha256').update(rotatedQrToken).digest('hex');
    assert.strictEqual(rotRosterEntry.tokenHash, scannedHash, 'SHA-256 tokenHash must verify genuine rotated-key QR offline');
    assert.notStrictEqual(rotRosterEntry.tokenHash, crypto.createHash('sha256').update(`${rotatedQrToken}x`).digest('hex'), 'Tampered QR must fail tokenHash check');
    assert.ok(rotPrepRes.data.validEventIds.includes(dec06.slug), 'Event slug in older pass payload must match validEventIds');

    const rotSyncRes = createMockRes();
    await handleOfflineSync(
      createMockReq({
        body: {
          deviceId: 'GARUDA-01-9900112201',
          eventId: dec06.id,
          stationNumber: 1,
          scans: [{
            scanLocalId: 'ROT-OFF-1',
            qrToken: rotatedQrToken,
            passId: rotatedPassId,
            scannedAtDevice: new Date().toISOString(),
            deviceSequence: 1
          }]
        }
      }),
      rotSyncRes
    );
    assert.strictEqual(rotSyncRes.statusCode, 200);
    assert.strictEqual(rotSyncRes.data.results?.[0]?.result, 'ACCEPTED', 'Offline sync must accept rotated-key pass via DB qrToken fallback');
    const verifiedRotReg = await Registration.findById(rotatedReg._id).lean();
    assert.strictEqual(verifiedRotReg.attendance, 'present', 'Registration attendance must be marked present after rotated-key offline sync');

    // Individual attendance unmark (without full Krishna reset) must release pass & clear live feed/station counter
    const stBeforeUnmark = await ScannerStation.findOne({ eventId: dec06.id, stationNumber: 1 }).lean();
    const unmarkRes = createMockRes();
    await markAttendance(createMockReq({ params: { inquiryId: rotatedReg.inquiryId }, body: { attendance: 'unmarked' } }), unmarkRes);
    assert.strictEqual(unmarkRes.statusCode, 200);
    const passAfterUnmark = await Pass.findOne({ passId: rotatedPassId }).lean();
    assert.strictEqual(passAfterUnmark.firstScannedAt, null, 'Unmarking individual attendance must clear Pass.firstScannedAt');
    const stAfterUnmark = await ScannerStation.findOne({ eventId: dec06.id, stationNumber: 1 }).lean();
    assert.strictEqual(stAfterUnmark.admittedCount, Math.max(0, stBeforeUnmark.admittedCount - 1), 'Unmarking must decrement station admittedCount');
    const feedAfterUnmark = createMockRes();
    await getScannerLiveFeed(createMockReq({ query: { eventId: dec06.id } }), feedAfterUnmark);
    assert.ok(!feedAfterUnmark.data.feed.some((x) => x.passId === rotatedPassId), 'Unmarked pass must vanish from recent feed without full reset');
    console.log('  ✓ Batch 9 passed (rotated ephemeral key offline tokenHash + offline sync + individual unmark cleanup)');

    console.log('\n===============================================================');
    console.log('ALL 9 BRUTE-FORCE EVENT-DAY SCANNER SUITES PASSED SUCCESSFULLY!');
    console.log('===============================================================');
  } finally {
    await cleanupFixtures();
    await mongoose.disconnect();
  }
}

runBruteForceSuite().catch((err) => {
  console.error('\n✗ BRUTE-FORCE SCANNER TEST FAILED:', err);
  process.exit(1);
});
