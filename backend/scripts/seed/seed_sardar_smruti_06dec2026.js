/**
 * Operational Seed Script:
 * Seed Upcoming Sardar Patel Smruti Bhavan Event (6 December 2026, Surat)
 *
 * PURPOSE:
 * Seeds the canonical event program for Ek Duje Ke Liye - Sardar Patel Smruti Bhavan
 * on Sunday, 6 December 2026 with a capacity of 535 couples and price of ₹1,500.
 * Sets sequenceNumber: 9 for inquiry ID generation prefix 'EK09'.
 *
 * COLLECTIONS MUTATED:
 * - MongoDB Atlas (ekdujekeliye):
 *   - 'program' (canonical collection)
 *   - 'programs' (legacy backward-compatibility mirror)
 *   - 'counter' (initializes inquiry counter if absent)
 *
 * ENVIRONMENT:
 * - Default: DRY-RUN (no mutations)
 * - Production execution: Requires both --apply and --allow-production flags
 *
 * ROLLBACK:
 * - Pre-mutation snapshot is saved automatically to backend/scripts/seed/backups/
 * - Can be reversed by restoring snapshot or deleting document with id: 'prog-2026-12-06'
 */

import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import { env, maskSecret } from '../../src/config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isApply = process.argv.includes('--apply');
const isAllowProduction = process.argv.includes('--allow-production');
const isProductionRun = isApply && isAllowProduction;

