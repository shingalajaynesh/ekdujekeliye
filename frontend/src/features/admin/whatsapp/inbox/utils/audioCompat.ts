'use client';

/**
 * Browser audio compatibility helper for WhatsApp Voice Notes (`audio/ogg; codecs=opus`).
 * Chrome/Firefox/Android play Ogg Opus natively; iPhone/iPad/macOS Safari do not.
 * When native Ogg Opus isn't supported, parses the Ogg container in JS, decodes Opus via
 * lightweight dynamically-loaded `opus-decoder` WASM, and produces a standard 48kHz PCM WAV Blob.
 */

let cachedCanPlayOggOpus: boolean | null = null;

export function canPlayOggOpus(): boolean {
  if (typeof document === 'undefined') return true;
  if (cachedCanPlayOggOpus !== null) return cachedCanPlayOggOpus;
  try {
    const audio = document.createElement('audio');
    const probe = audio.canPlayType('audio/ogg; codecs=opus') || audio.canPlayType('audio/ogg');
    cachedCanPlayOggOpus = probe === 'probably' || probe === 'maybe';
  } catch {
    cachedCanPlayOggOpus = false;
  }
  return cachedCanPlayOggOpus;
}

export function needsOggTranscode(mimeType?: string): boolean {
  const mime = (mimeType || '').toLowerCase();
  return (mime.includes('ogg') || mime.includes('opus')) && !canPlayOggOpus();
}

function readUint16LE(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8);
}

/**
 * Extract logical Opus packets + OpusHead header metadata from an Ogg bitstream.
 */
function parseOggOpusPackets(oggBytes: Uint8Array): {
  packets: Uint8Array[];
  channels: number;
  preSkip: number;
} {
  const packets: Uint8Array[] = [];
  let pendingChunks: Uint8Array[] = [];
  let offset = 0;

  while (offset + 27 <= oggBytes.length) {
    // Verify 'OggS' capture pattern
    if (
      oggBytes[offset] !== 0x4f ||
      oggBytes[offset + 1] !== 0x67 ||
      oggBytes[offset + 2] !== 0x67 ||
      oggBytes[offset + 3] !== 0x53
    ) {
      break;
    }

    const numSegments = oggBytes[offset + 26];
    const tableStart = offset + 27;
    if (tableStart + numSegments > oggBytes.length) break;

    let bodyStart = tableStart + numSegments;
    let packetChunkLen = 0;

    for (let s = 0; s < numSegments; s++) {
      const segLen = oggBytes[tableStart + s];
      if (bodyStart + segLen > oggBytes.length) {
        bodyStart = oggBytes.length;
        break;
      }
      packetChunkLen += segLen;

      if (segLen < 255) {
        const segmentData = oggBytes.subarray(bodyStart, bodyStart + packetChunkLen);
        bodyStart += packetChunkLen;
        packetChunkLen = 0;

        if (pendingChunks.length > 0) {
          pendingChunks.push(segmentData);
          const totalLen = pendingChunks.reduce((acc, c) => acc + c.length, 0);
          const merged = new Uint8Array(totalLen);
          let pos = 0;
          for (const chunk of pendingChunks) {
            merged.set(chunk, pos);
            pos += chunk.length;
          }
          packets.push(merged);
          pendingChunks = [];
        } else {
          packets.push(segmentData);
        }
      } else {
        if (s === numSegments - 1) {
          const segmentData = oggBytes.subarray(bodyStart, bodyStart + packetChunkLen);
          bodyStart += packetChunkLen;
          packetChunkLen = 0;
          pendingChunks.push(segmentData);
        }
      }
    }

    offset = bodyStart;
  }

  let channels = 1;
  let preSkip = 0;
  let audioStartIndex = 0;

  if (packets[0] && packets[0].length >= 12) {
    const sig = String.fromCharCode(...packets[0].subarray(0, 8));
    if (sig === 'OpusHead') {
      channels = Math.max(1, Math.min(2, packets[0][9] || 1));
      preSkip = readUint16LE(packets[0], 10);
      audioStartIndex = 1;
    }
  }

  if (packets[audioStartIndex] && packets[audioStartIndex].length >= 8) {
    const tagSig = String.fromCharCode(...packets[audioStartIndex].subarray(0, 8));
    if (tagSig === 'OpusTags') {
      audioStartIndex += 1;
    }
  }

  return {
    packets: packets.slice(audioStartIndex).filter((p) => p.length > 0),
    channels,
    preSkip
  };
}

function encodePcmToWavBlob(
  channelData: Float32Array[],
  sampleRate: number,
  preSkipSamples: number
): Blob {
  const numChannels = Math.max(1, Math.min(2, channelData.length));
  const rawTotal = channelData[0]?.length || 0;
  const startSample = Math.min(rawTotal, Math.max(0, preSkipSamples));
  const numSamples = Math.max(0, rawTotal - startSample);
  const dataByteLen = numSamples * numChannels * 2;
  const buffer = new ArrayBuffer(44 + dataByteLen);
  const view = new DataView(buffer);

  const writeStr = (off: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLen, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataByteLen, true);

  let writeOff = 44;
  for (let i = startSample; i < rawTotal; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channelData[ch]?.[i] || 0));
      view.setInt16(writeOff, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      writeOff += 2;
    }
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

/**
 * Decode an Ogg/Opus Blob into a universal 16-bit PCM WAV Blob playable on iPhone Safari / iPad / Mac.
 */
export async function convertOggOpusBlobToWavBlob(oggBlob: Blob): Promise<Blob> {
  const bytes = new Uint8Array(await oggBlob.arrayBuffer());
  const { packets, channels, preSkip } = parseOggOpusPackets(bytes);
  if (packets.length === 0) {
    throw new Error('No decodable Opus audio frames found.');
  }

  const { OpusDecoder } = await import('opus-decoder');
  const decoder = new OpusDecoder({ channels: channels === 2 ? 2 : 1, sampleRate: 48000 });
  try {
    await decoder.ready;
    const decoded = decoder.decodeFrames(packets);
    if (!decoded || decoded.samplesDecoded <= 0) {
      throw new Error('Empty decoded Opus audio stream.');
    }
    return encodePcmToWavBlob(decoded.channelData, decoded.sampleRate || 48000, preSkip);
  } finally {
    decoder.free();
  }
}
