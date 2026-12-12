import crypto from 'crypto';
import sharp from 'sharp';
import heicConvert from 'heic-convert';
import { r2Provider } from '../integrations/r2/r2.provider.js';

const HEIF_BRANDS = new Set(['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'mif1', 'msf1']);

/**
 * Detect ISO-BMFF HEIF/HEIC container signature (`....ftyp<brand>`).
 */
export function isHeifBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return false;
  if (buffer.toString('ascii', 4, 8) !== 'ftyp') return false;
  const brand = buffer.toString('ascii', 8, 12).toLowerCase();
  return HEIF_BRANDS.has(brand);
}

/**
 * Ensure an uploaded or stored image buffer can be decoded by Sharp on any OS
 * (Linux containers often ship libvips/sharp without HEVC/HEIF patent codecs).
 */
export async function ensureSharpReadableBuffer(inputBuffer) {
  if (!Buffer.isBuffer(inputBuffer) || inputBuffer.length === 0) {
    throw new Error('Empty image buffer');
  }

  const heifHeader = isHeifBuffer(inputBuffer);
  if (!heifHeader) {
    try {
      const meta = await sharp(inputBuffer).metadata();
      if (meta && meta.format !== 'heif') {
        return inputBuffer;
      }
    } catch {
      // Fall through to decode verification / conversion below
    }
  }

  try {
    // Force full pixel decode first; platforms with libheif handle HEIC natively.
    return await sharp(inputBuffer).rotate().jpeg({ quality: 92 }).toBuffer();
  } catch (sharpErr) {
    if (!heifHeader) {
      throw sharpErr;
    }
    const output = await heicConvert({
      buffer: inputBuffer,
      format: 'JPEG',
      quality: 0.92
    });
    const converted = Buffer.isBuffer(output) ? output : Buffer.from(output);
    // Verify decoded output cleanly before returning
    await sharp(converted).metadata();
    return converted;
  }
}

/**
 * Generate thumb/normal/large WebP variants cleanly and store them in the private R2 bucket.
 */
export async function uploadCouplePhotoVariantsToPrivateR2({
  buffer,
  inquiryId,
  eventKey = 'EK06',
  effort = 4
}) {
  const readableBuffer = await ensureSharpReadableBuffer(buffer);
  const opaqueMediaId = crypto.randomBytes(16).toString('hex');
  const cleanEventKey = String(eventKey || inquiryId?.split('-')[0] || 'EK06').trim() || 'EK06';
  const baseKey = `prod/events/${cleanEventKey}/registrations/${inquiryId}/couple/${opaqueMediaId}`;
  const thumbKey = `${baseKey}/thumb.webp`;
  const normalKey = `${baseKey}/normal.webp`;
  const largeKey = `${baseKey}/large.webp`;

  const [thumbBuf, normBuf, largeBuf] = await Promise.all([
    sharp(readableBuffer).rotate().resize(240, null, { withoutEnlargement: true }).webp({ quality: 80, effort }).toBuffer(),
    sharp(readableBuffer).rotate().resize(720, null, { withoutEnlargement: true }).webp({ quality: 82, effort }).toBuffer(),
    sharp(readableBuffer).rotate().resize(1200, null, { withoutEnlargement: true }).webp({ quality: 85, effort }).toBuffer()
  ]);

  await Promise.all([
    r2Provider.putObject({ bucket: r2Provider.privateBucket, key: thumbKey, body: thumbBuf, contentType: 'image/webp', cacheControl: 'private, max-age=3600, no-transform' }),
    r2Provider.putObject({ bucket: r2Provider.privateBucket, key: normalKey, body: normBuf, contentType: 'image/webp', cacheControl: 'private, max-age=3600, no-transform' }),
    r2Provider.putObject({ bucket: r2Provider.privateBucket, key: largeKey, body: largeBuf, contentType: 'image/webp', cacheControl: 'private, max-age=3600, no-transform' })
  ]);

  return {
    mediaProvider: 'R2',
    couplePhoto: `/api/media/${inquiryId}/couple-photo?preset=normal`,
    photoThumbnailUrl: `/api/media/${inquiryId}/couple-photo?preset=thumb`,
    r2Media: {
      status: 'R2_PRIMARY',
      bucket: r2Provider.privateBucket,
      isPrivate: true,
      key: normalKey,
      thumbKey,
      normalKey,
      largeKey,
      thumbUrl: null,
      normalUrl: null,
      largeUrl: null,
      verifiedAt: new Date()
    }
  };
}
