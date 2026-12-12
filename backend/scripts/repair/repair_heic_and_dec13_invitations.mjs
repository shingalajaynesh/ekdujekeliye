/**
 * PURPOSE:
 * Repair HEIC/HEIF couple photos stored as unreadable `.jpg` blobs in public R2,
 * ensure rendered R2 invitation cards for all approved (Paid + VIP) registrations
 * with real uploaded couple photos, and optionally export a clean ZIP archive of
 * ONLY approved (Paid + VIP) invitation cards with real couple photos (skipping
 * missing-photo registrations into a CSV report).
 *
 * COLLECTIONS / PROVIDERS:
 * - MongoDB: program (`Event`), submission (`Registration`)
 * - Cloudflare R2: `edkl-private-media` (couple WebP variants), `edkl-public-media` (invitation JPEG)
 *
 * SAFETY & GUARDS:
 * - Default: DRY-RUN on TEST database (`backend/.env`).
 * - Inspect prod (no writes):
 *   node backend/scripts/repair/repair_heic_and_dec13_invitations.mjs --prod --event=prog-2026-12-13
 * - Execute prod repair + export ZIP:
 *   node backend/scripts/repair/repair_heic_and_dec13_invitations.mjs --apply --allow-production --event=prog-2026-12-13 --export-zip=output/EDKL_13Dec2026_Approved_Paid_VIP_Invitation_Cards.zip
 *
 * ROLLBACK:
 * - Writes pre-mutation snapshots of touched registrations to `backend/scripts/repair/backups/`.
 */

import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
try {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch (_) {}

import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import mongoose from 'mongoose';
import sharp from 'sharp';

const isApply = process.argv.includes('--apply');
const isAllowProduction = process.argv.includes('--allow-production');
const isProdTarget = process.argv.includes('--prod') || isAllowProduction;
const eventArg = process.argv.find((a) => a.startsWith('--event='));
const targetEventId = eventArg ? eventArg.split('=').slice(1).join('=').trim() : '';
const exportZipArg = process.argv.find((a) => a.startsWith('--export-zip='));
const exportZipPath = exportZipArg ? exportZipArg.split('=').slice(1).join('=').trim() : '';

if (!targetEventId) {
  console.error('[ERROR] Refusing broad mutation without --event=<programId> (e.g. --event=prog-2026-12-13).');
  process.exit(1);
}

if (isApply && isProdTarget && !isAllowProduction) {
  console.error('[ERROR] Production writes require --allow-production.');
  process.exit(1);
}

const repoRoot = fs.existsSync('backend/src') ? process.cwd() : path.resolve(process.cwd(), '..');
const envFile = path.join(repoRoot, isProdTarget ? 'backend/.env.production' : 'backend/.env');
if (!fs.existsSync(envFile)) {
  console.error(`[ERROR] Environment file not found: ${envFile}`);
  process.exit(1);
}

// Load target environment BEFORE importing env.js / r2Provider so test and prod never cross
for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
  const idx = trimmed.indexOf('=');
  const key = trimmed.substring(0, idx).trim();
  let val = trimmed.substring(idx + 1).trim();
  if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
    val = val.slice(1, -1);
  }
  process.env[key] = val;
}

const { env, extractDatabaseName } = await import('../../src/config/env.js');
const { Event } = await import('../../src/models/Event.js');
const { Registration } = await import('../../src/models/Registration.js');
const { r2Provider } = await import('../../src/integrations/r2/r2.provider.js');
const { invitationCardService } = await import('../../src/services/invitationCard.service.js');
const { isHeifBuffer, uploadCouplePhotoVariantsToPrivateR2 } = await import('../../src/utils/imageCodec.js');
const { invalidateRegistrationMediaCache } = await import('../../src/modules/media/media.controller.js');

function maskUri(uri) {
  return String(uri || '').replace(/(mongodb(?:\+srv)?:\/\/[^:]+:)([^@]+)(@)/, '$1***$3');
}

function isMissingPhoto(reg) {
  const p = String(reg.couplePhoto || '').trim().toLowerCase();
  return !p || p.includes('sample_couple') || p.includes('missing_couple') || p.length < 5;
}

