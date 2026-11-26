/**
 * Pure TypeScript WebM (EBML/Matroska) -> Ogg-Opus container remuxer + Ogg CRC32.
 * Meta WhatsApp Cloud API accepts audio/ogg (Opus) voice notes directly, whereas Chrome/Android
 * MediaRecorder emits audio/webm;codecs=opus. Remuxing Opus packets client-side avoids WebM rejection
 * without requiring server-side FFmpeg.
 */

const OGG_CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let r = i << 24;
    for (let j = 0; j < 8; j++) {
      r = (r & 0x80000000) !== 0 ? ((r << 1) ^ 0x04c11db7) : (r << 1);
    }
    table[i] = r >>> 0;
  }
  return table;
})();

export function computeOggCrc32(bytes: Uint8Array): number {
  let crc = 0;
  for (let i = 0; i < bytes.length; i++) {
    crc = ((crc << 8) ^ OGG_CRC_TABLE[((crc >>> 24) ^ bytes[i]) & 0xff]) >>> 0;
  }
  return crc >>> 0;
}

export function buildOggPage({
  payloads,
  headerType = 0,
  granulePos = 0,
  serialNumber,
  sequenceNumber
}: {
  payloads: Uint8Array[];
  headerType?: number;
  granulePos?: number;
  serialNumber: number;
  sequenceNumber: number;
}): Uint8Array {
  const lacing: number[] = [];
  let totalDataBytes = 0;

  for (const pkt of payloads) {
    totalDataBytes += pkt.length;
    let remaining = pkt.length;
    while (remaining >= 255) {
      lacing.push(255);
      remaining -= 255;
    }
    lacing.push(remaining);
  }

  const headerSize = 27 + lacing.length;
  const page = new Uint8Array(headerSize + totalDataBytes);
  const view = new DataView(page.buffer);

  // "OggS"
  page[0] = 0x4f;
  page[1] = 0x67;
  page[2] = 0x67;
  page[3] = 0x53;
  page[4] = 0x00; // stream_structure_version
  page[5] = headerType & 0xff;

  const granuleLow = granulePos >>> 0;
  const granuleHigh = Math.floor(granulePos / 0x100000000) >>> 0;
  view.setUint32(6, granuleLow, true);
  view.setUint32(10, granuleHigh, true);
  view.setUint32(14, serialNumber >>> 0, true);
  view.setUint32(18, sequenceNumber >>> 0, true);
  view.setUint32(22, 0, true); // CRC placeholder
  page[26] = lacing.length & 0xff;
  for (let i = 0; i < lacing.length; i++) {
    page[27 + i] = lacing[i];
  }

  let offset = headerSize;
  for (const pkt of payloads) {
    page.set(pkt, offset);
    offset += pkt.length;
  }

  const crc = computeOggCrc32(page);
  view.setUint32(22, crc, true);
  return page;
}

/**
 * Parse Opus packet duration in 48kHz PCM samples per RFC 6716 Section 3.1.
 */
export function getOpusPacketSampleCount48k(packet: Uint8Array): number {
  if (!packet || packet.length < 1) return 960;
  const toc = packet[0];
  const config = (toc >> 3) & 0x1f;
  const code = toc & 0x03;

  let frameSamples: number;
  if (config >= 16) {
    frameSamples = [120, 240, 480, 960][config & 0x03];
  } else if (config >= 12) {
    frameSamples = [480, 960][config & 0x01];
  } else {
    frameSamples = [480, 960, 1920, 2880][config & 0x03];
  }

  let frameCount = 1;
  if (code === 1 || code === 2) {
    frameCount = 2;
  } else if (code === 3) {
    frameCount = packet.length >= 2 ? Math.max(1, packet[1] & 0x3f) : 1;
  }

  return frameSamples * frameCount;
}

function readEbmlVint(bytes: Uint8Array, offset: number, keepMarker: boolean): { value: number; length: number; unknown: boolean } | null {
  if (offset >= bytes.length) return null;
  const first = bytes[offset];
  if (first === 0) return null;

  let width = 1;
  let mask = 0x80;
  while (width <= 8 && (first & mask) === 0) {
    mask >>= 1;
    width++;
  }
  if (width > 8 || offset + width > bytes.length) return null;

  const maskedFirst = keepMarker ? first : (first & ~mask);
  let value = maskedFirst;
  let allOnes = !keepMarker && maskedFirst === (mask - 1);

  for (let i = 1; i < width; i++) {
    const b = bytes[offset + i];
    value = value * 256 + b;
    if (b !== 0xff) allOnes = false;
  }

  return { value, length: width, unknown: !keepMarker && allOnes };
}

