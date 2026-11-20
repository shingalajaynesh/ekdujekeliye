import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import { env } from '../../src/config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function run() {
  const isApply = process.argv.includes('--apply');
  console.log(`\n======================================================`);
  console.log(`SURAT INQUIRY ID & ZONE RE-SYNC MIGRATION`);
  console.log(`MODE: ${isApply ? '🚨 LIVE MUTATION (--apply)' : '🔍 DRY RUN (Preview only)'}`);
  console.log(`======================================================\n`);

  const conn = await mongoose.createConnection(env.PROD_MONGO_URI, { family: 4 }).asPromise();
  const db = conn.useDb('ekdujekeliye');
  console.log('Connected to ekdujekeliye production database!\n');

  const SubCollection = db.collection('submission');
  const PassCollection = db.collection('passes');
  const PayCollection = db.collection('payments');
  const CounterCol = db.collection('counter');
  const CountersCol = db.collection('counters');

  // 1. Fetch all Surat submissions
  const dec6Submissions = await SubCollection.find({
    $or: [{ programId: 'prog-2026-12-06' }, { programDate: '2026-12-06' }]
  }).sort({ createdAt: 1 }).toArray();

  const dec13Submissions = await SubCollection.find({
    $or: [{ programId: 'prog-2026-12-13' }, { programDate: '2026-12-13' }]
  }).sort({ createdAt: 1 }).toArray();

  console.log(`Found ${dec6Submissions.length} submissions for Dec 6 (prog-2026-12-06)`);
  console.log(`Found ${dec13Submissions.length} submissions for Dec 13 (prog-2026-12-13)\n`);

  // 2. Fetch all Surat passes and payments
  const allOldInquiryIds = [
    ...dec6Submissions.map(s => s.inquiryId),
    ...dec13Submissions.map(s => s.inquiryId)
  ];

  const existingPasses = await PassCollection.find({
    inquiryId: { $in: allOldInquiryIds }
  }).toArray();

  const existingPayments = await PayCollection.find({
    inquiryId: { $in: allOldInquiryIds }
  }).toArray();

  console.log(`Found ${existingPasses.length} passes and ${existingPayments.length} payments associated with Surat.\n`);

  // 3. Backup prior to any changes
  const backupData = {
    timestamp: new Date().toISOString(),
    dec6Submissions,
    dec13Submissions,
    existingPasses,
    existingPayments
  };

  const backupDir = path.resolve(__dirname, '../seed/backups');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }
  const backupFile = path.join(backupDir, `surat_full_resync_backup_${Date.now()}.json`);
  fs.writeFileSync(backupFile, JSON.stringify(backupData, null, 2));
  console.log(`✅ Complete automated backup saved to:\n   ${backupFile}\n`);

  // Helper to map submissions into planned updates
  const plannedSubmissionUpdates = [];
  const plannedPassUpdates = [];
  const plannedPaymentUpdates = [];

  // --- DEC 6 MAPPING ---
  // Split into Warm Hug (₹1500) and Pure Love (₹3000)
  const dec6WarmHug = [];
  const dec6PureLove = [];

  for (const s of dec6Submissions) {
    const isPL = s.zoneId === 'zone-hira-premi' || s.zoneId === 'zone-pure-love' ||
                 (s.zoneName || '').toLowerCase().includes('hira') || (s.zoneName || '').toLowerCase().includes('pure') ||
                 s.zonePrice === 3000 || s.payment?.amount === 3000;
    if (isPL) {
      dec6PureLove.push(s);
    } else {
      dec6WarmHug.push(s);
    }
  }

  // Warm Hug Dec 6: EK09-WH-001 to EK09-WH-031
  let whNum6 = 1;
  for (const s of dec6WarmHug) {
    const newInquiryId = `EK09-WH-${String(whNum6).padStart(3, '0')}`;
    whNum6++;
    plannedSubmissionUpdates.push({
      _id: s._id,
      oldInquiryId: s.inquiryId,
      newInquiryId,
      couple: `${s.husbandName} & ${s.wifeName} ${s.surname}`,
      phone: s.phoneNumber,
      zoneId: 'zone-warm-hug',
      zoneName: 'Warm Hug',
      zonePrice: 1500,
      prog: 'prog-2026-12-06'
    });
  }

  // Pure Love Dec 6: EK09-PL-001 to EK09-PL-002
  let plNum6 = 1;
  for (const s of dec6PureLove) {
    const newInquiryId = `EK09-PL-${String(plNum6).padStart(3, '0')}`;
    plNum6++;
    plannedSubmissionUpdates.push({
      _id: s._id,
      oldInquiryId: s.inquiryId,
      newInquiryId,
      couple: `${s.husbandName} & ${s.wifeName} ${s.surname}`,
      phone: s.phoneNumber,
      zoneId: 'zone-pure-love',
      zoneName: 'Pure Love',
      zonePrice: 3000,
      prog: 'prog-2026-12-06'
    });
  }

  // --- DEC 13 MAPPING ---
  const dec13WarmHug = [];
  const dec13PureLove = [];

  for (const s of dec13Submissions) {
    const isPL = s.zoneId === 'zone-hira-premi' || s.zoneId === 'zone-pure-love' ||
                 (s.zoneName || '').toLowerCase().includes('hira') || (s.zoneName || '').toLowerCase().includes('pure') ||
                 s.zonePrice === 3000 || s.payment?.amount === 3000;
    if (isPL) {
      dec13PureLove.push(s);
    } else {
      dec13WarmHug.push(s);
    }
  }

  // Warm Hug Dec 13: EK10-WH-001 to EK10-WH-004
  let whNum13 = 1;
  for (const s of dec13WarmHug) {
    const newInquiryId = `EK10-WH-${String(whNum13).padStart(3, '0')}`;
    whNum13++;
    plannedSubmissionUpdates.push({
      _id: s._id,
      oldInquiryId: s.inquiryId,
      newInquiryId,
      couple: `${s.husbandName} & ${s.wifeName} ${s.surname}`,
      phone: s.phoneNumber,
      zoneId: 'zone-warm-hug',
      zoneName: 'Warm Hug',
      zonePrice: 1500,
      prog: 'prog-2026-12-13'
    });
  }

  // Pure Love Dec 13: EK10-PL-001 to EK10-PL-002
  let plNum13 = 1;
  for (const s of dec13PureLove) {
    const newInquiryId = `EK10-PL-${String(plNum13).padStart(3, '0')}`;
    plNum13++;
    plannedSubmissionUpdates.push({
      _id: s._id,
      oldInquiryId: s.inquiryId,
      newInquiryId,
      couple: `${s.husbandName} & ${s.wifeName} ${s.surname}`,
      phone: s.phoneNumber,
      zoneId: 'zone-pure-love',
      zoneName: 'Pure Love',
      zonePrice: 3000,
      prog: 'prog-2026-12-13'
    });
  }

  // Link passes and payments to planned new IDs
  const idMap = new Map();
  for (const item of plannedSubmissionUpdates) {
    idMap.set(item.oldInquiryId, item.newInquiryId);
  }

  for (const p of existingPasses) {
    const mappedNewId = idMap.get(p.inquiryId);
    if (mappedNewId) {
      plannedPassUpdates.push({
        _id: p._id,
        passId: p.passId,
        oldInquiryId: p.inquiryId,
        newInquiryId: mappedNewId
      });
    }
  }

  for (const pay of existingPayments) {
    const mappedNewId = idMap.get(pay.inquiryId);
    if (mappedNewId) {
      plannedPaymentUpdates.push({
        _id: pay._id,
        oldInquiryId: pay.inquiryId,
        newInquiryId: mappedNewId
      });
    }
  }

  // Output Plan Summary
  console.log(`======================================================`);
  console.log(`PLANNED SUBMISSION UPDATES (${plannedSubmissionUpdates.length} total)`);
  console.log(`======================================================`);
  for (const u of plannedSubmissionUpdates) {
    console.log(`  [${u.prog}] ${u.oldInquiryId.padEnd(14)} -> ${u.newInquiryId.padEnd(14)} | ${u.zoneName.padEnd(10)} ₹${u.zonePrice} | ${u.couple}`);
  }

  console.log(`\n======================================================`);
  console.log(`PLANNED PASS UPDATES (${plannedPassUpdates.length} total)`);
  console.log(`======================================================`);
  for (const pu of plannedPassUpdates) {
    console.log(`  Pass ${pu.passId}: ${pu.oldInquiryId} -> ${pu.newInquiryId}`);
  }

  console.log(`\n======================================================`);
  console.log(`PLANNED PAYMENT UPDATES (${plannedPaymentUpdates.length} total)`);
  console.log(`======================================================`);
  for (const py of plannedPaymentUpdates) {
    console.log(`  Payment ${py._id}: ${py.oldInquiryId} -> ${py.newInquiryId}`);
  }

  if (!isApply) {
    console.log(`\n[DRY RUN FINISHED] Zero changes made to production database.`);
    console.log(`To execute this migration live, run with --apply:\n  node --env-file=.env scripts/migrate/migrate_surat_resync_ek09_ek10_zones.js --apply\n`);
    await conn.close();
    return;
  }

  // 4. APPLY MIGRATION TO DATABASE
  console.log(`\n🚨 APPLYING CHANGES TO PRODUCTION DATABASE...`);

  // A. Update Submissions
  for (const u of plannedSubmissionUpdates) {
    await SubCollection.updateOne(
      { _id: u._id },
      {
        $set: {
          inquiryId: u.newInquiryId,
          previousInquiryId: u.oldInquiryId,
          zoneId: u.zoneId,
          zoneName: u.zoneName,
          zonePrice: u.zonePrice
        }
      }
    );
  }
  console.log(`  ✓ Updated ${plannedSubmissionUpdates.length} submissions in 'submission' collection.`);

  // B. Update Passes
  for (const pu of plannedPassUpdates) {
    await PassCollection.updateOne(
      { _id: pu._id },
      {
        $set: {
          inquiryId: pu.newInquiryId,
          previousInquiryId: pu.oldInquiryId
        }
      }
    );
  }
  console.log(`  ✓ Updated ${plannedPassUpdates.length} passes in 'passes' collection.`);

  // C. Update Payments
  for (const py of plannedPaymentUpdates) {
    await PayCollection.updateOne(
      { _id: py._id },
      {
        $set: {
          inquiryId: py.newInquiryId,
          previousInquiryId: py.oldInquiryId
        }
      }
    );
  }
  console.log(`  ✓ Updated ${plannedPaymentUpdates.length} payments in 'payments' collection.`);

  // D. Update Counters in both 'counter' and 'counters' collections
  const countersToSet = [
    { name: 'inquiryNumber_prog-2026-12-06_WH', seq: whNum6 - 1 },
    { name: 'inquiryNumber_prog-2026-12-06_PL', seq: plNum6 - 1 },
    { name: 'inquiryNumber_prog-2026-12-13_WH', seq: whNum13 - 1 },
    { name: 'inquiryNumber_prog-2026-12-13_PL', seq: plNum13 - 1 }
  ];

  for (const c of countersToSet) {
    await CounterCol.updateOne(
      { name: c.name },
      { $set: { name: c.name, seq: c.seq } },
      { upsert: true }
    );
    await CountersCol.updateOne(
      { _id: c.name },
      { $set: { name: c.name, seq: c.seq } },
      { upsert: true }
    );
  }
  console.log(`  ✓ Updated sequence counters for Surat tiers in 'counter' & 'counters'.`);

  // E. Clean up obsolete temporary counters (_MOT, _HIR)
  const obsoleteCounters = [
    'inquiryNumber_prog-2026-12-06_MOT',
    'inquiryNumber_prog-2026-12-06_HIR',
    'inquiryNumber_prog-2026-12-13_MOT'
  ];
  await CounterCol.deleteMany({ name: { $in: obsoleteCounters } });
  await CountersCol.deleteMany({ _id: { $in: obsoleteCounters } });
  console.log(`  ✓ Cleaned up obsolete temporary counters (_MOT, _HIR).`);

  await conn.close();
  console.log(`\n🎉 MIGRATION COMPLETED SUCCESSFULLY WITH ZERO ERRORS!\n`);
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
