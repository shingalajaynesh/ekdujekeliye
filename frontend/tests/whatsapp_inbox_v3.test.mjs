import test from 'node:test';
import assert from 'node:assert/strict';
import { computeBottomNavSlots } from '../src/utils/adminBottomNavSlots.ts';
import { parseLocationFromText } from '../src/features/admin/whatsapp/inbox/utils/locationParser.ts';
import {
  computeOggCrc32,
  buildOggPage,
  getOpusPacketSampleCount48k,
  remuxWebmOpusToOggOpus
} from '../src/features/admin/whatsapp/inbox/utils/webmOpusToOggOpus.ts';

function buildEbmlElement(idBytes, payload) {
  const len = payload.length;
  const sizeBytes = len < 127
    ? Uint8Array.of(0x80 | len)
    : Uint8Array.of(0x40 | ((len >> 8) & 0x3f), len & 0xff);
  const out = new Uint8Array(idBytes.length + sizeBytes.length + payload.length);
  out.set(idBytes, 0);
  out.set(sizeBytes, idBytes.length);
  out.set(payload, idBytes.length + sizeBytes.length);
  return out;
}

function concatBytes(...arrays) {
  const total = arrays.reduce((s, a) => s + a.length, 0);
  const out = new Uint8Array(total);
  let pos = 0;
  for (const a of arrays) {
    out.set(a, pos);
    pos += a.length;
  }
  return out;
}

test('computeBottomNavSlots places WhatsApp Chat in center when scanner is disabled for Vidura and Karna', () => {
  const viduraInbox = computeBottomNavSlots({
    role: 'admin',
    isSuperAdmin: false,
    userFeatures: { scanner: false, whatsapp_inbox: true, whatsapp: true, finance: false }
  });
  assert.equal(viduraInbox.length, 5);
  assert.equal(viduraInbox[2].id, 'whatsapp_inbox');
  assert.equal(viduraInbox[2].isCenterAction, true);
  assert.ok(!viduraInbox.some(t => t.id === 'scanner'));

  const viduraFallback = computeBottomNavSlots({
    role: 'admin',
    isSuperAdmin: false,
    userFeatures: { scanner: false, whatsapp_inbox: false, whatsapp: true }
  });
  assert.equal(viduraFallback.length, 5);
  assert.equal(viduraFallback[2].id, 'whatsapp');
  assert.equal(viduraFallback[2].isCenterAction, true);

  const viduraWithScanner = computeBottomNavSlots({
    role: 'admin',
    isSuperAdmin: false,
    userFeatures: { scanner: true, whatsapp_inbox: true }
  });
  assert.equal(viduraWithScanner[2].id, 'scanner');

  const karnaInbox = computeBottomNavSlots({
    role: 'staff',
    isSuperAdmin: false,
    userFeatures: { scanner: false, whatsapp_inbox: true, whatsapp: true, vip_passes: true }
  });
  assert.equal(karnaInbox.length, 5);
  assert.equal(karnaInbox[2].id, 'whatsapp_inbox');
  assert.equal(karnaInbox[2].isCenterAction, true);
  assert.ok(!karnaInbox.some(t => t.id === 'scanner'));

  const krishnaTabs = computeBottomNavSlots({
    role: 'superadmin',
    isSuperAdmin: true,
    userFeatures: { scanner: false }
  });
  assert.equal(krishnaTabs[2].id, 'scanner');
});

test('parseLocationFromText extracts coordinates from Google Maps URLs and raw coordinate pairs', () => {
  assert.deepEqual(
    parseLocationFromText('https://www.google.com/maps/place/Hall/@21.1702401,72.8310607,17z'),
    { latitude: 21.1702401, longitude: 72.8310607 }
  );
  assert.deepEqual(
    parseLocationFromText('https://maps.google.com/?q=22.3039,70.8022'),
    { latitude: 22.3039, longitude: 70.8022 }
  );
  assert.deepEqual(
    parseLocationFromText('!3d23.0225!4d72.5714'),
    { latitude: 23.0225, longitude: 72.5714 }
  );
  assert.deepEqual(parseLocationFromText(' 21.17, 72.83 '), { latitude: 21.17, longitude: 72.83 });
  assert.equal(parseLocationFromText('99.5, 72.83'), null);
  assert.equal(parseLocationFromText('no coords here'), null);
});

test('remuxWebmOpusToOggOpus creates valid OggS BOS/OpusTags/EOS pages with accurate CRC32', () => {
  // Synthetic Opus packet (TOC 0xf8 => config 31 (20ms SWB/FB), code 0 (1 frame => 960 samples @ 48kHz))
  const pkt1 = Uint8Array.of(0xf8, 0x01, 0x02, 0x03);
  const pkt2 = Uint8Array.of(0xf8, 0x04, 0x05, 0x06);
  assert.equal(getOpusPacketSampleCount48k(pkt1), 960);

  const trackEntry = buildEbmlElement(
    [0xae],
    concatBytes(
      buildEbmlElement([0xd7], Uint8Array.of(1)),
      buildEbmlElement([0x86], Buffer.from('A_OPUS', 'ascii')),
      buildEbmlElement([0xe1], concatBytes(buildEbmlElement([0x9f], Uint8Array.of(1))))
    )
  );
  const tracks = buildEbmlElement([0x16, 0x54, 0xae, 0x6b], trackEntry);
  const block1 = buildEbmlElement([0xa3], concatBytes(Uint8Array.of(0x81, 0x00, 0x00, 0x00), pkt1));
  const block2 = buildEbmlElement([0xa3], concatBytes(Uint8Array.of(0x81, 0x00, 0x14, 0x00), pkt2));
  const cluster = buildEbmlElement([0x1f, 0x43, 0xb6, 0x75], concatBytes(block1, block2));
  const segment = buildEbmlElement([0x18, 0x53, 0x80, 0x67], concatBytes(tracks, cluster));

  const ogg = remuxWebmOpusToOggOpus(segment);
  assert.equal(Buffer.from(ogg.subarray(0, 4)).toString('ascii'), 'OggS');
  assert.equal(ogg[5], 0x02, 'First page must carry BOS flag');
  assert.ok(Buffer.from(ogg).includes(Buffer.from('OpusHead', 'ascii')));
  assert.ok(Buffer.from(ogg).includes(Buffer.from('OpusTags', 'ascii')));

  // Verify CRC on synthetic Ogg page matches computeOggCrc32
  const singlePage = buildOggPage({ payloads: [pkt1], headerType: 0x04, granulePos: 960n, serialNumber: 12345, sequenceNumber: 0 });
  const storedCrc = new DataView(singlePage.buffer).getUint32(22, true);
  singlePage[22] = 0; singlePage[23] = 0; singlePage[24] = 0; singlePage[25] = 0;
  assert.equal(storedCrc, computeOggCrc32(singlePage));
});