function readAscii(bytes: Uint8Array, start: number, end: number): string {
  let out = '';
  for (let i = start; i < end; i++) {
    const c = bytes[i];
    if (c === 0) break;
    out += String.fromCharCode(c);
  }
  return out;
}

function readUint(bytes: Uint8Array, start: number, end: number): number {
  let val = 0;
  for (let i = start; i < end; i++) {
    val = val * 256 + bytes[i];
  }
  return val;
}

function readFloat(bytes: Uint8Array, start: number, len: number): number {
  const view = new DataView(bytes.buffer, bytes.byteOffset + start, len);
  if (len === 4) return view.getFloat32(0, false);
  if (len === 8) return view.getFloat64(0, false);
  return 48000;
}

function extractFramesFromBlock(block: Uint8Array, targetTrackNumber: number): Uint8Array[] {
  if (block.length < 4) return [];
  const trackVint = readEbmlVint(block, 0, false);
  if (!trackVint) return [];
  if (targetTrackNumber > 0 && trackVint.value !== targetTrackNumber) return [];

  const flagsIdx = trackVint.length + 2; // +2 bytes int16 relative timecode
  if (flagsIdx >= block.length) return [];
  const flags = block[flagsIdx];
  const lacing = (flags >> 1) & 0x03;
  let pos = flagsIdx + 1;

  if (lacing === 0) {
    return pos < block.length ? [block.subarray(pos)] : [];
  }

  if (pos >= block.length) return [];
  const frameCount = block[pos++] + 1;
  const sizes: number[] = [];

  if (lacing === 1) {
    // Xiph lacing
    for (let i = 0; i < frameCount - 1; i++) {
      let size = 0;
      while (pos < block.length) {
        const b = block[pos++];
        size += b;
        if (b < 255) break;
      }
      sizes.push(size);
    }
  } else if (lacing === 2) {
    // Fixed-size lacing
    const remaining = block.length - pos;
    const each = Math.floor(remaining / frameCount);
    for (let i = 0; i < frameCount - 1; i++) sizes.push(each);
  } else if (lacing === 3) {
    // EBML lacing
    const first = readEbmlVint(block, pos, false);
    if (!first) return [];
    pos += first.length;
    let prev = first.value;
    sizes.push(prev);
    for (let i = 1; i < frameCount - 1; i++) {
      const deltaVint = readEbmlVint(block, pos, false);
      if (!deltaVint) return [];
      pos += deltaVint.length;
      const bias = Math.pow(2, 7 * deltaVint.length - 1) - 1;
      prev = prev + (deltaVint.value - bias);
      sizes.push(Math.max(0, prev));
    }
  }

  const frames: Uint8Array[] = [];
  for (const s of sizes) {
    if (pos + s <= block.length && s > 0) {
      frames.push(block.subarray(pos, pos + s));
    }
    pos += s;
  }
  if (pos < block.length) {
    frames.push(block.subarray(pos));
  }
  return frames;
}

const CONTAINER_ELEMENTS = new Set([
  0x1a45dfa3, // EBML
  0x18538067, // Segment
  0x1654ae6b, // Tracks
  0xae,       // TrackEntry
  0xe1,       // Audio
  0x1f43b675, // Cluster
  0xa0        // BlockGroup
]);

/**
 * Extract Opus frames & header metadata from a WebM byte stream and repackage as valid Ogg/Opus.
 */
