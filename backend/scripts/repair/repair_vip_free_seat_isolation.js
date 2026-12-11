/**
 * PURPOSE:
 * Repair historical VIP vs Free Seat isolation bugs in MongoDB:
 * 1. Any Free Seat Link registration (`freeSeatLinkId` / `freeSeatLinkCode` / `freeSeatType`)
 *    mistakenly stamped with `isVip: true`, `vipLinkCode`, `vipLinkName`, or `vipCategory`
 *    is cleaned (`isVip: false`, unset `vipLink*`/`vipCategory`).
 * 2. Any remaining `ACTIVE` Free Seat Links belonging to closed/mega past events
 *    (e.g. `prog-25oct-mega-seminar-2026`) are marked `status: 'CLOSED'` (preserving historical docs).
 *
 * COLLECTIONS / PROVIDERS:
 * - MongoDB primary (and Oct 25 DB if OCT25_DB_NAME configured): submission, free_seat_links, program
 *
 * USAGE:
 *   Dry-run on Test DB (default):
 *     node scripts/repair/repair_vip_free_seat_isolation.js
 *   Dry-run on Production DB:
 *     node scripts/repair/repair_vip_free_seat_isolation.js --prod
 *   Apply on Production DB:
 *     node scripts/repair/repair_vip_free_seat_isolation.js --prod --apply --allow-production
 *
 * ROLLBACK:
 * - Restore affected submission & link docs from `backend/scripts/repair/backups/repair_vip_isolation_<db>_<ts>.json`.
 */

import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}

import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

function readEnvMap(envFilePath) {
  const txt = fs.readFileSync(envFilePath, 'utf8');
  const map = {};
  for (const line of txt.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx === -1) continue;
    const k = trimmed.slice(0, idx).trim();
    const v = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
    map[k] = v;
  }
  return map;
}

function maskUri(uri) {
  return uri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:***@');
}

function deriveDbUri(baseUri, targetDbName) {
  if (!targetDbName) return '';
  return baseUri.replace(/\/([^/?]+)(\?|$)/, `/${targetDbName}$2`);
}

const FREE_SEAT_SUB_FILTER = {
  $or: [
    { freeSeatLinkId: { $ne: null } },
    { freeSeatLinkCode: { $nin: [null, ''] } },
    { freeSeatType: { $nin: [null, ''] } }
  ]
};

const POLLUTED_FREE_SEAT_VIP_FILTER = {
  $and: [
    FREE_SEAT_SUB_FILTER,
    {
      $or: [
        { isVip: true },
        { vipLinkCode: { $exists: true, $ne: null } },
        { vipLinkName: { $exists: true, $ne: null } },
        { vipCategory: { $exists: true, $ne: null } }
      ]
    }
  ]
};

const FALSE_POSITIVE_NON_VIP_FILTER = {
  isVip: true,
  freeSeatLinkId: null,
  freeSeatLinkCode: { $in: [null, ''] },
  freeSeatType: { $in: [null, ''] },
  vipLinkCode: { $in: [null, ''] },
  vipLinkName: { $in: [null, ''] },
  vipCategory: { $in: [null, ''] },
  vipPassIssued: { $ne: true },
  'payment.provider': { $nin: ['manual_invite', 'staff_desk_vip'] },
  inquiryId: { $not: /(?:^|-)(?:IP|VIP)-/i }
};

