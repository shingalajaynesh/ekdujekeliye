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
import { bulkUpdateFrameAlignments } from '../src/modules/registrations/registration-bulk.controller.js';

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
  } finally {
    Registration.find = origRegFind;
    Event.find = origEventFind;
    invitationCardService.calculateInvitationHash = origCalcHash;
    invitationCardService.ensureInvitationCardImage = origEnsureImg;
  }

  // 6. calculateInvitationHash preserves legacy hashes when zoom=1/offset=0/rotate=0 and invalidates on edits
  const baseReg = {
    inquiryId: 'TST-CROP-1',
    husbandName: 'Aarav',
    wifeName: 'Diya',
    surname: 'Patel',
    couplePhoto: '/api/media/TST-CROP-1/couple-photo?preset=normal',
    programName: 'Test Event',
    programDate: '2026-12-13'
  };
  const baseEvent = { id: 'prog-crop', name: 'Test Event', date: '2026-12-13', cardTemplateUrl: 'https://example.com/tpl.webp' };
  const hDefault = invitationCardService.calculateInvitationHash(baseReg, baseEvent);
  const hExplicitDefault = invitationCardService.calculateInvitationHash(
    { ...baseReg, photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0, photoRotate: 360 },
    baseEvent
  );
  assert.strictEqual(hDefault, hExplicitDefault, 'Default 1/0/0/360 crop fields must preserve baseline hash');

  const hZoom = invitationCardService.calculateInvitationHash({ ...baseReg, photoZoom: 1.25 }, baseEvent);
  const hOffsetX = invitationCardService.calculateInvitationHash({ ...baseReg, photoOffsetX: 15 }, baseEvent);
  const hOffsetY = invitationCardService.calculateInvitationHash({ ...baseReg, photoOffsetY: -20 }, baseEvent);
  const hRotate = invitationCardService.calculateInvitationHash({ ...baseReg, photoRotate: 90 }, baseEvent);
  assert.notStrictEqual(hZoom, hDefault, 'photoZoom must change invitation hash');
  assert.notStrictEqual(hOffsetX, hDefault, 'photoOffsetX must change invitation hash');
  assert.notStrictEqual(hOffsetY, hDefault, 'photoOffsetY must change invitation hash');
  assert.notStrictEqual(hRotate, hDefault, 'photoRotate must change invitation hash');
  assert.notStrictEqual(hRotate, hZoom, 'Distinct edits must produce distinct hashes');

  // 7. generateOfficialCardBuffer supports photoZoom=0.6 & photoRotate=90 -> 576x1024 JPEG
  const splitHalfPhoto = await sharp({
    create: { width: 120, height: 60, channels: 3, background: { r: 210, g: 30, b: 50 } }
  })
    .composite([
      {
        input: await sharp({ create: { width: 60, height: 60, channels: 3, background: { r: 30, g: 90, b: 220 } } })
          .png()
          .toBuffer(),
        left: 60,
        top: 0
      }
    ])
    .jpeg()
    .toBuffer();

  const origFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (url) => {
      if (String(url).includes('couple-photo-split')) {
        return new Response(splitHalfPhoto, { status: 200, headers: { 'content-type': 'image/jpeg' } });
      }
      return new Response(null, { status: 404 });
    };

    const renderEvent = { id: 'prog-render-test', name: 'Render Test', date: '2026-12-13' };
    const card0 = await invitationCardService.generateOfficialCardBuffer(
      { ...baseReg, couplePhoto: 'https://test.invalid/couple-photo-split.jpg', photoZoom: 0.6, photoRotate: 0 },
      renderEvent
    );
    const card90 = await invitationCardService.generateOfficialCardBuffer(
      { ...baseReg, couplePhoto: 'https://test.invalid/couple-photo-split.jpg', photoZoom: 0.6, photoRotate: 90 },
      renderEvent
    );
    const m0 = await sharp(card0).metadata();
    const m90 = await sharp(card90).metadata();
    assert.strictEqual(m0.width, 576);
    assert.strictEqual(m0.height, 1024);
    assert.strictEqual(m90.width, 576);
    assert.strictEqual(m90.height, 1024);
    assert(!card0.equals(card90), '90-degree photo rotation must change rendered invitation card bytes');
  } finally {
    globalThis.fetch = origFetch;
  }

  // 8. bulkUpdateFrameAlignments persists photoRotate & invalidates invitationHash
  const origBulkWrite = Registration.bulkWrite;
  let capturedOps = [];
  try {
    Registration.bulkWrite = async (ops) => {
      capturedOps = ops;
      return { modifiedCount: ops.length };
    };
    let bulkStatus = 200;
    let bulkPayload = null;
    await bulkUpdateFrameAlignments(
      {
        body: {
          alignments: [
            { inquiryId: 'TST-CROP-1', photoZoom: 1.35, photoOffsetX: -12, photoOffsetY: 18, photoRotate: 90 }
          ]
        }
      },
      {
        status(c) { bulkStatus = c; return this; },
        json(p) { bulkPayload = p; return this; }
      }
    );
    assert.strictEqual(bulkStatus, 200);
    assert.strictEqual(bulkPayload.success, true);
    assert.strictEqual(capturedOps.length, 1);
    const setDoc = capturedOps[0].updateOne.update.$set;
    assert.strictEqual(setDoc.photoZoom, 1.35);
    assert.strictEqual(setDoc.photoOffsetX, -12);
    assert.strictEqual(setDoc.photoOffsetY, 18);
    assert.strictEqual(setDoc.photoRotate, 90);
    assert.strictEqual(setDoc.invitationHash, null);
  } finally {
    Registration.bulkWrite = origBulkWrite;
  }

  // 9. Zoomed-out rectangle card (photoZoom=0.6, photoOffsetX=0) centers cleanly over white instead of slamming to left edge
  const origFetchZoom = globalThis.fetch;
  try {
    const solidPhoto = await sharp({
      create: { width: 100, height: 100, channels: 3, background: { r: 10, g: 20, b: 200 } }
    }).jpeg().toBuffer();
    const blankTpl = await sharp({
      create: { width: 576, height: 1024, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 0 } }
    }).png().toBuffer();

    globalThis.fetch = async (url) => {
      if (String(url).includes('solid-blue')) {
        return new Response(solidPhoto, { status: 200, headers: { 'content-type': 'image/jpeg' } });
      }
      if (String(url).includes('blank-tpl')) {
        return new Response(blankTpl, { status: 200, headers: { 'content-type': 'image/png' } });
      }
      return new Response(null, { status: 404 });
    };

    const rectEvent = {
      id: 'prog-zoom-center',
      name: 'Zoom Center Test',
      date: '2026-12-13',
      photoShape: 'rectangle',
      heartX: 157,
      heartY: 91,
      heartWidth: 260,
      heartHeight: 312,
      cardTemplateUrl: 'https://test.invalid/blank-tpl.png'
    };
    const zoomedOutBuf = await invitationCardService.generateOfficialCardBuffer(
      {
        ...baseReg,
        couplePhoto: 'https://test.invalid/solid-blue.jpg',
        photoZoom: 0.6,
        photoOffsetX: 0,
        photoOffsetY: 0,
        photoRotate: 0
      },
      rectEvent
    );
    const { data: rawPixels, info } = await sharp(zoomedOutBuf).raw().toBuffer({ resolveWithObject: true });
    // Center of cutout: x=287, y=247 should be blue (b > 120, r < 80); left edge x=160, y=247 should be white (r > 220, g > 220, b > 220)
    const samplePixel = (px, py) => {
      const idx = (py * info.width + px) * info.channels;
      return { r: rawPixels[idx], g: rawPixels[idx + 1], b: rawPixels[idx + 2] };
    };
    const leftEdge = samplePixel(160, 247);
    const centerPx = samplePixel(287, 247);
    assert(leftEdge.r > 210 && leftEdge.b > 210, `Expected white margin on left edge at zoom 0.6, got ${JSON.stringify(leftEdge)}`);
    assert(centerPx.b > 120 && centerPx.r < 80, `Expected blue photo at center at zoom 0.6, got ${JSON.stringify(centerPx)}`);
  } finally {
    globalThis.fetch = origFetchZoom;
  }

  console.log('ALL 9 TESTS PASSED cleanly!');
}

runTests().catch((err) => {
  console.error('Test failed:', err);
  process.exit(1);
});