function buildStoreZipBuffer(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const dataBuf = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data, 'utf8');
    const crc = zlib.crc32(dataBuf) >>> 0;

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(0, 8); // STORE
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(dataBuf.length, 18);
    localHeader.writeUInt32LE(dataBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(dataBuf.length, 20);
    centralHeader.writeUInt32LE(dataBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    localParts.push(localHeader, nameBuf, dataBuf);
    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + dataBuf.length;
  }

  const centralSize = centralParts.reduce((sum, b) => sum + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, ...centralParts, eocd]);
}

async function run() {
  const resolvedDbName = extractDatabaseName(env.MONGO_URI);
  if (isProdTarget && resolvedDbName !== 'ekdujekeliye') {
    throw new Error(`Safety block: expected production DB 'ekdujekeliye', got '${resolvedDbName}'`);
  }
  if (!isProdTarget && resolvedDbName === 'ekdujekeliye') {
    throw new Error('Safety block: non-prod mode cannot connect to production DB');
  }

  console.log(`[Mode] ${isApply ? 'APPLY' : 'DRY-RUN'} | Target: ${isProdTarget ? 'PRODUCTION' : 'TEST'} (${resolvedDbName}) | URI: ${maskUri(env.MONGO_URI)}`);
  await mongoose.connect(env.MONGO_URI, { family: 4, serverSelectionTimeoutMS: 20000 });

  const event = await Event.findOne({ $or: [{ id: targetEventId }, { slug: targetEventId }] }).lean();
  if (!event) {
    throw new Error(`Event not found: ${targetEventId}`);
  }
  console.log(`[Event] ${event.id} (${event.name}) | Template: ${event.cardTemplateUrl || event.cardTemplate || 'NONE'}`);

  const allRegs = await Registration.find({
    programId: event.id,
    isDeleted: { $ne: true }
  });

  // 1. Identify any registration whose couplePhoto points to HTTP URL without private R2 WebP (or contains HEIC bytes)
  const heicCandidates = [];
  for (const reg of allRegs) {
    if (isMissingPhoto(reg)) continue;
    const cp = String(reg.couplePhoto || '').trim();
    if (!cp.startsWith('http')) continue;
    try {
      const res = await fetch(cp);
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      const ct = String(res.headers.get('content-type') || '').toLowerCase();
      if (isHeifBuffer(buf) || ct.includes('heic') || ct.includes('heif')) {
        heicCandidates.push({ reg, buf, originalUrl: cp });
      }
    } catch (err) {
      console.warn(`[Scan Warn] Could not fetch ${reg.inquiryId}: ${err.message}`);
    }
  }

  console.log(`[HEIC Scan] Total registrations: ${allRegs.length} | HEIC candidates found: ${heicCandidates.length}`);
  for (const { reg, buf, originalUrl } of heicCandidates) {
    console.log(`  -> HEIC: ${reg.inquiryId} (${reg.status}) | ${(buf.length / 1024).toFixed(0)} KB | ${originalUrl}`);
  }

  const approvedWithPhoto = allRegs.filter((r) => r.status === 'approved' && !isMissingPhoto(r));
  const approvedMissingPhoto = allRegs.filter((r) => r.status === 'approved' && isMissingPhoto(r));
  const needsCardRegen = approvedWithPhoto.filter((reg) => {
    const hash = invitationCardService.calculateInvitationHash(reg, event);
    const isHeic = heicCandidates.some((h) => h.reg.inquiryId === reg.inquiryId);
    return isHeic || !reg.invitationCardUrl || reg.invitationHash !== hash;
  });

  console.log('[Approved Cohort]', {
    approvedTotal: approvedWithPhoto.length + approvedMissingPhoto.length,
    approvedWithPhoto: approvedWithPhoto.length,
    approvedMissingPhotoSkipped: approvedMissingPhoto.length,
    needsCardGenerationOrRefresh: needsCardRegen.length,
    sampleMissingIds: approvedMissingPhoto.map((r) => r.inquiryId)
  });

  if (isApply) {
    const backupIds = new Set([
      ...heicCandidates.map((h) => h.reg.inquiryId),
      ...needsCardRegen.map((r) => r.inquiryId)
    ]);
    if (backupIds.size > 0) {
      const backupDir = path.join(repoRoot, 'backend/scripts/repair/backups');
      fs.mkdirSync(backupDir, { recursive: true });
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const backupFile = path.join(backupDir, `heic_inv_repair_${event.id}_${resolvedDbName}_${stamp}.json`);
      const backupDocs = allRegs
        .filter((r) => backupIds.has(r.inquiryId))
        .map((r) => r.toObject());
      fs.writeFileSync(backupFile, JSON.stringify(backupDocs, null, 2));
      console.log(`[Backup] Saved ${backupDocs.length} pre-mutation records -> ${backupFile}`);
    }

    let repairedHeic = 0;
    for (const { reg, buf } of heicCandidates) {
      const eventKey = event.sequenceNumber
        ? `EK${String(event.sequenceNumber).padStart(2, '0')}`
        : (reg.inquiryId.split('-')[0] || 'EK10');
      const uploaded = await uploadCouplePhotoVariantsToPrivateR2({
        buffer: buf,
        inquiryId: reg.inquiryId,
        eventKey,
        effort: 4
      });
      reg.mediaProvider = uploaded.mediaProvider;
      reg.r2Media = uploaded.r2Media;
      reg.couplePhoto = uploaded.couplePhoto;
      reg.photoThumbnailUrl = uploaded.photoThumbnailUrl;
      reg.invitationHash = null;
      reg.invitationCardUrl = null;
      await reg.save();
      invalidateRegistrationMediaCache(reg.inquiryId);
      repairedHeic++;
      console.log(`[HEIC Repaired -> Private R2] ${reg.inquiryId} (${reg.r2Media.normalKey})`);
    }

    let regeneratedCards = 0;
    const cx = Math.round((event.heartX ?? 100) + (event.heartWidth ?? 388) / 2);
    const cy = Math.round((event.heartY ?? 132) + (event.heartHeight ?? 374) / 2);

    for (const reg of approvedWithPhoto) {
      const hash = invitationCardService.calculateInvitationHash(reg, event);
      if (reg.invitationCardUrl && reg.invitationHash === hash) continue;

      const cardRes = await invitationCardService.ensureInvitationCardImage(reg, event);
      regeneratedCards++;

      // Pixel verification for freshly regenerated cards
      const verifyRes = await fetch(cardRes.cardUrl);
      const cardBuf = Buffer.from(await verifyRes.arrayBuffer());
      const raw = await sharp(cardBuf).ensureAlpha().raw().toBuffer();
      const idx = (cy * 576 + cx) * 4;
      const centerRgb = [raw[idx], raw[idx + 1], raw[idx + 2]];
      if (centerRgb[0] >= 252 && centerRgb[1] >= 252 && centerRgb[2] >= 252) {
        throw new Error(`Verification failed for ${reg.inquiryId}: card cutout center pixel is still white (${centerRgb.join(',')})`);
      }
      console.log(`[Card Rendered & Verified] ${reg.inquiryId} -> ${cardRes.cardUrl} (center RGB: [${centerRgb.join(',')}])`);
    }

    console.log(`[Apply Summary] repairedHeic=${repairedHeic}, regeneratedCards=${regeneratedCards}`);
  }

  // 2. Export Approved (Paid + VIP) With Real Photos ZIP if requested
  if (exportZipPath) {
    const absZipPath = path.isAbsolute(exportZipPath) ? exportZipPath : path.join(repoRoot, exportZipPath);
    fs.mkdirSync(path.dirname(absZipPath), { recursive: true });

    const freshApprovedWithPhoto = (await Registration.find({
      programId: event.id,
      status: 'approved',
      isDeleted: { $ne: true }
    }).lean())
      .filter((r) => !isMissingPhoto(r))
      .sort((a, b) => a.inquiryId.localeCompare(b.inquiryId, undefined, { numeric: true }));

    const entries = [];
    const manifestRows = [];
    const missingCardUrls = [];
    const CONCURRENCY = 16;

    for (let i = 0; i < freshApprovedWithPhoto.length; i += CONCURRENCY) {
      const chunk = freshApprovedWithPhoto.slice(i, i + CONCURRENCY);
      const loadedChunk = await Promise.all(chunk.map(async (reg) => {
        if (!reg.invitationCardUrl) {
          missingCardUrls.push(reg.inquiryId);
          return null;
        }
        const res = await fetch(reg.invitationCardUrl);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} fetching card for ${reg.inquiryId}: ${reg.invitationCardUrl}`);
        }
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length < 1000 || buf[0] !== 0xff || buf[1] !== 0xd8) {
          throw new Error(`Invalid JPEG buffer for ${reg.inquiryId} (${buf.length} bytes)`);
        }
        const couple = [
          reg.husbandName && reg.wifeName ? `${reg.husbandName} & ${reg.wifeName}` : reg.husbandName || reg.wifeName || '',
          reg.surname || ''
        ].filter(Boolean).join(' ').trim();
        const safeCouple = (couple || 'Couple').replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
        const filename = `${reg.inquiryId}_${safeCouple || 'Couple'}.jpg`;
        return { reg, buf, couple, filename };
      }));

      for (const item of loadedChunk) {
        if (!item) continue;
        entries.push({ name: item.filename, data: item.buf });
        manifestRows.push({
          file: item.filename,
          inquiryId: item.reg.inquiryId,
          couple: item.couple || 'Couple',
          phone: item.reg.phoneNumber || '',
          tier: item.reg.zoneName || '',
          vip: Boolean(item.reg.isVip || /-(IP|VIP)-/i.test(item.reg.inquiryId))
        });
      }
    }

    if (missingCardUrls.length > 0) {
      throw new Error(`Cannot build complete ZIP: ${missingCardUrls.length} approved cards still lack invitationCardUrl (${missingCardUrls.join(', ')}). Run with --apply first.`);
    }

    let manifestCsv = '\uFEFFFile,Token ID,Couple Name,Mobile,Tier,VIP\n';
    for (const row of manifestRows) {
      manifestCsv += `"${row.file}","${row.inquiryId}","${row.couple.replace(/"/g, '""')}","'${row.phone}","${row.tier.replace(/"/g, '""')}","${row.vip ? 'YES' : 'NO'}"\n`;
    }
    entries.push({ name: 'Invitation_Manifest.csv', data: manifestCsv });

    if (approvedMissingPhoto.length > 0) {
      let skippedCsv = '\uFEFFToken ID,Couple Name,Tier,Mobile,Photo Upload Link\n';
      for (const sub of approvedMissingPhoto) {
        const couple = `${sub.husbandName || ''} & ${sub.wifeName || ''} ${sub.surname || ''}`.trim();
        const photoUrl = `https://www.ekdujekeliye.in/photo/${encodeURIComponent(sub.inquiryId)}`;
        skippedCsv += `"${sub.inquiryId}","${couple.replace(/"/g, '""')}","${(sub.zoneName || '').replace(/"/g, '""')}","'${sub.phoneNumber || ''}","${photoUrl}"\n`;
      }
      entries.push({ name: `Skipped_${approvedMissingPhoto.length}_Missing_Photo_Links.csv`, data: skippedCsv });
    }

    const zipBuf = buildStoreZipBuffer(entries);
    fs.writeFileSync(absZipPath, zipBuf);

    // Read-back verification of ZIP central directory entry count
    const eocdCount = zipBuf.readUInt16LE(zipBuf.length - 14);
    console.log('[ZIP Exported & Verified]', {
      path: absZipPath,
      sizeMB: (zipBuf.length / (1024 * 1024)).toFixed(2),
      totalZipEntries: eocdCount,
      jpegCardsCount: manifestRows.length,
      vipCardsIncluded: manifestRows.filter((r) => r.vip).length,
      skippedMissingPhotos: approvedMissingPhoto.length
    });
  }

  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error('[FATAL]', err);
  try {
    await mongoose.disconnect();
  } catch (_) {}
  process.exit(1);
});