async function processDatabase({ label, uri, expectedDb, isApply, backupDir, stamp }) {
  const conn = await mongoose.createConnection(uri, { serverSelectionTimeoutMS: 20000 }).asPromise();
  if (expectedDb && conn.name !== expectedDb) {
    await conn.close();
    throw new Error(`Safety stop: resolved DB "${conn.name}" does not match "${expectedDb}".`);
  }

  const db = conn.db;
  const subCol = db.collection('submission');
  const fsLinkCol = db.collection('free_seat_links');
  const progCol = db.collection('program');

  const pollutedFreeSubs = await subCol.find(POLLUTED_FREE_SEAT_VIP_FILTER).toArray();

  // Closed events whose ACTIVE free_seat_links should be locked CLOSED
  const closedEvents = await progCol.find({
    $or: [
      { status: { $in: ['completed', 'archived', 'registration_closed'] } },
      { isRegistrationOpen: false },
      { isInquiryClosed: true },
      { isMegaEvent: true }
    ]
  }).project({ id: 1, slug: 1, date: 1 }).toArray();
  const closedEventIds = Array.from(new Set([
    ...closedEvents.flatMap((e) => [e.id, e.slug, e.date].filter(Boolean)),
    'prog-25oct-mega-seminar-2026'
  ]));

  const activeClosedEventLinks = await fsLinkCol.find({
    programId: { $in: closedEventIds },
    status: 'ACTIVE'
  }).toArray();

  const missingCodeOnFreeSubs = pollutedFreeSubs.filter((s) => !s.freeSeatLinkCode && s.vipLinkCode);

  console.log(`\n=== [${label}] DB: ${conn.name} ===`);
  console.log(`Polluted Free Seat rows with VIP flags: ${pollutedFreeSubs.length} (missing freeSeatLinkCode: ${missingCodeOnFreeSubs.length})`);
  if (pollutedFreeSubs.length > 0) {
    console.log('Sample polluted Free Seat rows:', pollutedFreeSubs.slice(0, 5).map((s) => ({
      inquiryId: s.inquiryId,
      programId: s.programId,
      freeSeatLinkCode: s.freeSeatLinkCode,
      vipLinkCode: s.vipLinkCode,
      isVip: s.isVip
    })));
  }

  console.log(`ACTIVE free_seat_links on closed/mega events to mark CLOSED: ${activeClosedEventLinks.length}`);
  if (activeClosedEventLinks.length > 0) {
    console.log('Sample links to close:', activeClosedEventLinks.slice(0, 10).map((l) => `${l.code} (${l.programId}, ${l.linkType})`));
  }

  if (!isApply) {
    await conn.close();
    return;
  }

  // Backup cohort before mutation
  fs.mkdirSync(backupDir, { recursive: true });
  const backupPath = path.join(backupDir, `repair_vip_isolation_${conn.name}_${stamp}.json`);
  fs.writeFileSync(backupPath, JSON.stringify({
    timestamp: new Date().toISOString(),
    dbName: conn.name,
    pollutedFreeSubs: pollutedFreeSubs.map((s) => ({
      _id: s._id,
      inquiryId: s.inquiryId,
      isVip: s.isVip,
      freeSeatLinkId: s.freeSeatLinkId,
      freeSeatLinkCode: s.freeSeatLinkCode,
      vipLinkCode: s.vipLinkCode,
      vipLinkName: s.vipLinkName,
      vipCategory: s.vipCategory
    })),
    activeClosedEventLinks
  }, null, 2));
  console.log(`[Backup Saved] ${backupPath}`);

  // 1a. Backfill freeSeatLinkCode if any edge row only had vipLinkCode before unsetting
  for (const s of missingCodeOnFreeSubs) {
    await subCol.updateOne({ _id: s._id }, { $set: { freeSeatLinkCode: s.vipLinkCode } });
  }

  // 1b. Clean VIP flags on Free Seat registrations
  const freeCleanRes = await subCol.updateMany(POLLUTED_FREE_SEAT_VIP_FILTER, {
    $set: { isVip: false },
    $unset: { vipLinkCode: '', vipLinkName: '', vipCategory: '' }
  });

  // 2. Mark ACTIVE closed-event links (Oct 25, etc.) as CLOSED
  const closeLinksRes = await fsLinkCol.updateMany(
    { programId: { $in: closedEventIds }, status: 'ACTIVE' },
    { $set: { status: 'CLOSED', updatedAt: new Date() } }
  );

  // Verify post-state
  const postPolluted = await subCol.countDocuments(POLLUTED_FREE_SEAT_VIP_FILTER);
  const postActiveClosedLinks = await fsLinkCol.countDocuments({ programId: { $in: closedEventIds }, status: 'ACTIVE' });

  console.log(`\n[${label}] AFTER APPLY:`);
  console.log(`- Cleaned Free Seat rows: modified=${freeCleanRes.modifiedCount}, remaining=${postPolluted}`);
  console.log(`- Closed Oct25/Historical active links: modified=${closeLinksRes.modifiedCount}, remaining=${postActiveClosedLinks}`);

  await conn.close();
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const isProd = args.has('--prod');
  const isApply = args.has('--apply');
  const allowProd = args.has('--allow-production');

  if (isProd && isApply && !allowProd) {
    throw new Error('Safety stop: --allow-production is required with --prod --apply.');
  }

  const backendDir = path.resolve(process.cwd());
  const envFile = path.join(backendDir, isProd ? '.env.production' : '.env');
  const envMap = readEnvMap(envFile);
  const primaryUri = envMap.MONGO_URI;
  if (!primaryUri) throw new Error(`MONGO_URI missing in ${envFile}`);

  const oct25DbName = envMap.OCT25_DB_NAME || '';
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupDir = path.join(backendDir, 'scripts', 'repair', 'backups');

  console.log(`[Environment] target=${isProd ? 'PRODUCTION' : 'TEST'} mode=${isApply ? 'APPLY' : 'DRY-RUN'} primary=${maskUri(primaryUri)}`);

  await processDatabase({
    label: isProd ? 'PRIMARY-PROD' : 'PRIMARY-TEST',
    uri: primaryUri,
    expectedDb: isProd ? 'ekdujekeliye' : 'ekdujekeliye_test',
    isApply,
    backupDir,
    stamp
  });

  if (oct25DbName && isProd) {
    const octUri = deriveDbUri(primaryUri, oct25DbName);
    await processDatabase({
      label: `OCT25 (${oct25DbName})`,
      uri: octUri,
      expectedDb: oct25DbName,
      isApply,
      backupDir,
      stamp
    });
  }

  if (!isApply) {
    console.log('\n[Dry-Run Complete — No Changes Written]');
  }
}

main().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
