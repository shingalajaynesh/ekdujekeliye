import mongoose from 'mongoose';
import { Event } from '../src/models/Event.js';
import { PromoCode } from '../src/models/PromoCode.js';

const PROD_MONGO_URI = process.env.PROD_MONGO_URI || 
  'mongodb+srv://programekdujekeliye_db_user:xSBKESML3bxquG7e@cluster0.dsixmq0.mongodb.net/ekdujekeliye?retryWrites=true&w=majority';

async function deployGuinnessEventToProduction() {
  console.log('====================================================');
  console.log('DEPLOYING GUINNESS WORLD RECORD EVENT TO PRODUCTION');
  console.log('====================================================');
  console.log('Target URI:', PROD_MONGO_URI.replace(/:([^:@]+)@/, ':****@'));

  await mongoose.connect(PROD_MONGO_URI);
  console.log('Connected to production database.');

  const megaEventDoc = {
    id: 'prog-25oct-mega-seminar-2026',
    sequenceNumber: 1,
    name: 'Ek Duje Ke Liye - World Record Couple Seminar',
    shortName: 'Surat Mega Seminar',
    slug: 'couple-seminar-25-october-2026',
    city: 'Surat',
    venue: 'Pandit Dindayal Upadhyay Indoor Stadium, Athwalines, Surat',
    venueAddress: 'Athwalines, Surat, Gujarat 395007',
    date: '2026-10-25',
    time: '8:30 PM',
    price: 999,
    currency: 'INR',
    capacity: 3350,
    status: 'upcoming',
    featured: true,
    hasZones: true,
    isMegaEvent: true,
    isGuinnessAttempt: true,
    recordAttemptLogoUrl: '/images/guinness-world-records-official.png',
    headline: 'Official Guinness World Record Couple Seminar',
    subheadline: 'Join 3,350 couples for a once-in-a-lifetime relationship enrichment evening.',
    description: 'Ek Duje Ke Liye grand couple seminar featuring life mentors and relationship coaches. A world record attempt in Surat with 3,350 couples under one roof.',
    highlights: [
      'Guinness World Record Official Couple Attempt',
      'Front View & Stage Interaction with MV',
      'Official Couple Admission Pass with Digital QR',
      'Exclusive Kit: Golden Rose, Workbook, Pen, Bag, Books & Gifts'
    ],
    instructions: 'Please enter only through your designated gate (Gate B1, Gate C1 - C2, Gate C, or Gate D) printed on your pass.',
    heroImage: '/sample_couple.png',
    posterImage: '/sample_couple.png',
    contactPhone: '9213532835',
    contactWhatsapp: '919213532835',
    contactEmail: 'contact@ekdujekeliye.in',
    speakerName: 'Mr. Manish Vaghasiya',
    speakerTitle: 'Lead Relationship Mentor & Life Coach',
    ctaLabel: 'Choose Couple Pass Tier',
    passTitle: 'Official Couple Admission Pass',
    passInstructions: 'Present this pass at your designated entrance gate for digital QR check-in.',
    isActive: true,
    isInquiryClosed: false,
    isDateFinal: true,
    isPaymentEnabled: true,
    zones: [
      {
        id: 'zone-forever-love',
        name: 'Forever Love',
        price: 4999,
        capacity: 250,
        bookedCouples: 0,
        gate: 'Gate B1',
        badge: 'VVIP Front Row',
        description: 'Exclusive front-row couple experience with personal MV interaction and luxury couple kit.',
        amenities: [
          'Front View interaction With MV',
          'Photo With MV',
          'Ek Duje K Liye Book',
          'Couples Photo Frames',
          'Hanuman Chalisa',
          'Gift',
          'Personalized Couple planner book',
          'Pen',
          'Bag',
          'Promise Card',
          'Thanks Card'
        ]
      },
      {
        id: 'zone-beloved',
        name: 'Beloved',
        price: 3499,
        capacity: 150,
        bookedCouples: 0,
        gate: 'Gate B1',
        badge: 'Prime Executive',
        description: 'Front view seating with stage interaction, commemorative frames, and relationship book kit.',
        amenities: [
          'Front View interaction With MV',
          'Ek Duje K Liye Book',
          'Couples Photo Frames',
          'Hanuman Chalisa',
          'Gift',
          'Work Book',
          'Pen',
          'Bag',
          'Promise Card',
          'Thanks Card'
        ]
      },
      {
        id: 'zone-pure-love',
        name: 'Pure Love',
        price: 2999,
        capacity: 550,
        bookedCouples: 0,
        gate: 'Gate B1',
        badge: 'Center Heart',
        description: 'Near-stage couple seating with golden rose, relationship book, and complete workbook kit.',
        amenities: [
          'Near Stage Seating',
          'Golden Rose',
          'Work Book',
          'Pen',
          'Bag',
          'Promise Card',
          'Thanks Card',
          'Ek Duje K Liye Book'
        ]
      },
      {
        id: 'zone-warm-hug',
        name: 'Warm Hug',
        price: 1499,
        capacity: 1000,
        bookedCouples: 0,
        gate: 'Gate C1 - C2',
        badge: 'Classic Couple',
        description: 'Classic couple seminar admission with official seminar workbook kit and golden rose.',
        amenities: [
          'Golden Rose',
          'Work Book',
          'Pen',
          'Bag',
          'Promise Card',
          'Thanks Card'
        ]
      },
      {
        id: 'zone-heartbeat',
        name: 'Heartbeat',
        price: 999,
        capacity: 1400,
        bookedCouples: 0,
        gate: 'Gate C / Gate D',
        badge: 'World Record Couple Pass',
        description: 'Heartbeat couple seminar admission with couple workbook kit and golden rose.',
        amenities: [
          'Golden Rose',
          'Work Book',
          'Pen',
          'Bag',
          'Promise Card',
          'Thanks Card'
        ]
      }
    ]
  };

  const eventRes = await Event.findOneAndUpdate(
    { id: megaEventDoc.id },
    { $set: megaEventDoc },
    { upsert: true, new: true }
  );
  console.log('✓ Successfully upserted Guinness World Record Event in production:', eventRes.id, eventRes.name);

  // Seed Promo Codes in Production
  const promoCodes = [
    {
      code: 'EDKL500',
      description: 'Flat ₹500 discount for 25 Oct Mega Seminar',
      discountType: 'fixed',
      discountValue: 500,
      minOrderAmount: 1499,
      maxUses: 1000,
      eventId: 'prog-25oct-mega-seminar-2026',
      isActive: true
    },
    {
      code: 'COUPLE10',
      description: '10% discount for 25 Oct Mega Seminar',
      discountType: 'percentage',
      discountValue: 10,
      maxDiscountAmount: 500,
      minOrderAmount: 999,
      maxUses: 1000,
      eventId: 'prog-25oct-mega-seminar-2026',
      isActive: true
    },
    {
      code: 'MANISH100',
      description: 'Special ₹100 welcome coupon',
      discountType: 'fixed',
      discountValue: 100,
      minOrderAmount: 999,
      maxUses: 5000,
      eventId: 'prog-25oct-mega-seminar-2026',
      isActive: true
    },
    {
      code: 'WELCOME200',
      description: '₹200 discount coupon',
      discountType: 'fixed',
      discountValue: 200,
      minOrderAmount: 1499,
      maxUses: 2000,
      eventId: 'prog-25oct-mega-seminar-2026',
      isActive: true
    }
  ];

  for (const promo of promoCodes) {
    await PromoCode.findOneAndUpdate(
      { code: promo.code },
      { $set: promo },
      { upsert: true }
    );
  }
  console.log(`✓ Upserted ${promoCodes.length} official promo codes in production.`);

  // Verify all upcoming events in production
  const upcoming = await Event.find({ status: 'upcoming' }).select('id slug name city date status price').lean();
  console.log('\n=== CURRENT UPCOMING EVENTS IN PRODUCTION ===');
  console.log(JSON.stringify(upcoming, null, 2));

  await mongoose.disconnect();
  console.log('\nDatabase disconnected. Done.');
}

deployGuinnessEventToProduction().catch((err) => {
  console.error('Deployment script failed:', err);
  process.exit(1);
});