async function run() {
  console.log('='.repeat(70));
  console.log('OPERATIONAL SCRIPT: SEED SARDAR PATEL SMRUTI BHAVAN (6 DEC 2026)');
  console.log('='.repeat(70));
  console.log(`Execution Mode       : ${isProductionRun ? 'LIVE MUTATION (--apply --allow-production)' : 'DRY-RUN (READ-ONLY PREVIEW)'}`);
  
  const targetUri = isProductionRun ? (env.PROD_MONGO_URI || env.MONGO_URI) : (env.PROD_MONGO_URI || env.MONGO_URI);
  if (!targetUri) {
    throw new Error('[FATAL] Target MongoDB URI not resolved.');
  }

  // Masked URI display for audit log
  const maskedUri = targetUri.replace(/\/\/([^:]+):([^@]+)@/, (_, u) => `//${u}:****@`);
  console.log(`Target MongoDB URI   : ${maskedUri}`);

  const conn = await mongoose.createConnection(targetUri, {
    family: 4,
    serverSelectionTimeoutMS: 15000,
    socketTimeoutMS: 45000
  }).asPromise();

  const db = conn.useDb('ekdujekeliye');
  console.log(`Connected Database   : ${db.name}`);
  console.log('='.repeat(70));

  const EVENT_ID = 'prog-2026-12-06';
  const EVENT_SLUG = 'surat-6-december-2026';
  const EVENT_DATE = '2026-12-06';
  const SEQUENCE_NUMBER = 9; // Prefix EK09
  const CAPACITY = 535;
  const PRICE = 1500;

  const eventPayload = {
    id: EVENT_ID,
    sequenceNumber: SEQUENCE_NUMBER,
    name: 'Ek Duje Ke Liye - Sardar Patel Smruti Bhavan',
    shortName: 'Sardar Patel Smruti Bhavan',
    slug: EVENT_SLUG,
    city: 'Surat',
    venue: 'Sardar Patel Smruti Bhavan, Varachha, Surat',
    venueAddress: 'Sardar Patel Smruti Bhavan, Varachha, Surat',
    mapUrl: 'https://share.google/y1jtFAZXuKusYTiUD',
    description: 'A transformative, intimate relationship enrichment seminar for couples by Ek Duje Ke Liye at Sardar Patel Smruti Bhavan, Surat.',
    headline: 'Ek Duje Ke Liye - Surat Couple Seminar',
    subheadline: 'Sunday, 6 December 2026 • Sardar Patel Smruti Bhavan, Varachha',
    price: PRICE,
    currency: 'INR',
    date: EVENT_DATE,
    time: '8:30 PM',
    capacity: CAPACITY,
    status: 'upcoming',
    registrationMode: 'internal',
    earlyRegistrationMode: false,
    isRegistrationOpen: true,
    isPaymentEnabled: true,
    communicationsEnabled: true,
    personalizedInvitationEnabled: false,
    isDateFinal: true,
    isInquiryClosed: false,
    hasZones: false,
    visibleToPublic: true,
    visibleToAdmin: true,
    visibleToStaff: false,
    heartX: 157,
    heartY: 91,
    heartWidth: 260,
    heartHeight: 312,
    photoZoom: 1,
    photoOffsetY: 0,
    sortOrder: 1,
    featured: true
  };

  // 1. Inspect existing state in 'program'
  const programCol = db.collection('program');
  const existingProg = await programCol.findOne({
    $or: [{ id: EVENT_ID }, { slug: EVENT_SLUG }, { date: EVENT_DATE }]
  });

  console.log('\n[Pre-Check] Checking for existing event record:');
  if (existingProg) {
    console.log(`  Found existing record: ID: "${existingProg.id}" | Slug: "${existingProg.slug}" | Status: "${existingProg.status}"`);
  } else {
    console.log(`  No existing record found for ID: "${EVENT_ID}". Ready for clean insert.`);
  }

  // 2. Backup if existing document exists
  const backupDir = path.join(__dirname, 'backups');
  fs.mkdirSync(backupDir, { recursive: true });
  const backupTimestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupFile = path.join(backupDir, `backup_prog_2026_12_06_${backupTimestamp}.json`);

  if (existingProg) {
    fs.writeFileSync(backupFile, JSON.stringify(existingProg, null, 2), 'utf-8');
    console.log(`[Backup] Existing document snapshot saved to: ${backupFile}`);
  }

  // 3. Dry-Run output vs Live Mutation
  if (!isProductionRun) {
    console.log('\n[DRY-RUN] Target Document to Upsert:');
    console.log(JSON.stringify(eventPayload, null, 2));
    console.log('\n[DRY-RUN] Counter to check:');
    console.log(`  Key: inquiryNumber_${EVENT_ID} (Initial seq: 0)`);
    console.log('\n[DRY-RUN] No changes were made to the database.');
    console.log('To apply live production changes, re-run with:');
    console.log('  node backend/scripts/seed/seed_sardar_smruti_06dec2026.js --apply --allow-production\n');
    await conn.close();
    process.exit(0);
  }

  // LIVE EXECUTION
  console.log('\n[LIVE MUTATION] Applying upsert to canonical collection "program"...');
  const progRes = await programCol.updateOne(
    { id: EVENT_ID },
    {
      $set: {
        ...eventPayload,
        updatedAt: new Date()
      },
      $setOnInsert: {
        bookingsCount: 0,
        createdAt: new Date()
      }
    },
    { upsert: true }
  );
  console.log(`✓ Canonical 'program' updated: matched=${progRes.matchedCount}, upserted=${progRes.upsertedCount}, modified=${progRes.modifiedCount}`);

  // Sync to legacy 'programs' collection for full backward compatibility
  const programsCol = db.collection('programs');
  const programsRes = await programsCol.updateOne(
    { id: EVENT_ID },
    {
      $set: {
        ...eventPayload,
        updatedAt: new Date()
      },
      $setOnInsert: {
        bookingsCount: 0,
        createdAt: new Date()
      }
    },
    { upsert: true }
  );
  console.log(`✓ Mirror 'programs' updated: matched=${programsRes.matchedCount}, upserted=${programsRes.upsertedCount}, modified=${programsRes.modifiedCount}`);

  // Ensure atomic inquiry counter exists
  const counterCol = db.collection('counter');
  const counterKey = `inquiryNumber_${EVENT_ID}`;
  const existingCounter = await counterCol.findOne({ _id: counterKey });
  if (!existingCounter) {
    await counterCol.updateOne(
      { _id: counterKey },
      { $setOnInsert: { seq: 0 } },
      { upsert: true }
    );
    console.log(`✓ Initialized atomic counter: '${counterKey}' with seq: 0`);
  } else {
    console.log(`✓ Counter '${counterKey}' already present with seq: ${existingCounter.seq}`);
  }

  // Post-Seeding Verification Query
  console.log('\n================ POST-SEEDING VERIFICATION ================');
  const verifiedProg = await programCol.findOne({ id: EVENT_ID });
  if (verifiedProg) {
    console.log('✓ Successfully verified newly seeded event in database:');
    console.log(`  - ID: "${verifiedProg.id}"`);
    console.log(`  - Name: "${verifiedProg.name}"`);
    console.log(`  - Date: "${verifiedProg.date}" (${verifiedProg.time})`);
    console.log(`  - Slug: "${verifiedProg.slug}"`);
    console.log(`  - Venue: "${verifiedProg.venue}"`);
    console.log(`  - Capacity: ${verifiedProg.capacity}`);
    console.log(`  - Price: ₹${verifiedProg.price}`);
    console.log(`  - Sequence Number: ${verifiedProg.sequenceNumber} (Generates EK09-XX)`);
    console.log(`  - Status: "${verifiedProg.status}"`);
    console.log(`  - Visible To Public: ${verifiedProg.visibleToPublic}`);
    console.log(`  - Registration Open: ${verifiedProg.isRegistrationOpen}`);
    console.log(`  - Payment Enabled: ${verifiedProg.isPaymentEnabled}`);
  } else {
    console.error('✗ Failed verification: Document not found after upsert.');
  }

  const totalPrograms = await programCol.countDocuments({});
  console.log(`\nTotal events in database: ${totalPrograms}`);
  console.log('='.repeat(70));

  await conn.close();
}

run().catch(err => {
  console.error('\n[FATAL ERROR]', err);
  process.exit(1);
});
