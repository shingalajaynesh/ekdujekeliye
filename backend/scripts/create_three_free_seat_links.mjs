import fs from 'fs';
import mongoose from 'mongoose';

const LINKS_TO_CREATE = [
  {
    name: 'VIP Influencer Pass (₹2,999)',
    code: 'influencer',
    category: 'INFLUENCER',
    linkType: 'INFLUENCER',
    programId: 'prog-25oct-mega-seminar-2026',
    programName: 'Ek Duje Ke Liye World Record Couple Seminar',
    targetZoneId: 'zone-pure-love',
    targetZoneName: 'Pure Love (પ્યોર લવ પાસ)',
    targetPrice: 2999,
    gate: 'Gate B (VIP)',
    maxSeats: 50,
    usedSeats: 0,
    status: 'ACTIVE',
    notes: 'Official Influencer Complimentary 100% Free Pass',
    createdBy: 'superadmin'
  },
  {
    name: 'Special Guest Pass (₹2,999)',
    code: 'guest2999',
    category: 'GUEST',
    linkType: 'GUEST_2999',
    programId: 'prog-25oct-mega-seminar-2026',
    programName: 'Ek Duje Ke Liye World Record Couple Seminar',
    targetZoneId: 'zone-pure-love',
    targetZoneName: 'Pure Love (પ્યોર લવ પાસ)',
    targetPrice: 2999,
    gate: 'Gate B (VIP)',
    maxSeats: 50,
    usedSeats: 0,
    status: 'ACTIVE',
    notes: 'Special Guest Complimentary ₹2,999 Pass',
    createdBy: 'superadmin'
  },
  {
    name: 'Special Guest Pass (Free Tier ₹999)',
    code: 'freeguest',
    category: 'GUEST',
    linkType: 'GUEST_CUSTOM_TIER',
    programId: 'prog-25oct-mega-seminar-2026',
    programName: 'Ek Duje Ke Liye World Record Couple Seminar',
    targetZoneId: 'zone-heartbeat',
    targetZoneName: 'Heartbeat (હાર્ટબીટ પાસ)',
    targetPrice: 999,
    gate: 'Gate A',
    maxSeats: 50,
    usedSeats: 0,
    status: 'ACTIVE',
    notes: 'Special Guest Complimentary Heartbeat Pass (Any Tier Free Link)',
    createdBy: 'superadmin'
  }
];

async function seedDatabase(envFile, label) {
  if (!fs.existsSync(envFile)) {
    console.log(`[${label}] File ${envFile} not found.`);
    return;
  }
  const content = fs.readFileSync(envFile, 'utf-8');
  const env = {};
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      let val = trimmed.slice(idx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      env[trimmed.slice(0, idx).trim()] = val;
    }
  }

  const uri = env.MONGO_URI;
  if (!uri) return;

  console.log(`\n================== Syncing to [${label}] ==================`);
  const conn = await mongoose.createConnection(uri).asPromise();
  console.log(`Connected to primary: ${conn.name}`);

  const octDbName = env.OCT25_DB_NAME || (conn.name.includes('test') ? 'ekdujekeliye_test_oct25' : 'ekdujekeliye_oct25');
  const octDb = conn.useDb(octDbName);
  console.log(`Connected to oct25: ${octDbName}`);

  for (const item of LINKS_TO_CREATE) {
    const now = new Date();
    const updateDoc = {
      ...item,
      updatedAt: now
    };

    // 1. Primary DB
    await conn.collection('free_seat_links').findOneAndUpdate(
      { code: item.code },
      {
        $set: updateDoc,
        $setOnInsert: { createdAt: now }
      },
      { upsert: true, returnDocument: 'after' }
    );

    // 2. Oct25 DB
    await octDb.collection('free_seat_links').findOneAndUpdate(
      { code: item.code },
      {
        $set: updateDoc,
        $setOnInsert: { createdAt: now }
      },
      { upsert: true, returnDocument: 'after' }
    );

    console.log(` ✓ [${item.linkType}] "${item.name}" -> Code: "${item.code}" (Tier: ${item.targetZoneName}, Price: ₹${item.targetPrice}, Seats: ${item.maxSeats})`);
  }

  await conn.close();
}

async function main() {
  await seedDatabase('backend/.env.production', 'PRODUCTION DATABASE');
  await seedDatabase('backend/.env', 'LOCAL / TEST DATABASE');
  console.log('\n[Done] All 3 free seat links successfully created in Production & Local databases!');
  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
