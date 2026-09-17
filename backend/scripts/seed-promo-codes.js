import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { PromoCode } from '../src/models/PromoCode.js';

const promoCodesToSeed = [
  {
    code: 'EDKL500',
    description: 'Special ₹500 Discount for Ek Duje Ke Liye World Record Seminar',
    discountType: 'FLAT',
    discountValue: 500,
    minOrderAmount: 999,
    applicableEvents: ['prog-25oct-mega-seminar-2026'],
    usageLimit: null,
    isActive: true
  },
  {
    code: 'COUPLE10',
    description: '10% Couple Celebration Discount',
    discountType: 'PERCENTAGE',
    discountValue: 10,
    maxDiscount: 500,
    minOrderAmount: 999,
    applicableEvents: ['prog-25oct-mega-seminar-2026'],
    usageLimit: null,
    isActive: true
  },
  {
    code: 'MANISH100',
    description: '₹100 Special Mentor Invitation Discount',
    discountType: 'FLAT',
    discountValue: 100,
    minOrderAmount: 500,
    applicableEvents: ['prog-25oct-mega-seminar-2026'],
    usageLimit: null,
    isActive: true
  },
  {
    code: 'WELCOME200',
    description: '₹200 Early Registration Welcome Discount',
    discountType: 'FLAT',
    discountValue: 200,
    minOrderAmount: 999,
    applicableEvents: ['prog-25oct-mega-seminar-2026'],
    usageLimit: null,
    isActive: true
  },
  {
    code: 'TEST100',
    description: 'Test Promo Code ₹100',
    discountType: 'FLAT',
    discountValue: 100,
    minOrderAmount: 100,
    applicableEvents: [],
    usageLimit: null,
    isActive: true
  }
];

async function seed() {
  await mongoose.connect(env.MONGO_URI);
  console.log(`Connected to ${env.DATABASE_NAME} (${env.DATABASE_ENV})`);

  for (const promo of promoCodesToSeed) {
    const updated = await PromoCode.findOneAndUpdate(
      { code: promo.code },
      promo,
      { upsert: true, new: true }
    );
    console.log(`✓ Seeded Promo Code: ${updated.code} (${updated.discountType} ${updated.discountValue})`);
  }

  await mongoose.disconnect();
  console.log('Done seeding promo codes.');
}

seed().catch(err => {
  console.error(err);
  process.exit(1);
});
