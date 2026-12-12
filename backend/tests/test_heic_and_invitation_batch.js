import assert from 'assert';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { isHeifBuffer, ensureSharpReadableBuffer } from '../src/utils/imageCodec.js';
import { invitationRouter } from '../src/modules/invitations/invitation.routes.js';
import { ensureInvitationBatch } from '../src/modules/invitations/invitation.controller.js';
import { Registration } from '../src/models/Registration.js';
import { Event } from '../src/models/Event.js';
import { invitationCardService } from '../src/services/invitationCard.service.js';

async function runTests() {
  console.log('Running HEIC & Invitation Batch Tests...');

  // 1. isHeifBuffer detects ISO-BMFF ftyp brands accurately
  const heicHeader = Buffer.from([
    0x00, 0x00, 0x00, 0x18,
    0x66, 0x74, 0x79, 0x70, // ftyp
    0x68, 0x65, 0x69, 0x63, // heic
    0x00, 0x00, 0x00, 0x00
  ]);
  assert.strictEqual(isHeifBuffer(heicHeader), true, 'Expected ftypheic buffer to be detected as HEIF');

  const mifHeader = Buffer.from([
    0x00, 0x00, 0x00, 0x18,
    0x66, 0x74, 0x79, 0x70,
    0x6d, 0x69, 0x66, 0x31, // mif1
    0x00, 0x00, 0x00, 0x00
  ]);
  assert.strictEqual(isHeifBuffer(mifHeader), true, 'Expected ftypmif1 buffer to be detected as HEIF');

  const jpegBuf = await sharp({
    create: { width: 64, height: 64, channels: 3, background: { r: 180, g: 40, b: 60 } }
  }).jpeg().toBuffer();
  assert.strictEqual(isHeifBuffer(jpegBuf), false, 'JPEG buffer must not be detected as HEIF');

  // 2. ensureSharpReadableBuffer passes regular JPEGs cleanly
  const readableJpeg = await ensureSharpReadableBuffer(jpegBuf);
  const meta = await sharp(readableJpeg).metadata();
  assert.strictEqual(meta.format, 'jpeg');
  assert.strictEqual(meta.width, 64);

  // 3. invitation.routes.js registers POST /ensure-batch BEFORE /:inquiryId wildcard
  const routeLayers = invitationRouter.stack
    .filter((l) => l.route)
    .map((l) => ({ path: l.route.path, methods: Object.keys(l.route.methods) }));
  const ensureIdx = routeLayers.findIndex((r) => r.path === '/ensure-batch' && r.methods.includes('post'));
  const wildcardIdx = routeLayers.findIndex((r) => r.path === '/:inquiryId');
  assert(ensureIdx !== -1, 'Expected POST /ensure-batch route on invitationRouter');
  assert(wildcardIdx === -1 || ensureIdx < wildcardIdx, 'POST /ensure-batch must precede /:inquiryId route');

  // 4. ensureInvitationBatch skips missing photos cleanly and reuses matching cached hashes
  const origRegFind = Registration.find;
  const origEventFind = Event.find;
  const origCalcHash = invitationCardService.calculateInvitationHash;
  const origEnsureImg = invitationCardService.ensureInvitationCardImage;

  try {
    let ensureCalledFor = [];
    const mockEvent = {
      id: 'prog-test-inv',
      slug: 'test-inv',
      name: 'Test Seminar',
      date: '2026-12-13',
      cardTemplateUrl: 'https://example.com/tpl.webp'
    };

    const mockRegs = [
      {
        inquiryId: 'TST-001',
        husbandName: 'A',
        wifeName: 'B',
        surname: 'C',
        programId: 'prog-test-inv',
        couplePhoto: '/api/media/TST-001/couple-photo?preset=normal',
        invitationCardUrl: 'https://cdn.example.com/tst-001.jpg',
        invitationHash: 'HASH_OK'
      },
      {
        inquiryId: 'TST-002',
        husbandName: 'D',
        wifeName: 'E',
        surname: 'F',
        programId: 'prog-test-inv',
        couplePhoto: '/api/media/TST-002/couple-photo?preset=normal',
        invitationCardUrl: null,
        invitationHash: null
      },
      {
        inquiryId: 'TST-003',
        husbandName: 'G',
        wifeName: 'H',
        surname: 'I',
        programId: 'prog-test-inv',
        couplePhoto: '/sample_couple.png',
        invitationCardUrl: null
      }
    ];

    Registration.find = () => ({
      select: async () => mockRegs
    });
    Event.find = () => ({
      lean: async () => [mockEvent]
    });
    invitationCardService.calculateInvitationHash = () => 'HASH_OK';
    invitationCardService.ensureInvitationCardImage = async (reg) => {
      ensureCalledFor.push(reg.inquiryId);
      return { cardUrl: `https://cdn.example.com/${reg.inquiryId}.jpg` };
    };

    const mockReq = {
      body: { inquiryIds: ['TST-001', 'TST-002', 'TST-003'], skipMissingPhotos: true },
      user: { role: 'SUPER_ADMIN', authenticated: true }
    };
    let statusCode = 200;
    let jsonPayload = null;
    const mockRes = {
      status(code) { statusCode = code; return this; },
      json(payload) { jsonPayload = payload; return this; }
    };

    await ensureInvitationBatch(mockReq, mockRes);
    assert.strictEqual(statusCode, 200);
    assert.strictEqual(jsonPayload.success, true);
    assert.deepStrictEqual(ensureCalledFor, ['TST-002'], 'Only missing/stale card should trigger generation');
    assert.deepStrictEqual(jsonPayload.missingPhotoIds, ['TST-003'], 'Missing couple photo must be skipped');
    assert.strictEqual(jsonPayload.cards.length, 2);
    assert.strictEqual(jsonPayload.cards.find((c) => c.inquiryId === 'TST-001').invitationCardUrl, 'https://cdn.example.com/tst-001.jpg');
    assert.strictEqual(jsonPayload.cards.find((c) => c.inquiryId === 'TST-002').invitationCardUrl, 'https://cdn.example.com/TST-002.jpg');

    // Oversized batch check (>50 IDs)
    const oversizedReq = {
      body: { inquiryIds: Array.from({ length: 51 }, (_, i) => `ID-${i}`) },
      user: { role: 'SUPER_ADMIN', authenticated: true }
    };
    let oversizedStatus = 200;
    await ensureInvitationBatch(oversizedReq, {
      status(c) { oversizedStatus = c; return this; },
      json() { return this; }
    });
    assert.strictEqual(oversizedStatus, 400, 'Expected 400 for oversized batch (>50 IDs)');

    console.log('ALL 5 TESTS PASSED cleanly!');
  } finally {
    Registration.find = origRegFind;
    Event.find = origEventFind;
    invitationCardService.calculateInvitationHash = origCalcHash;
    invitationCardService.ensureInvitationCardImage = origEnsureImg;
  }
}

runTests().catch((err) => {
  console.error('Test failed:', err);
  process.exit(1);
});
