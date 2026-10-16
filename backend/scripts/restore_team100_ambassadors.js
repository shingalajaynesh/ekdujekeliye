import { MongoClient } from 'mongodb';
import fs from 'fs';

if (!process.env.MONGO_URI && fs.existsSync('.env')) {
  const envContent = fs.readFileSync('.env', 'utf-8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      const key = trimmed.slice(0, idx).trim();
      const val = trimmed.slice(idx + 1).trim();
      process.env[key] = val;
    }
  }
}

const CANONICAL_5_TIERS = [
  { tierId: 'zone-heartbeat', tierName: 'Heartbeat', tierPrice: 999, prefix: '9', defaultActive: true },
  { tierId: 'zone-warm-hug', tierName: 'Warm Hug', tierPrice: 1499, prefix: '14', defaultActive: false },
  { tierId: 'zone-pure-love', tierName: 'Pure Love', tierPrice: 2999, prefix: '29', defaultActive: false },
  { tierId: 'zone-beloved', tierName: 'Beloved', tierPrice: 3499, prefix: '34', defaultActive: false },
  { tierId: 'zone-forever-love', tierName: 'Forever Love', tierPrice: 4999, prefix: '49', defaultActive: false }
];

const AMBASSADORS = [
  {
    name: 'Hardik Goti',
    phone: '9909509511',
    referralCode: 'HARDIK',
    cleanFirst: 'HARDIK'
  },
  {
    name: 'Jaydeepbhai Vekariya',
    phone: '9724502954',
    referralCode: 'JAYDEEP',
    cleanFirst: 'JAYDEEP'
  }
];

async function run() {
  const uri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
  const client = new MongoClient(uri);
  await client.connect();

  const targetDatabases = ['ekdujekeliye_test', 'ekdujekeliye'];

  for (const dbName of targetDatabases) {
    const db = client.db(dbName);
    const teamCol = db.collection('team100_members');
    const promoCol = db.collection('promo_codes');

    console.log(`\n=== Processing database: ${dbName} ===`);

    for (const amb of AMBASSADORS) {
      // 1. Generate 5 tier promo codes
      const promoCodes = CANONICAL_5_TIERS.map(tier => ({
        tierId: tier.tierId,
        tierName: tier.tierName,
        tierPrice: tier.tierPrice,
        code: `${amb.cleanFirst}${tier.prefix}`,
        isActive: tier.defaultActive
      }));

      // 2. Check if already exists in team100_members
      const existing = await teamCol.findOne({
        $or: [
          { referralCode: amb.referralCode },
          { phone: amb.phone },
          { name: amb.name }
        ]
      });

      const memberDoc = {
        name: amb.name,
        phone: amb.phone,
        referralCode: amb.referralCode,
        programId: 'prog-25oct-mega-seminar-2026',
        programName: 'Ek Duje Ke Liye - World Record Couple Seminar',
        programDate: '25-10-2026',
        targetCount: 50,
        allocatedSeats: 50,
        promoCodes,
        status: 'ACTIVE',
        registeredCount: 0,
        inquiriesCount: 0,
        totalRevenue: 0,
        notes: 'Campaign Ambassador for 25 Oct Mega Seminar',
        createdBy: 'Krishna Super Admin',
        updatedAt: new Date()
      };

      if (existing) {
        await teamCol.updateOne({ _id: existing._id }, { $set: memberDoc });
        console.log(`Updated existing ambassador in ${dbName}: ${amb.name} (${amb.referralCode})`);
      } else {
        memberDoc.createdAt = new Date();
        const res = await teamCol.insertOne(memberDoc);
        console.log(`Inserted new ambassador into ${dbName}: ${amb.name} (${amb.referralCode}), ID: ${res.insertedId}`);
      }

      // 3. Sync promo codes into promo_codes collection
      for (const p of promoCodes) {
        const promoPayload = {
          code: p.code,
          description: `Team 100 Ambassador (${amb.name}) - ${p.tierName}`,
          discountType: 'FLAT',
          discountValue: 0,
          minOrderAmount: 0,
          applicableEvents: ['prog-25oct-mega-seminar-2026', 'couple-seminar-25-october-2026', '25-10-2026'],
          applicableZones: [p.tierId],
          isActive: p.isActive,
          validFrom: new Date(),
          updatedAt: new Date()
        };

        await promoCol.updateOne(
          { code: p.code },
          { $set: promoPayload, $setOnInsert: { createdAt: new Date() } },
          { upsert: true }
        );
      }
    }

    // Also sync promo codes to dedicated oct25 db promo_codes collection
    const oct25DbName = dbName === 'ekdujekeliye_test' ? 'ekdujekeliye_test_oct25' : 'ekdujekeliye_oct25';
    const oct25Db = client.db(oct25DbName);
    const oct25PromoCol = oct25Db.collection('promo_codes');

    for (const amb of AMBASSADORS) {
      for (const tier of CANONICAL_5_TIERS) {
        const code = `${amb.cleanFirst}${tier.prefix}`;
        const promoPayload = {
          code,
          description: `Team 100 Ambassador (${amb.name}) - ${tier.tierName}`,
          discountType: 'FLAT',
          discountValue: 0,
          minOrderAmount: 0,
          applicableEvents: ['prog-25oct-mega-seminar-2026', 'couple-seminar-25-october-2026', '25-10-2026'],
          applicableZones: [tier.tierId],
          isActive: tier.defaultActive,
          validFrom: new Date(),
          updatedAt: new Date()
        };

        await oct25PromoCol.updateOne(
          { code },
          { $set: promoPayload, $setOnInsert: { createdAt: new Date() } },
          { upsert: true }
        );
      }
    }
    console.log(`Synced promo codes to dedicated ${oct25DbName}.promo_codes`);
  }

  await client.close();
  console.log('\n✅ Successfully restored Hardik Goti and Jaydeepbhai Vekariya as Team 100 Ambassadors!');
}

run().catch(console.error);
