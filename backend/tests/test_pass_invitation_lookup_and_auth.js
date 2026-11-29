import assert from 'assert';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { Registration } from '../src/models/Registration.js';
import { Pass } from '../src/models/Pass.js';
import { Event } from '../src/models/Event.js';
import { getOct25Database } from '../src/db/megaEventDb.js';
import { assertSafeTestEnvironment } from './helpers/testSafetyGuard.js';
import { createSessionToken } from '../src/modules/auth/auth.service.js';
import { qrPassService } from '../src/modules/passes/qrPass.service.js';
import { getPassDetails } from '../src/modules/passes/pass.controller.js';
import { getInvitationCard } from '../src/modules/invitations/invitation.controller.js';
import { getPaymentStatus } from '../src/modules/payments/payment.controller.js';
import {
  extractInquiryAndEmbeddedToken,
  findPassRegistration,
  findValidSessionTokenFromRequest,
  collectValidSessionsFromRequest,
  verifyPassAccessTokenForRegistration
} from '../src/modules/passes/passLookup.service.js';

function createMockRes() {
  const res = {
    statusCode: 200,
    headers: {},
    cookiesSet: {},
    body: null,
    sentBuffer: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    setHeader(k, v) {
      this.headers[k] = v;
      return this;
    },
    set(k, v) {
      this.headers[k] = v;
      return this;
    },
    cookie(name, val) {
      this.cookiesSet[name] = val;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
    send(data) {
      this.sentBuffer = data;
      return this;
    }
  };
  return res;
}

async function runTests() {
  console.log('=== RUNNING PASS & INVITATION LOOKUP / AUTH REGRESSION TESTS ===\n');
  assertSafeTestEnvironment({ requireSafeFlag: false });
  await mongoose.connect(env.MONGO_URI, { family: 4, serverSelectionTimeoutMS: 15000 });

  const testSlug = 'test-pass-lookup-event';
  const oct25Slug = 'test-oct25-pass-event';
  const primaryCurrId = 'EK09-TEST-CURR';
  const primaryPrevId = 'EK09-TEST-PREV';
  const primaryPassId = 'EDKL-P-TEST09';
  const oct25CurrId = 'EKDL-TEST-9901';
  const oct25PrevId = 'EKDL-TEST-OLD1';
  const guestPhone = '9876511122';
  const otherPhone = '9999900001';

  const cleanup = async () => {
    await Registration.deleteMany({ inquiryId: { $in: [primaryCurrId, primaryPrevId] } });
    await Pass.deleteMany({ passId: primaryPassId });
    await Event.deleteMany({ id: testSlug });
    try {
      const oct = getOct25Database();
      await oct.Registration.deleteMany({ inquiryId: { $in: [oct25CurrId, oct25PrevId] } });
      await oct.Event.deleteMany({ id: oct25Slug });
    } catch {}
  };

  await cleanup();

  try {
    // 1. Unit tests: extractInquiryAndEmbeddedToken
    {
      const doubleEncoded = extractInquiryAndEmbeddedToken(`${primaryCurrId}%3Ftoken%3Dabc_sig_123%26auth_token%3Djwt_999`);
      assert.strictEqual(doubleEncoded.cleanInquiryId, primaryCurrId);
      assert.strictEqual(doubleEncoded.passToken, 'abc_sig_123');
      assert.strictEqual(doubleEncoded.authTokenParam, 'jwt_999');

      const messyWhatsApp = extractInquiryAndEmbeddedToken(`\u200B  ek09-test-curr. `);
      assert.strictEqual(messyWhatsApp.cleanInquiryId, primaryCurrId);
      console.log('  ✓ extractInquiryAndEmbeddedToken handles double-encoded %3Ftoken%3D, zero-width spaces, and trailing punctuation');
    }

    // Seed Events & Registrations across primary and Oct25 test DBs
    await Event.create({
      id: testSlug,
      slug: testSlug,
      name: 'Test Pass Seminar 2026',
      date: '2026-12-20',
      time: '8:30 PM',
      venue: 'Test Auditorium',
      city: 'Surat',
      capacity: 500,
      isActive: true
    });

    const primaryReg = await Registration.create({
      inquiryId: primaryCurrId,
      previousInquiryId: primaryPrevId,
      programId: testSlug,
      programName: 'Test Pass Seminar 2026',
      programDate: '2026-12-20',
      programTime: '8:30 PM',
      husbandName: 'Rohan',
      wifeName: 'Kavya',
      surname: 'Patel',
      phoneNumber: guestPhone,
      status: 'approved',
      qrPassId: primaryPassId,
      payment: { provider: 'razorpay', status: 'captured', amount: 1500 }
    });

    await Pass.create({
      passId: primaryPassId,
      eventId: testSlug,
      registrationId: primaryReg._id,
      inquiryId: primaryCurrId,
      status: 'ACTIVE',
      qrToken: 'EDKL2.TEST.QRTOKEN'
    });

    let hasOct25Db = false;
    try {
      const oct = getOct25Database();
      await oct.Event.create({
        id: oct25Slug,
        slug: oct25Slug,
        name: 'Oct 25 Mega Seminar Test',
        date: '2026-10-25',
        time: '8:30 PM',
        venue: 'Mega Dome',
        city: 'Surat',
        capacity: 1000,
        isActive: true
      });
      await oct.Registration.create({
        inquiryId: oct25CurrId,
        previousInquiryId: oct25PrevId,
        programId: oct25Slug,
        programName: 'Oct 25 Mega Seminar Test',
        programDate: '2026-10-25',
        husbandName: 'Dev',
        wifeName: 'Meera',
        surname: 'Shah',
        phoneNumber: guestPhone,
        status: 'approved',
        payment: { provider: 'razorpay', status: 'captured', amount: 1999 }
      });
      hasOct25Db = true;
    } catch (err) {
      console.warn('  ! Skipping dedicated Oct25 DB subtests (unavailable in env):', err.message);
    }

    const adminToken = createSessionToken({ role: 'SUPER_ADMIN', identifier: 'admin', name: 'Krishna' }).token;
    const wrongAttendeeToken = createSessionToken({
      role: 'ATTENDEE',
      identifier: otherPhone,
      phone: otherPhone
    }).token;
    const guestHmacCurr = qrPassService.generatePassAccessToken(primaryCurrId, guestPhone);
    const guestHmacPrev = qrPassService.generatePassAccessToken(primaryPrevId, guestPhone);

    // 2. Fail-closed checks (404 missing, 401 unauthorized)
    {
      const res404 = createMockRes();
      await getPassDetails(
        { params: { inquiryId: 'EK09-NONEXISTENT-999' }, headers: { accept: 'application/json' }, query: {}, cookies: {} },
        res404
      );
      assert.strictEqual(res404.statusCode, 404);
      assert.strictEqual(res404.body?.error, 'Pass not found.');

      const res401Pass = createMockRes();
      await getPassDetails(
        { params: { inquiryId: primaryCurrId }, headers: { accept: 'application/json' }, query: {}, cookies: {} },
        res401Pass
      );
      assert.strictEqual(res401Pass.statusCode, 401);
      assert.strictEqual(res401Pass.body?.requiresAuth, true);

      const res401Inv = createMockRes();
      await getInvitationCard(
        { params: { inquiryId: primaryCurrId }, headers: { 'user-agent': 'Mozilla/5.0' }, query: {}, cookies: {} },
        res401Inv
      );
      assert.strictEqual(res401Inv.statusCode, 401);
      console.log('  ✓ Missing pass returns 404 and unauthenticated requests still fail closed with 401');
    }

    // 3. Stale/wrong Bearer token does NOT shadow valid portal cookie (Pass & Invitation)
    {
      const fakeReq = {
        headers: {
          authorization: `Bearer ${wrongAttendeeToken}`,
          cookie: `edkl_krishna_token=${encodeURIComponent(adminToken)}; edkl_session=expired.jwt.sig`
        },
        query: {},
        cookies: {}
      };
      const best = findValidSessionTokenFromRequest(fakeReq);
      assert.strictEqual(best?.decoded?.role, 'SUPER_ADMIN');
      assert.strictEqual(collectValidSessionsFromRequest(fakeReq).length, 2);

      const resPass = createMockRes();
      await getPassDetails(
        {
          params: { inquiryId: primaryCurrId },
          headers: { accept: 'application/json', authorization: 'Bearer invalid.stale.token' },
          cookies: { edkl_krishna_token: adminToken },
          query: {}
        },
        resPass
      );
      assert.strictEqual(resPass.statusCode, 200);
      assert.strictEqual(resPass.body?.inquiryId, primaryCurrId);

      const resInv = createMockRes();
      await getInvitationCard(
        {
          params: { inquiryId: primaryCurrId },
          headers: { authorization: `Bearer ${wrongAttendeeToken}`, 'user-agent': 'Mozilla/5.0' },
          cookies: { edkl_krishna_token: adminToken },
          query: {}
        },
        resInv
      );
      assert.ok(![401, 403, 404].includes(resInv.statusCode), `Expected invitation access not 401/404, got ${resInv.statusCode}`);
      console.log('  ✓ Stale or wrong-phone Bearer token never shadows valid portal cookie on Pass or Invitation');
    }

    // 4. Upgraded previousInquiryId, Pass ID (EDKL-P-...), and double-encoded %3Ftoken%3D work on Pass & Invitation
    {
      // 4a. Pass via previousInquiryId + HMAC signed for canonical ID
      const resPrevPass = createMockRes();
      await getPassDetails(
        {
          params: { inquiryId: primaryPrevId },
          headers: { accept: 'application/json' },
          cookies: {},
          query: { token: guestHmacCurr }
        },
        resPrevPass
      );
      assert.strictEqual(resPrevPass.statusCode, 200);
      assert.strictEqual(resPrevPass.body?.inquiryId, primaryCurrId);

      // 4b. Pass via double-encoded %3Ftoken%3D in path segment
      const resDoublePass = createMockRes();
      await getPassDetails(
        {
          params: { inquiryId: `${primaryCurrId}%3Ftoken%3D${guestHmacCurr}` },
          headers: { accept: 'application/json' },
          cookies: {},
          query: {}
        },
        resDoublePass
      );
      assert.strictEqual(resDoublePass.statusCode, 200);
      assert.strictEqual(resDoublePass.body?.inquiryId, primaryCurrId);

      // 4c. Pass via printed passId (EDKL-P-...)
      const resByPassId = createMockRes();
      await getPassDetails(
        {
          params: { inquiryId: primaryPassId },
          headers: { accept: 'application/json' },
          cookies: {},
          query: { token: guestHmacCurr }
        },
        resByPassId
      );
      assert.strictEqual(resByPassId.statusCode, 200);
      assert.strictEqual(resByPassId.body?.inquiryId, primaryCurrId);

      // 4d. Invitation via previousInquiryId & passId with guest HMAC
      const verifiedPrev = verifyPassAccessTokenForRegistration(guestHmacPrev, primaryCurrId, primaryReg, qrPassService);
      assert.ok(verifiedPrev, 'HMAC signed for previousInquiryId must authorize canonical inquiryId');

      const resInvPrev = createMockRes();
      await getInvitationCard(
        {
          params: { inquiryId: primaryPrevId },
          headers: { 'user-agent': 'Mozilla/5.0' },
          cookies: {},
          query: { token: guestHmacPrev }
        },
        resInvPrev
      );
      assert.ok(![401, 403, 404].includes(resInvPrev.statusCode), `Expected previousInquiryId invitation not 401/404, got ${resInvPrev.statusCode}`);

      const resInvByPassId = createMockRes();
      await getInvitationCard(
        {
          params: { inquiryId: primaryPassId },
          headers: { 'user-agent': 'Mozilla/5.0' },
          cookies: {},
          query: { token: guestHmacCurr }
        },
        resInvByPassId
      );
      assert.ok(![401, 403, 404].includes(resInvByPassId.statusCode), `Expected passId invitation not 401/404, got ${resInvByPassId.statusCode}`);

      // 4e. Payment status lookup also resolves passId cleanly
      const resPay = createMockRes();
      await getPaymentStatus({ params: { inquiryId: primaryPassId }, headers: {}, query: {} }, resPay);
      assert.strictEqual(resPay.statusCode, 200);
      assert.strictEqual(resPay.body?.inquiryId, primaryCurrId);

      console.log('  ✓ previousInquiryId, passId (EDKL-P-...), and double-encoded %3Ftoken%3D resolve cleanly on Pass, Invitation, and Payment');
    }

    // 5. Oct25 EKDL- prefixed passes & invitations stored ONLY in Oct25 DB resolve with Event details
    if (hasOct25Db) {
      const octHmac = qrPassService.generatePassAccessToken(oct25CurrId, guestPhone);
      const resOctPass = createMockRes();
      await getPassDetails(
        {
          params: { inquiryId: oct25CurrId },
          headers: { accept: 'application/json' },
          cookies: {},
          query: { token: octHmac }
        },
        resOctPass
      );
      assert.strictEqual(resOctPass.statusCode, 200);
      assert.strictEqual(resOctPass.body?.inquiryId, oct25CurrId);
      assert.strictEqual(resOctPass.body?.venue, 'Mega Dome');

      const octLookupByPrev = await findPassRegistration(oct25PrevId, { lean: true });
      assert.strictEqual(octLookupByPrev.registration?.inquiryId, oct25CurrId);

      const resOctInv = createMockRes();
      await getInvitationCard(
        {
          params: { inquiryId: oct25PrevId },
          headers: { 'user-agent': 'Mozilla/5.0' },
          cookies: {},
          query: { token: octHmac }
        },
        resOctInv
      );
      assert.ok(![401, 403, 404].includes(resOctInv.statusCode), `Expected Oct25 previousInquiryId invitation not 401/404, got ${resOctInv.statusCode}`);
      console.log('  ✓ Oct25 EKDL- prefix + previousInquiryId resolve cleanly with Oct25 Event venue/metadata');
    }

    console.log('\nALL PASS & INVITATION REGRESSION TESTS PASSED.');
  } finally {
    await cleanup();
    await mongoose.disconnect();
  }
}

runTests().catch((err) => {
  console.error('Test failed:', err);
  process.exit(1);
});