export function remuxWebmOpusToOggOpus(webmBytes: Uint8Array): Uint8Array {
  let codecPrivate: Uint8Array | null = null;
  let channels = 1;
  let inputSampleRate = 48000;
  let preSkip = 312;
  let opusTrackNumber = 0;

  let currentTrackNumber = 0;
  let currentCodecId = '';
  const opusPackets: Uint8Array[] = [];

  const scanRange = (start: number, end: number) => {
    let offset = start;
    while (offset < end) {
      const idToken = readEbmlVint(webmBytes, offset, true);
      if (!idToken) break;
      const idEnd = offset + idToken.length;
      const sizeToken = readEbmlVint(webmBytes, idEnd, false);
      if (!sizeToken) break;

      const dataStart = idEnd + sizeToken.length;
      const dataEnd = sizeToken.unknown ? end : Math.min(end, dataStart + sizeToken.value);
      const id = idToken.value;

      if (id === 0xae) {
        currentTrackNumber = 0;
        currentCodecId = '';
        scanRange(dataStart, dataEnd);
      } else if (CONTAINER_ELEMENTS.has(id)) {
        scanRange(dataStart, dataEnd);
      } else if (id === 0xd7) {
        // TrackNumber
        currentTrackNumber = readUint(webmBytes, dataStart, dataEnd);
        if (currentCodecId === 'A_OPUS') opusTrackNumber = currentTrackNumber;
      } else if (id === 0x86) {
        // CodecID
        currentCodecId = readAscii(webmBytes, dataStart, dataEnd);
        if (currentCodecId === 'A_OPUS' && currentTrackNumber > 0) {
          opusTrackNumber = currentTrackNumber;
        }
      } else if (id === 0x63a2) {
        // CodecPrivate
        const slice = webmBytes.subarray(dataStart, dataEnd);
        if (
          slice.length >= 19 &&
          slice[0] === 0x4f && slice[1] === 0x70 && slice[2] === 0x75 && slice[3] === 0x73 &&
          slice[4] === 0x48 && slice[5] === 0x65 && slice[6] === 0x61 && slice[7] === 0x64
        ) {
          codecPrivate = slice;
        }
      } else if (id === 0x9f) {
        // Channels
        channels = Math.max(1, Math.min(2, readUint(webmBytes, dataStart, dataEnd)));
      } else if (id === 0xb5) {
        // SamplingFrequency
        const sr = Math.round(readFloat(webmBytes, dataStart, dataEnd - dataStart));
        if (sr > 0) inputSampleRate = sr;
      } else if (id === 0x56aa) {
        // CodecDelay in nanoseconds
        const ns = readUint(webmBytes, dataStart, dataEnd);
        if (ns > 0) preSkip = Math.round((ns * 48000) / 1_000_000_000);
      } else if (id === 0xa3 || id === 0xa1) {
        // SimpleBlock or Block
        const blockFrames = extractFramesFromBlock(
          webmBytes.subarray(dataStart, dataEnd),
          opusTrackNumber
        );
        for (const frame of blockFrames) {
          if (frame.length > 0) opusPackets.push(frame);
        }
      }

      offset = dataEnd > offset ? dataEnd : offset + 1;
    }
  };

  scanRange(0, webmBytes.length);

  if (opusPackets.length === 0) {
    throw new Error('No Opus audio packets found inside WebM recording.');
  }

  let opusHead: Uint8Array;
  if (codecPrivate) {
    opusHead = new Uint8Array(codecPrivate);
  } else {
    opusHead = new Uint8Array(19);
    const view = new DataView(opusHead.buffer);
    // "OpusHead"
    opusHead.set([0x4f, 0x70, 0x75, 0x73, 0x48, 0x65, 0x61, 0x64], 0);
    opusHead[8] = 1; // version
    opusHead[9] = channels;
    view.setUint16(10, preSkip, true);
    view.setUint32(12, inputSampleRate, true);
    view.setInt16(16, 0, true); // output gain
    opusHead[18] = 0; // channel mapping family
  }

  // Build "OpusTags" page (RFC 7845 Section 5.2)
  const vendor = 'EkDujeKeLiye';
  const opusTags = new Uint8Array(8 + 4 + vendor.length + 4);
  const tagView = new DataView(opusTags.buffer);
  opusTags.set([0x4f, 0x70, 0x75, 0x73, 0x54, 0x61, 0x67, 0x73], 0);
  tagView.setUint32(8, vendor.length, true);
  for (let i = 0; i < vendor.length; i++) {
    opusTags[12 + i] = vendor.charCodeAt(i);
  }
  tagView.setUint32(12 + vendor.length, 0, true); // 0 user comments

  const serialNumber = (Math.floor(Math.random() * 0x7fffffff) + 1) >>> 0;
  const pages: Uint8Array[] = [];
  let seq = 0;

  pages.push(
    buildOggPage({
      payloads: [opusHead],
      headerType: 0x02, // BOS
      granulePos: 0,
      serialNumber,
      sequenceNumber: seq++
    })
  );

  pages.push(
    buildOggPage({
      payloads: [opusTags],
      headerType: 0x00,
      granulePos: 0,
      serialNumber,
      sequenceNumber: seq++
    })
  );

  // Batch up to 25 Opus packets (~0.5s) per Ogg page
  const PACKETS_PER_PAGE = 25;
  let granulePos = preSkip;

  for (let i = 0; i < opusPackets.length; i += PACKETS_PER_PAGE) {
    const batch = opusPackets.slice(i, i + PACKETS_PER_PAGE);
    for (const pkt of batch) {
      granulePos += getOpusPacketSampleCount48k(pkt);
    }
    const isLast = i + PACKETS_PER_PAGE >= opusPackets.length;
    pages.push(
      buildOggPage({
        payloads: batch,
        headerType: isLast ? 0x04 : 0x00, // EOS on last page
        granulePos,
        serialNumber,
        sequenceNumber: seq++
      })
    );
  }

  const totalLen = pages.reduce((acc, p) => acc + p.length, 0);
  const oggResult = new Uint8Array(totalLen);
  let writeAt = 0;
  for (const p of pages) {
    oggResult.set(p, writeAt);
    writeAt += p.length;
  }
  return oggResult;
}
