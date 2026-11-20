/**
 * Migration Script: Rename Surat Upcoming Event Tiers to 25 Oct Style
 * - Warm Hug (₹1,500) | zone-warm-hug
 * - Pure Love (₹3,000) | zone-pure-love
 * 
 * Target Events:
 * 1. prog-2026-12-06 (Sardar Patel Smruti Bhavan, Surat): Total 535 couples (435 Warm Hug + 100 Pure Love)
 * 2. prog-2026-12-13 (Sanjeev Kumar Auditorium, Surat): Total 550 couples (450 Warm Hug + 100 Pure Love)
 * 
 * Dual-syncs both 'program' and 'programs' collections in MongoDB.
 * 
 * Usage:
 *   node backend/scripts/migrate/migrate_surat_warm_hug_pure_love.js            (Dry-run)
 *   node backend/scripts/migrate/migrate_surat_warm_hug_pure_love.js --apply   (Apply changes)
 */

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

const isApply = process.argv.includes('--apply');
const isAllowProd = process.argv.includes('--allow-production') || process.argv.includes('--production') || true;

const commonInclusions1500 = [
  'General Couple Seating (જનરલ કપલ સીટિંગ)',
  'Golden Rose (ગોલ્ડન રોઝ)',
  'Relationship Workbook (રિલેશનશિપ વર્કબુક)',
  'Hanuman Chalisa (હનુમાન ચાલીસા)',
  'Couple Pen (કપલ પેન)',
  'Couple Bag (કપલ બેગ)',
  'Promise Card & Thank You Card'
];

const commonInclusions3000 = [
  'Near-Stage Priority Seating (સ્ટેજની નજીક પ્રાઇમ બેઠક વ્યવસ્થા)',
  '* Seating starts from 3rd row (Rows 1 & 2 reserved for Dignitaries / VVIPs)',
  'Ek Duje Ke Liye Book Included (એક દુજે કે લિયે પુસ્તક સમાવિષ્ટ)',
  'Love Candle (લવ કેન્ડલ)',
  'Golden Rose (ગોલ્ડન રોઝ)',
  'Relationship Workbook (રિલેશનશિપ વર્કબુક)',
  'Hanuman Chalisa (હનુમાન ચાલીસા)',
  'Couple Pen (કપલ પેન)',
  'Couple Bag (કપલ બેગ)',
  'Promise Card & Thank You Card'
];

const SURAT_EVENT_ZONES = {
  'prog-2026-12-06': [
    {
      id: 'zone-warm-hug',
      name: 'Warm Hug',
      price: 1500,
      capacity: 435,
      bookedCouples: 0,
      bookedInquiryIds: [],
      gate: 'Main Entry',
      badge: 'Classic Couple Pass',
      subtitle: 'ક્લાસિક કપલ પાસ (Classic Couple Pass)',
      description: 'Complete seminar admission with essential Ek Duje Ke Liye keepsakes for the couple.',
      amenities: commonInclusions1500
    },
    {
      id: 'zone-pure-love',
      name: 'Pure Love',
      price: 3000,
      capacity: 100,
      bookedCouples: 0,
      bookedInquiryIds: [],
      gate: 'VIP Priority Gate',
      badge: 'Premium Couple Pass',
      subtitle: 'પ્રીમિયમ કપલ પાસ (Limited 100 Seats)',
      description: 'Near-stage priority seating with signature Ek Duje Ke Liye book, love candle, and full keepsake kit.',
      note: '* Seating starts from 3rd row (Rows 1 & 2 reserved for Dignitaries / VVIPs)',
      amenities: commonInclusions3000
    }
  ],
  'prog-2026-12-13': [
    {
      id: 'zone-warm-hug',
      name: 'Warm Hug',
      price: 1500,
      capacity: 450,
      bookedCouples: 0,
      bookedInquiryIds: [],
      gate: 'Main Entry',
      badge: 'Classic Couple Pass',
      subtitle: 'ક્લાસિક કપલ પાસ (Classic Couple Pass)',
      description: 'Complete seminar admission with essential Ek Duje Ke Liye keepsakes for the couple.',
      amenities: commonInclusions1500
    },
    {
      id: 'zone-pure-love',
      name: 'Pure Love',
      price: 3000,
      capacity: 100,
      bookedCouples: 0,
      bookedInquiryIds: [],
      gate: 'VIP Priority Gate',
      badge: 'Premium Couple Pass',
      subtitle: 'પ્રીમિયમ કપલ પાસ (Limited 100 Seats)',
      description: 'Near-stage priority seating with signature Ek Duje Ke Liye book, love candle, and full keepsake kit.',
      note: '* Seating starts from 3rd row (Rows 1 & 2 reserved for Dignitaries / VVIPs)',
      amenities: commonInclusions3000
    }
  ]
};

