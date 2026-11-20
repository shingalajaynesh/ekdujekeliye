/**
 * Operational Migration & Seeding Script:
 * Configure Hira Premi (₹3,000) & Moti Snehi (₹1,500) Categories for Surat Events
 *
 * EVENTS AFFECTED:
 * 1. prog-2026-12-06 (6 Dec 2026, Sardar Patel Smruti Bhavan, Surat)
 *    Total: 535 couples | Moti Snehi: 435 | Hira Premi: 100
 * 2. prog-2026-12-13 (13 Dec 2026, Sanjeev Kumar Auditorium, Surat)
 *    Total: 550 couples | Moti Snehi: 450 | Hira Premi: 100
 *
 * COLLECTIONS:
 * - 'program' (canonical)
 * - 'programs' (legacy mirror)
 *
 * ENVIRONMENT:
 * - Default: DRY-RUN (read-only preview)
 * - Execution: Requires --apply and --allow-production
 *
 * ROLLBACK:
 * - Automated backup snapshots saved to backend/scripts/seed/backups/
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
const isAllowProduction = process.argv.includes('--allow-production');
const isProductionRun = isApply && isAllowProduction;

function getEventZones(totalCapacity) {
  const hiraPremiCapacity = 100;
  const motiSnehiCapacity = totalCapacity - hiraPremiCapacity;

  return [
    {
      id: 'zone-moti-snehi',
      name: 'Moti Snehi',
      price: 1500,
      capacity: motiSnehiCapacity,
      bookedCouples: 0,
      gate: 'Main Entry',
      badge: 'મોતી સ્નેહી પાસ',
      subtitle: 'Classic Couple Seminar Experience',
      description: 'Full seminar admission with official couple keepsakes and relationship kit.',
      amenities: [
        'General Couple Seating (જનરલ કપલ સીટિંગ)',
        'Golden Rose (ગોલ્ડન રોઝ)',
        'Relationship Workbook (રિલેશનશિપ વર્કબુક)',
        'Hanuman Chalisa (હનુમાન ચાલીસા)',
        'Couple Pen (કપલ પેન)',
        'Couple Bag (કપલ બેગ)',
        'Promise Card & Thank You Card'
      ]
    },
    {
      id: 'zone-hira-premi',
      name: 'Hira Premi',
      price: 3000,
      capacity: hiraPremiCapacity,
      bookedCouples: 0,
      gate: 'VIP Priority Gate',
      badge: 'હીરા પ્રેમી પાસ (સ્પેશિયલ VIP)',
      subtitle: 'Near-Stage Seating + Ek Duje Ke Liye Book',
      description: 'Priority near-stage seating with the official Ek Duje Ke Liye book and complete signature relationship kit.',
      amenities: [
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
      ]
    }
  ];
}

async function run() {
  console.log('='.repeat(70));
  console.log('OPERATIONAL SCRIPT: CONFIGURE HIRA PREMI & MOTI SNEHI FOR SURAT EVENTS');
  console.log('='.repeat(70));
  console.log(`Execution Mode       : ${isProductionRun ? 'LIVE MUTATION (--apply --allow-production)' : 'DRY-RUN (READ-ONLY PREVIEW)'}`);

  const targetUri = isProductionRun ? (env.PROD_MONGO_URI || env.MONGO_URI) : (env.PROD_MONGO_URI || env.MONGO_URI);
  if (!targetUri) {
    throw new Error('[FATAL] Target MongoDB URI not resolved.');
  }

  const conn = await mongoose.createConnection(targetUri, { family: 4 }).asPromise();
  const db = conn.useDb('ekdujekeliye');
  console.log(`Connected Database   : ${db.name}`);
  console.log('='.repeat(70));

  const targetEvents = [
    { id: 'prog-2026-12-06', name: 'Sardar Patel Smruti Bhavan', totalCapacity: 535 },
    { id: 'prog-2026-12-13', name: 'Sanjeev Kumar Auditorium', totalCapacity: 550 }
  ];

  const backupDir = path.join(__dirname, 'backups');
  fs.mkdirSync(backupDir, { recursive: true });
  const backupTimestamp = new Date().toISOString().replace(/[:.]/g, '-');

  for (const target of targetEvents) {
    console.log(`\nChecking Event: ${target.id} (${target.name})...`);
    const programCol = db.collection('program');
    const existing = await programCol.findOne({ id: target.id });

    if (!existing) {
      console.error(`[ERROR] Event ${target.id} not found in database!`);
      continue;
    }

    // Save backup snapshot
    const backupFile = path.join(backupDir, `backup_${target.id}_${backupTimestamp}.json`);
    fs.writeFileSync(backupFile, JSON.stringify(existing, null, 2), 'utf-8');
    console.log(`[Backup] Saved snapshot to: ${backupFile}`);

    const zones = getEventZones(target.totalCapacity);

    console.log(`[Plan] Event ${target.id} configured zones:`);
    zones.forEach(z => {
      console.log(`  - Tier: ${z.name} (${z.id}) | Price: ₹${z.price} | Capacity: ${z.capacity} couples | Gate: ${z.gate}`);
    });

    if (!isProductionRun) {
      console.log(`[DRY-RUN] Would update 'program' and 'programs' with hasZones: true and 2 categories.`);
      continue;
    }

    // Apply Live Update
    const updatePayload = {
      $set: {
        hasZones: true,
        zones,
        updatedAt: new Date()
      }
    };

    const resProg = await programCol.updateOne({ id: target.id }, updatePayload);
    const resProgs = await db.collection('programs').updateOne({ id: target.id }, updatePayload);

    console.log(`✓ 'program' updated: matched=${resProg.matchedCount}, modified=${resProg.modifiedCount}`);
    console.log(`✓ 'programs' mirror updated: matched=${resProgs.matchedCount}, modified=${resProgs.modifiedCount}`);
  }

  if (!isProductionRun) {
    console.log('\n[DRY-RUN] No changes were made to the database.');
    console.log('To apply live production changes, re-run with:');
    console.log('  node backend/scripts/seed/configure_surat_hira_moti_zones.js --apply --allow-production\n');
  } else {
    console.log('\n================ POST-UPDATE VERIFICATION ================');
    for (const target of targetEvents) {
      const verified = await db.collection('program').findOne({ id: target.id });
      console.log(`\nVerified Event [${verified.id}]:`);
      console.log(`  hasZones: ${verified.hasZones}`);
      console.log(`  Zones count: ${verified.zones?.length}`);
      verified.zones?.forEach(z => {
        console.log(`    * ${z.name} (₹${z.price}): ${z.capacity} couples`);
      });
    }
  }

  console.log('='.repeat(70));
  await conn.close();
}

run().catch(err => {
  console.error('\n[FATAL ERROR]', err);
  process.exit(1);
});
