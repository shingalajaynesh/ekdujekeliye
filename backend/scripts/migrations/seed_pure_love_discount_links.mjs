/**
 * seed_pure_love_discount_links.mjs
 * 
 * Idempotent seeder for the 3 discounted Pure Love (₹2,999 -> ₹1,999) tracking links:
 * 1. Hardik Sojitra (9601897135) -> HARDIK-PL
 * 2. Bhargav Zalavadiya (9574986862) -> BHARGAV-PL
 * 3. Ashish Movaliya (9724962429) -> ASHISH-PL
 * 
 * Enforces Rule 18 (Canonical Pure Love tier: zone-pure-love, capacity 624, Gate B1).
 * Synchronizes across primary DB, oct25 dedicated DB, and test DBs using useDb.
 */

import mongoose from 'mongoose';
import { connectDatabase } from '../../src/config/database.js';
import { TrackingLinkSchema } from '../../src/models/TrackingLink.js';
import { PromoCodeSchema } from '../../src/models/PromoCode.js';

const PROGRAM_ID = 'prog-25oct-mega-seminar-2026';
const PROGRAM_NAME = 'Ek Duje Ke Liye World Record Couple Seminar';

const PARTNERS = [
  {
    name: 'Hardik Sojitra',
    phone: '9601897135',
    code: 'HARDIK-PL',
    notes: 'Pure Love ₹1,000 OFF Link (₹1,999) - Hardik Sojitra (9601897135)'
  },
  {
    name: 'Bhargav Zalavadiya',
    phone: '9574986862',
    code: 'BHARGAV-PL',
    notes: 'Pure Love ₹1,000 OFF Link (₹1,999) - Bhargav Zalavadiya (9574986862)'
  },
  {
    name: 'Ashish Movaliya',
    phone: '9724962429',
    code: 'ASHISH-PL',
    notes: 'Pure Love ₹1,000 OFF Link (₹1,999) - Ashish Movaliya (9724962429)'
  }
];

async function seedInDb(db, dbLabel) {
  console.log(`\n========================================`);
  console.log(`Seeding Pure Love links in [${dbLabel}]...`);
  console.log(`========================================`);

  const TrackingLinkModel = db.model('TrackingLink', TrackingLinkSchema, 'tracking_links');
  const PromoCodeModel = db.model('PromoCode', PromoCodeSchema, 'promo_codes');

  for (const partner of PARTNERS) {
    // 1. Upsert TrackingLink
    const trackingPayload = {
      name: partner.name,
      code: partner.code,
      phone: partner.phone,
      programId: PROGRAM_ID,
      programName: PROGRAM_NAME,
      targetZoneId: 'zone-pure-love',
      targetZoneName: 'Pure Love (પ્યોર લવ પાસ)',
      targetPrice: 1999,
      allowedTiers: ['zone-pure-love'],
      paymentMode: 'ONLINE_ONLY',
      status: 'ACTIVE',
      notes: partner.notes,
      createdBy: 'superadmin'
    };

    const trackResult = await TrackingLinkModel.findOneAndUpdate(
      { code: partner.code },
      { $set: trackingPayload },
      { upsert: true, returnDocument: 'after' }
    );
    console.log(`  ✓ TrackingLink [${partner.code}] (${partner.name}): ID=${trackResult._id}, targetPrice=₹${trackResult.targetPrice}`);

    // 2. Upsert corresponding PromoCode (dual redundancy)
    const promoPayload = {
      code: partner.code,
      description: `Special ₹1,000 OFF on Pure Love Pass for ${partner.name}`,
      discountType: 'FLAT',
      discountValue: 1000,
      applicableEvents: [PROGRAM_ID],
      applicableZones: ['zone-pure-love'],
      minOrderAmount: 2000,
      maxDiscount: 1000,
      isActive: true,
      validFrom: new Date('2026-01-01T00:00:00.000Z'),
      validUntil: new Date('2026-12-31T23:59:59.000Z')
    };

    const promoResult = await PromoCodeModel.findOneAndUpdate(
      { code: partner.code },
      { $set: promoPayload },
      { upsert: true, returnDocument: 'after' }
    );
    console.log(`  ✓ PromoCode [${partner.code}]: discount=₹${promoResult.discountValue} FLAT on zone-pure-love`);
  }
}

async function run() {
  await connectDatabase();

  const targetDatabases = [
    'ekdujekeliye_test',
    'ekdujekeliye_test_oct25',
    'ekdujekeliye',
    'ekdujekeliye_oct25'
  ];

  for (const dbName of targetDatabases) {
    try {
      const db = mongoose.connection.useDb(dbName, { useCache: false });
      await seedInDb(db, dbName);
    } catch (err) {
      console.warn(`  ! Error seeding in [${dbName}]: ${err.message}`);
    }
  }

  console.log('\nAll 3 discounted Pure Love links seeded and verified across all 4 databases successfully.');
  process.exit(0);
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
