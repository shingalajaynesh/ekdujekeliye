/**
 * PURPOSE:
 * Idempotently reset the test VIP submission (`EK10-IP-01`) and IP sequence counter
 * for `prog-2026-12-13`, reconcile `prog-2026-12-13` approved seat counts, and
 * create/upsert the 3 Sponsor VIP Links targeting `Pure Love` (`zone-pure-love`).
 *
 * COLLECTIONS / PROVIDERS:
 * - MongoDB: submission, passes, payments, whatsapp_messages, counter, program, vip_links
 *
 * USAGE:
 *   Dry-run on Test DB (default):
 *     node scripts/migrate/reset_dec13_vip_and_links.js
 *   Dry-run on Production DB:
 *     node scripts/migrate/reset_dec13_vip_and_links.js --prod
 *   Apply on Production DB:
 *     node scripts/migrate/reset_dec13_vip_and_links.js --prod --apply --allow-production
 *   Verify-only mode:
 *     node scripts/migrate/reset_dec13_vip_and_links.js --prod --verify
 *
 * SAFETY & GUARDS:
 * - Defaults to dry-run on `backend/.env` (ekdujekeliye_test).
 * - Production writes require BOTH `--prod --apply --allow-production`.
 * - Masks URI, verifies target database name, and backs up affected docs to
 *   `backend/scripts/migrate/backups/` before applying any mutation.
 * - Filters strictly to `inquiryId: 'EK10-IP-01'`, `programId: 'prog-2026-12-13'`,
 *   and the 3 named sponsor slugs (`ayaani`, `kaveri`, `dream-investment`).
 *
 * ROLLBACK:
 * - Restore deleted docs from `backend/scripts/migrate/backups/dec13_vip_reset_<db>_<ts>.json`.
 */

import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}

import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

const TARGET_PROGRAM_ID = 'prog-2026-12-13';
const TARGET_TEST_INQUIRY_ID = 'EK10-IP-01';
const TARGET_COUNTER_NAME = `manualInquiryNumber_${TARGET_PROGRAM_ID}`;
const TARGET_ZONE_ID = 'zone-pure-love';

const SPONSOR_LINKS = [
  {
    code: 'ayaani',
    name: 'Title Sponsor - Ayaani',
    sponsorName: 'Ayaani',
    category: 'TITLE_SPONSOR',
    maxSeats: 15
  },
  {
    code: 'kaveri',
    name: 'Powered By - KAVERI',
    sponsorName: 'KAVERI',
    category: 'POWERED_BY',
    maxSeats: 10
  },
  {
    code: 'dream-investment',
    name: 'Co-Powered By - Dream Investment',
    sponsorName: 'Dream Investment',
    category: 'CO_POWERED_BY',
    maxSeats: 8
  }
];

