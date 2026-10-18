/**
 * Purpose: Ensure Jaydeep Vekariya exists as an active Team 100 Ambassador with Cash Quota
 * Collections: ekdujekeliye.team100_members, ekdujekeliye_oct25.team100_members
 * Environment: Production & Isolated Oct 25 DBs
 * Idempotent: Yes (Upsert based on referralCode)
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

const CANONICAL_5_TIERS = [
  { tierId: 'zone-heartbeat', tierName: 'Heartbeat', tierPrice: 999, prefix: '9', defaultActive: true },
  { tierId: 'zone-warm-hug', tierName: 'Warm Hug', tierPrice: 1499, prefix: '14', defaultActive: false },
  { tierId: 'zone-pure-love', tierName: 'Pure Love', tierPrice: 2999, prefix: '29', defaultActive: false },
  { tierId: 'zone-beloved', tierName: 'Beloved', tierPrice: 3499, prefix: '34', defaultActive: false },
  { tierId: 'zone-forever-love', tierName: 'Forever Love', tierPrice: 4999, prefix: '49', defaultActive: false }
];

async function run() {
  const uri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
  if (!uri) throw new Error('MONGO_URI is missing');

  const client = new MongoClient(uri);
  await client.connect();
  console.log('Connected to MongoDB.');

  const dbs = ['ekdujekeliye', 'ekdujekeliye_oct25'];

  const promoCodes = CANONICAL_5_TIERS.map(tier => ({
    tierId: tier.tierId,
    tierName: tier.tierName,
    tierPrice: tier.tierPrice,
    code: `JAYDEEP${tier.prefix}`,
    isActive: tier.defaultActive
  }));

  for (const dbName of dbs) {
    console.log(`\n--- Processing ${dbName}.team100_members ---`);
    const db = client.db(dbName);
    const teamCol = db.collection('team100_members');

    const updateDoc = {
      $set: {
        name: 'Jaydeep Vekariya',
        phone: '9724502954',
        referralCode: 'JAYDEEP',
        programId: 'prog-25oct-mega-seminar-2026',
        programName: 'Ek Duje Ke Liye World Record Couple Seminar',
        programDate: '25-10-2026',
        targetCount: 50,
        allocatedSeats: 50,
        promoCodes,
        status: 'ACTIVE',
        notes: 'Team 100 Ambassador - Surat Chapter',
        createdBy: 'Krishna Super Admin',
        updatedAt: new Date()
      },
      $setOnInsert: {
        registeredCount: 0,
        inquiriesCount: 0,
        totalRevenue: 0,
        createdAt: new Date()
      }
    };

    const res = await teamCol.updateOne({ referralCode: 'JAYDEEP' }, updateDoc, { upsert: true });
    console.log(`✅ Ensured Jaydeep Vekariya in ${dbName}.team100_members (matched: ${res.matchedCount}, upserted: ${res.upsertedId || 'no'})`);

    // Also upsert promo codes into promo_codes collection
    const promoCol = db.collection('promo_codes');
    for (const p of promoCodes) {
      await promoCol.updateOne(
        { code: p.code },
        {
          $set: {
            code: p.code,
            description: `Team 100 Ambassador (Jaydeep Vekariya) - ${p.tierName}`,
            discountType: 'percentage',
            discountValue: 0,
            applicableEvents: ['prog-25oct-mega-seminar-2026'],
            isActive: p.isActive,
            updatedAt: new Date()
          },
          $setOnInsert: {
            createdAt: new Date(),
            usedCount: 0
          }
        },
        { upsert: true }
      );
    }
    console.log(`✅ Ensured Jaydeep promo codes in ${dbName}.promo_codes`);
  }

  await client.close();
  console.log('\n🎉 Successfully restored Jaydeep Vekariya as Team 100 Ambassador with Cash Quota!');
}

run().catch(console.error);
