/**
 * Purpose: Ensure canonical TrackingLink entries exist for YARITU (and alias GJ05) and HARDIK
 * Collections: ekdujekeliye.tracking_links, ekdujekeliye_oct25.tracking_links
 * Environment: Production & Isolated Oct 25 DBs
 * Idempotent: Yes (Upsert based on code)
 */

import { MongoClient } from 'mongodb';
import fs from 'fs';
import path from 'path';

const candidatePaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), 'backend', '.env')
];
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf-8');
    envContent.split('\n').forEach(line => {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
        const idx = trimmed.indexOf('=');
        const key = trimmed.substring(0, idx).trim();
        const val = trimmed.substring(idx + 1).trim();
        if (!process.env[key]) process.env[key] = val;
      }
    });
    break;
  }
}

const TRACKING_ENTRIES = [
  {
    name: 'GJ05 YARITU',
    code: 'YARITU',
    phone: '9913296403',
    programId: 'prog-25oct-mega-seminar-2026',
    programName: 'Ek Duje Ke Liye World Record Couple Seminar',
    targetZoneId: 'zone-heartbeat',
    targetZoneName: 'Heartbeat (હાર્ટબીટ પાસ)',
    targetPrice: 999,
    paymentMode: 'ONLINE_ONLY',
    status: 'ACTIVE',
    notes: 'Surat Chapter - GJ05 YARITU',
    quota: 200
  },
  {
    name: 'GJ05 YARITU',
    code: 'GJ05',
    phone: '9913296403',
    programId: 'prog-25oct-mega-seminar-2026',
    programName: 'Ek Duje Ke Liye World Record Couple Seminar',
    targetZoneId: 'zone-heartbeat',
    targetZoneName: 'Heartbeat (હાર્ટબીટ પાસ)',
    targetPrice: 999,
    paymentMode: 'ONLINE_ONLY',
    status: 'ACTIVE',
    notes: 'Surat Chapter - GJ05 YARITU',
    quota: 200
  },
  {
    name: 'Hardik Goti',
    code: 'HARDIK',
    phone: '9909509511',
    programId: 'prog-25oct-mega-seminar-2026',
    programName: 'Ek Duje Ke Liye World Record Couple Seminar',
    targetZoneId: 'zone-heartbeat',
    targetZoneName: 'Heartbeat (હાર્ટબીટ પાસ)',
    targetPrice: 999,
    paymentMode: 'ONLINE_ONLY',
    status: 'ACTIVE',
    notes: 'Team 100 Ambassador',
    quota: 20
  },
  {
    name: 'Jaydeep Vekariya',
    code: 'JAYDEEP',
    phone: '9724502954',
    programId: 'prog-25oct-mega-seminar-2026',
    programName: 'Ek Duje Ke Liye World Record Couple Seminar',
    targetZoneId: 'zone-heartbeat',
    targetZoneName: 'Heartbeat (હાર્ટબીટ પાસ)',
    targetPrice: 999,
    paymentMode: 'ONLINE_ONLY',
    status: 'ACTIVE',
    notes: 'Surat Chapter'
  }
];

async function run() {
  const uri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
  if (!uri) {
    throw new Error('MONGO_URI is missing');
  }

  const client = new MongoClient(uri);
  await client.connect();
  console.log('Connected to MongoDB.');

  const dbs = ['ekdujekeliye', 'ekdujekeliye_oct25'];

  for (const dbName of dbs) {
    console.log(`\n--- Ensuring tracking links in ${dbName}.tracking_links ---`);
    const db = client.db(dbName);
    const trackingCol = db.collection('tracking_links');

    for (const entry of TRACKING_ENTRIES) {
      const existing = await trackingCol.findOne({ code: entry.code });
      const updateDoc = {
        $set: {
          name: entry.name,
          code: entry.code,
          phone: entry.phone,
          programId: entry.programId,
          programName: entry.programName,
          targetZoneId: entry.targetZoneId,
          targetZoneName: entry.targetZoneName,
          targetPrice: entry.targetPrice,
          paymentMode: entry.paymentMode,
          status: entry.status,
          notes: entry.notes,
          quota: entry.quota || existing?.quota,
          updatedAt: new Date()
        },
        $setOnInsert: {
          clickCount: 0,
          createdAt: new Date()
        }
      };

      await trackingCol.updateOne({ code: entry.code }, updateDoc, { upsert: true });
      console.log(`✅ Ensured ${entry.code} (${entry.name}) in ${dbName}`);
    }
  }

  await client.close();
  console.log('\n🎉 Successfully updated tracking links across all databases!');
}

run().catch(console.error);