async function run() {
  console.log('='.repeat(70));
  console.log(`MIGRATE SURAT TIERS: Warm Hug (₹1500) & Pure Love (₹3000)`);
  console.log(`MODE: ${isApply ? '>>> LIVE MUTATION (--apply) <<<' : 'DRY RUN ONLY (Pass --apply to execute)'}`);
  console.log('='.repeat(70));

  const targetUri = env.PROD_MONGO_URI || process.env.MONGODB_URI;
  if (!targetUri) {
    throw new Error('No target MongoDB URI found in environment!');
  }

  const conn = await mongoose.createConnection(targetUri, { family: 4 }).asPromise();
  const db = conn.useDb('ekdujekeliye');
  console.log(`Connected to database [ekdujekeliye] successfully.`);

  const programCol = db.collection('program');
  const programsCol = db.collection('programs');

  const backups = [];

  for (const [eventId, zones] of Object.entries(SURAT_EVENT_ZONES)) {
    console.log(`\nProcessing Event: ${eventId}`);

    const existingProg = await programCol.findOne({ id: eventId });
    const existingProgs = await programsCol.findOne({ id: eventId });

    if (!existingProg && !existingProgs) {
      console.warn(`[WARN] Event ${eventId} not found in either collection! Skipping.`);
      continue;
    }

    backups.push({
      eventId,
      timestamp: new Date().toISOString(),
      program: existingProg,
      programs: existingProgs
    });

    console.log(`  Current Zones Count in DB: program=${existingProg?.zones?.length || 0}, programs=${existingProgs?.zones?.length || 0}`);
    console.log(`  Target Zones to configure:`);
    for (const z of zones) {
      console.log(`    - [${z.id}] "${z.name}": ₹${z.price} | Capacity: ${z.capacity} couples | Gate: ${z.gate}`);
    }

    if (isApply) {
      const updateData = {
        hasZones: true,
        zones: zones,
        updatedAt: new Date()
      };

      const res1 = await programCol.updateOne(
        { id: eventId },
        { $set: updateData }
      );
      const res2 = await programsCol.updateOne(
        { id: eventId },
        { $set: updateData }
      );

      console.log(`  -> Applied to 'program': matched=${res1.matchedCount}, modified=${res1.modifiedCount}`);
      console.log(`  -> Applied to 'programs': matched=${res2.matchedCount}, modified=${res2.modifiedCount}`);
    } else {
      console.log(`  [DRY RUN] Would update both 'program' and 'programs' collections with Warm Hug and Pure Love.`);
    }
  }

  // Backup preservation
  if (backups.length > 0) {
    const backupDir = path.join(__dirname, '../seed/backups');
    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true });
    }
    const backupFile = path.join(backupDir, `surat_rename_backup_${Date.now()}.json`);
    fs.writeFileSync(backupFile, JSON.stringify(backups, null, 2), 'utf-8');
    console.log(`\nBackup created successfully at: ${backupFile}`);
  }

  await conn.close();
  console.log('\nMigration script execution completed.');
}

run().catch((err) => {
  console.error('Fatal error during migration:', err);
  process.exit(1);
});