function readMongoUri(envFilePath) {
  const txt = fs.readFileSync(envFilePath, 'utf8');
  const line = txt.split(/\r?\n/).find((l) => l.trim().startsWith('MONGO_URI='));
  if (!line) throw new Error(`MONGO_URI not found in ${envFilePath}`);
  return line.slice('MONGO_URI='.length).trim().replace(/^["']|["']$/g, '');
}

function maskUri(uri) {
  return uri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:***@');
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const isProd = args.has('--prod');
  const isApply = args.has('--apply');
  const allowProd = args.has('--allow-production');
  const isVerify = args.has('--verify');

  if (isProd && isApply && !allowProd) {
    throw new Error('Safety stop: --allow-production is required with --prod --apply.');
  }

  const backendDir = path.resolve(process.cwd());
  const envFile = path.join(backendDir, isProd ? '.env.production' : '.env');
  const uri = readMongoUri(envFile);
  console.log(`[Environment] target=${isProd ? 'PRODUCTION' : 'TEST'} mode=${isVerify ? 'VERIFY' : (isApply ? 'APPLY' : 'DRY-RUN')} uri=${maskUri(uri)}`);

  const conn = await mongoose.createConnection(uri, { serverSelectionTimeoutMS: 20000 }).asPromise();
  const dbName = conn.name;
  const expectedDb = isProd ? 'ekdujekeliye' : 'ekdujekeliye_test';
  if (dbName !== expectedDb) {
    await conn.close();
    throw new Error(`Safety stop: resolved DB "${dbName}" does not match expected "${expectedDb}".`);
  }

  const db = conn.db;
  const submissionCol = db.collection('submission');
  const passesCol = db.collection('passes');
  const paymentsCol = db.collection('payments');
  const waCol = db.collection('whatsapp_messages');
  const counterCol = db.collection('counter');
  const programCol = db.collection('program');
  const vipLinksCol = db.collection('vip_links');

  const program = await programCol.findOne({ id: TARGET_PROGRAM_ID });
  if (!program) {
    await conn.close();
    throw new Error(`Program ${TARGET_PROGRAM_ID} not found in ${dbName}.`);
  }

  const pureLoveZone = (program.zones || []).find((z) => z.id === TARGET_ZONE_ID);
  if (!pureLoveZone) {
    await conn.close();
    throw new Error(`Zone ${TARGET_ZONE_ID} not found on program ${TARGET_PROGRAM_ID}.`);
  }

  const testSub = await submissionCol.findOne({
    inquiryId: TARGET_TEST_INQUIRY_ID,
    programId: TARGET_PROGRAM_ID
  });
  const testPasses = await passesCol.find({ inquiryId: TARGET_TEST_INQUIRY_ID, eventId: TARGET_PROGRAM_ID }).toArray();
  const testPayments = await paymentsCol.find({ inquiryId: TARGET_TEST_INQUIRY_ID, eventId: TARGET_PROGRAM_ID }).toArray();
  const testWa = await waCol.find({ inquiryId: TARGET_TEST_INQUIRY_ID, eventId: TARGET_PROGRAM_ID }).toArray();
  const counterDocs = await counterCol.find({ $or: [{ _id: TARGET_COUNTER_NAME }, { name: TARGET_COUNTER_NAME }] }).toArray();
  const existingSponsorLinks = await vipLinksCol.find({ code: { $in: SPONSOR_LINKS.map((s) => s.code) } }).toArray();
  const remainingIpSubs = await submissionCol.find({
    programId: TARGET_PROGRAM_ID,
    inquiryId: /^EK\d+-IP-/i,
    _id: { $ne: testSub?._id || null },
    isDeleted: { $ne: true }
  }).project({ inquiryId: 1 }).toArray();

  const liveApprovedBefore = await submissionCol.countDocuments({
    programId: TARGET_PROGRAM_ID,
    status: 'approved',
    isDeleted: { $ne: true }
  });
  const livePureLoveBefore = await submissionCol.countDocuments({
    programId: TARGET_PROGRAM_ID,
    status: 'approved',
    isDeleted: { $ne: true },
    $or: [{ zoneId: TARGET_ZONE_ID }, { zoneName: /^Pure Love$/i }]
  });

  console.log('\n=== COHORT PREVIEW ===');
  console.log(`Database: ${dbName}`);
  console.log(`Program: ${program.id} (${program.name}) bookingsCount=${program.bookingsCount}`);
  console.log(`Target Zone: ${pureLoveZone.id} (${pureLoveZone.name}) price=${pureLoveZone.price} capacity=${pureLoveZone.capacity} bookedCouples=${pureLoveZone.bookedCouples}`);
  console.log(`Test Submission EK10-IP-01: ${testSub ? `${testSub._id} (${testSub.husbandName} & ${testSub.wifeName}, status=${testSub.status}, zone=${testSub.zoneId})` : 'NONE'}`);
  console.log(`Live approved counts BEFORE reset -> total=${liveApprovedBefore} (prog.bookingsCount=${program.bookingsCount}), pureLove=${livePureLoveBefore} (zone.bookedCouples=${pureLoveZone.bookedCouples})`);
  console.log(`Related docs -> passes=${testPasses.length}, payments=${testPayments.length}, whatsapp_messages=${testWa.length}`);
  console.log(`Counter docs (${TARGET_COUNTER_NAME}):`, counterDocs);
  console.log(`Remaining non-deleted IP subs on ${TARGET_PROGRAM_ID}: ${remainingIpSubs.length}`);
  console.log(`Existing matching sponsor VIP links: ${existingSponsorLinks.map((l) => `${l.code}(${l.status}, max=${l.maxSeats})`).join(', ') || 'NONE'}`);

  if (isVerify || !isApply) {
    const allDec13Links = await vipLinksCol.find({ programId: TARGET_PROGRAM_ID }).toArray();
    console.log(`\nCurrent VIP links on ${TARGET_PROGRAM_ID}:`, allDec13Links.map((l) => ({
      code: l.code, name: l.name, sponsorName: l.sponsorName, category: l.category,
      targetZoneId: l.targetZoneId, targetZoneName: l.targetZoneName,
      maxSeats: l.maxSeats, usedSeats: l.usedSeats, approvedSeats: l.approvedSeats, status: l.status
    })));
    await conn.close();
    console.log(isVerify ? '\n[Verify Complete]' : '\n[Dry-Run Complete — No Changes Written]');
    return;
  }

  // Backup affected docs before mutation
  const backupDir = path.join(backendDir, 'scripts', 'migrate', 'backups');
  fs.mkdirSync(backupDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(backupDir, `dec13_vip_reset_${dbName}_${stamp}.json`);
  fs.writeFileSync(backupPath, JSON.stringify({
    timestamp: new Date().toISOString(),
    dbName,
    testSub,
    testPasses,
    testPayments,
    testWa,
    counterDocs,
    programSnapshot: {
      id: program.id,
      bookingsCount: program.bookingsCount,
      bookedInquiryIdsCount: (program.bookedInquiryIds || []).length,
      zones: (program.zones || []).map((z) => ({
        id: z.id,
        name: z.name,
        capacity: z.capacity,
        bookedCouples: z.bookedCouples,
        hasTestIdInZone: Array.isArray(z.bookedInquiryIds) ? z.bookedInquiryIds.includes(TARGET_TEST_INQUIRY_ID) : false
      }))
    },
    existingSponsorLinks
  }, null, 2));
  console.log(`\n[Backup Saved] ${backupPath}`);

  // 1. Delete test EK10-IP-01 records
  const subDel = testSub ? await submissionCol.deleteOne({ _id: testSub._id }) : { deletedCount: 0 };
  const passDel = await passesCol.deleteMany({ inquiryId: TARGET_TEST_INQUIRY_ID, eventId: TARGET_PROGRAM_ID });
  const pmtDel = await paymentsCol.deleteMany({ inquiryId: TARGET_TEST_INQUIRY_ID, eventId: TARGET_PROGRAM_ID });
  const waDel = await waCol.deleteMany({ inquiryId: TARGET_TEST_INQUIRY_ID, eventId: TARGET_PROGRAM_ID });

  // 2. Pull EK10-IP-01 from program/zone bookedInquiryIds and decrement counts strictly by 1 if approved/tracked
  const hasZoneTracked = Array.isArray(pureLoveZone.bookedInquiryIds) && pureLoveZone.bookedInquiryIds.includes(TARGET_TEST_INQUIRY_ID);
  if (testSub || hasZoneTracked) {
    await programCol.updateOne(
      { _id: program._id },
      { $pull: { bookedInquiryIds: TARGET_TEST_INQUIRY_ID } }
    );
    await programCol.updateOne(
      { _id: program._id, 'zones.id': TARGET_ZONE_ID },
      {
        $pull: { 'zones.$.bookedInquiryIds': TARGET_TEST_INQUIRY_ID },
        ...((hasZoneTracked || testSub?.status === 'approved') && pureLoveZone.bookedCouples > 0
          ? { $inc: { 'zones.$.bookedCouples': -1, bookingsCount: -1 } }
          : {})
      }
    );
  }

  // 3. Reset IP sequence counter cleanly
  const nextSeq = remainingIpSubs.length > 0
    ? Math.max(...remainingIpSubs.map((s) => Number(String(s.inquiryId).split('-').pop()) || 0))
    : 0;
  if (counterDocs.length > 0) {
    await counterCol.updateMany(
      { $or: [{ _id: TARGET_COUNTER_NAME }, { name: TARGET_COUNTER_NAME }] },
      { $set: { seq: nextSeq } }
    );
  } else {
    await counterCol.insertOne({ name: TARGET_COUNTER_NAME, seq: nextSeq });
  }

  // 4. Verify Pure Love remaining capacity handles all 3 sponsor quotas (33 seats)
  const freshProg = await programCol.findOne({ _id: program._id });
  const freshPureLove = (freshProg.zones || []).find((z) => z.id === TARGET_ZONE_ID);
  const totalRequestedSponsorSeats = SPONSOR_LINKS.reduce((acc, s) => acc + s.maxSeats, 0);
  const remainingZoneCapacity = (freshPureLove.capacity || 0) - (freshPureLove.bookedCouples || 0);
  if (freshPureLove.capacity > 0 && remainingZoneCapacity < totalRequestedSponsorSeats) {
    await conn.close();
    throw new Error(`Insufficient capacity in Pure Love: remaining=${remainingZoneCapacity}, needed=${totalRequestedSponsorSeats}`);
  }

  // 5. Idempotently upsert the 3 Sponsor VIP Links
  const now = new Date();
  const linkResults = [];
  for (const s of SPONSOR_LINKS) {
    const existing = await vipLinksCol.findOne({ code: s.code });
    if (existing) {
      await vipLinksCol.updateOne(
        { _id: existing._id },
        {
          $set: {
            name: s.name,
            sponsorName: s.sponsorName,
            category: s.category,
            targetZoneId: freshPureLove.id,
            targetZoneName: freshPureLove.name,
            programId: freshProg.id,
            programName: freshProg.name,
            programDate: freshProg.date,
            maxSeats: s.maxSeats,
            usedSeats: 0,
            approvedSeats: 0,
            status: 'ACTIVE',
            isDefault: false,
            updatedAt: now
          }
        }
      );
      linkResults.push({ code: s.code, action: 'updated' });
    } else {
      await vipLinksCol.insertOne({
        name: s.name,
        category: s.category,
        sponsorName: s.sponsorName,
        inviterName: '',
        inviterPhone: '',
        targetZoneId: freshPureLove.id,
        targetZoneName: freshPureLove.name,
        code: s.code,
        programId: freshProg.id,
        programName: freshProg.name,
        programDate: freshProg.date,
        maxSeats: s.maxSeats,
        usedSeats: 0,
        approvedSeats: 0,
        status: 'ACTIVE',
        isDefault: false,
        notes: `${s.sponsorName} (${s.maxSeats} Pure Love couple passes)`,
        createdBy: 'migration_reset_dec13_vip_and_links',
        createdAt: now,
        updatedAt: now
      });
      linkResults.push({ code: s.code, action: 'inserted' });
    }
  }

  const verifiedLinks = await vipLinksCol.find({ programId: TARGET_PROGRAM_ID }).sort({ createdAt: 1 }).toArray();
  const verifiedCounters = await counterCol.find({ $or: [{ _id: TARGET_COUNTER_NAME }, { name: TARGET_COUNTER_NAME }] }).toArray();

  console.log('\n=== APPLY SUMMARY ===');
  console.log(`Deleted test EK10-IP-01 -> sub=${subDel.deletedCount}, passes=${passDel.deletedCount}, payments=${pmtDel.deletedCount}, whatsapp=${waDel.deletedCount}`);
  console.log(`Program bookingsCount=${freshProg.bookingsCount}, PureLove bookedCouples=${freshPureLove.bookedCouples}/${freshPureLove.capacity}`);
  console.log('Counter state:', verifiedCounters);
  console.log('Sponsor links result:', linkResults);
  console.log('Verified Dec 13 VIP links:', verifiedLinks.map((l) => ({
    code: l.code,
    name: l.name,
    category: l.category,
    sponsorName: l.sponsorName,
    targetZoneId: l.targetZoneId,
    targetZoneName: l.targetZoneName,
    maxSeats: l.maxSeats,
    usedSeats: l.usedSeats,
    status: l.status
  })));

  await conn.close();
}

main().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
