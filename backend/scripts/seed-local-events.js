import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { Event } from '../src/models/Event.js';

async function seedLocalEvents() {
  console.log('====================================================');
  console.log('SEEDING ACTIVE EVENTS IN LOCAL TEST DATABASE');
  console.log('====================================================');
  console.log(`APP_ENV: ${env.APP_ENV}`);
  console.log(`Target Database: ${env.DATABASE_NAME}`);

  if (env.APP_ENV !== 'development' || env.DATABASE_NAME !== 'ekdujekeliye_test') {
    throw new Error(`[SAFETY GUARD] Cannot seed events into non-test DB: ${env.DATABASE_NAME}`);
  }

  await mongoose.connect(env.MONGO_URI);

  const eventsToSeed = [
    {
      id: 'prog-25oct-mega-seminar-2026',
      sequenceNumber: 1,
      name: 'Ek Duje Ke Liye - World Record Couple Seminar',
      shortName: 'Surat Mega Seminar',
      slug: 'couple-seminar-25-october-2026',
      city: 'Surat',
      venue: 'Pandit Dindayal Upadhyay Indoor Stadium, Athwalines, Surat',
      venueAddress: 'Athwalines, Surat, Gujarat 395007',
      date: '2026-10-25',
      time: '1:30 PM',
      price: 999,
      currency: 'INR',
      capacity: 3350,
      bookingsCount: 0,
      status: 'upcoming',
      featured: true,
      hasZones: true,
      isMegaEvent: true,
      isRecordAttempt: true,
      recordTitle: 'World Record Attempt',
      isGuinnessAttempt: false,
      recordAttemptLogoUrl: '',
      headline: 'Official World Record Couple Seminar',
      subheadline: 'Join 3,350 couples for a once-in-a-lifetime relationship enrichment evening.',
      description: 'Ek Duje Ke Liye grand couple seminar featuring life mentors and relationship coaches. A world record attempt in Surat with 3,350 couples under one roof.',
      highlights: [
        'World Record Official Couple Attempt',
        'Front View & Stage Interaction with MV',
        'Official Couple Admission Pass with Digital QR',
        'Exclusive Kit: Golden Rose, Workbook, Pen, Bag, Books & Gifts'
      ],
      instructions: 'Please enter only through your designated gate (Gate B, Gate C1 - C2, or Gate C / Gate D) printed on your pass.',
      heroImage: '/sample_couple.png',
      posterImage: '/sample_couple.png',
      contactPhone: '9898532835',
      contactWhatsapp: '919898532835',
      contactEmail: 'contact@ekdujekeliye.in',
      speakerName: 'Mr. Manish Vaghasiya',
      speakerTitle: 'Lead Relationship Mentor & Life Coach',
      ctaLabel: 'Choose Couple Pass Tier',
      passTitle: 'Official Couple Admission Pass',
      passInstructions: 'Present this pass at your designated entrance gate for digital QR check-in.',
      isActive: true,
      isInquiryClosed: false,
      isDateFinal: true,
      zones: [
        {
          id: 'zone-forever-love',
          name: 'Forever Love',
          price: 4999,
          capacity: 250,
          bookedCouples: 0,
          gate: 'Gate C1 - C2',
          badge: 'VVIP Front Row',
          subtitle: 'The Ultimate Ek Duje Ke Liye Experience',
          description: 'Exclusive front-row seating with personal interaction with Manish Vaghasiya, premium couple experiences, and our most complete signature couple kit.',
          amenities: [
            'VVIP Front Row Seating',
            'Personal Interaction with Manish Vaghasiya',
            'Exclusive Couple Photo with Manish Vaghasiya',
            'Ek Duje Ke Liye Book',
            'Personalized Couple Photo Frame',
            'Golden Rose',
            'Love Candle',
            'Premium Couple Gift',
            'Personalized Couple Planner',
            'Hanuman Chalisa',
            'Premium Pen',
            'Premium Couple Bag',
            'Promise Card',
            'Thank You Card'
          ]
        },
        {
          id: 'zone-beloved',
          name: 'Beloved',
          price: 3499,
          capacity: 150,
          bookedCouples: 0,
          gate: 'Gate C1 - C2',
          badge: 'Prime Executive',
          subtitle: 'A Premium Couple Experience',
          description: 'Prime seating with closer stage interaction and a thoughtfully curated relationship kit.',
          amenities: [
            'Prime Front View Seating',
            'Stage Interaction with Manish Vaghasiya',
            'Ek Duje Ke Liye Book',
            'Couple Photo Frame',
            'Golden Rose',
            'Love Candle',
            'Special Couple Gift',
            'Relationship Workbook',
            'Hanuman Chalisa',
            'Pen',
            'Couple Bag',
            'Promise Card',
            'Thank You Card'
          ]
        },
        {
          id: 'zone-pure-love',
          name: 'Pure Love',
          price: 2999,
          capacity: 550,
          bookedCouples: 0,
          gate: 'Gate C1 - C2',
          badge: 'Center Heart',
          subtitle: 'Closer to the Stage, Closer to the Experience',
          description: 'Near-stage seating with meaningful keepsakes designed to make the evening memorable.',
          amenities: [
            'Near-Stage Couple Seating',
            'Ek Duje Ke Liye Book',
            'Couple Photo Frame',
            'Golden Rose',
            'Love Candle',
            'Relationship Workbook',
            'Hanuman Chalisa',
            'Pen',
            'Couple Bag',
            'Promise Card',
            'Thank You Card'
          ]
        },
        {
          id: 'zone-warm-hug',
          name: 'Warm Hug',
          price: 1499,
          capacity: 1000,
          bookedCouples: 0,
          gate: 'Gate C / Gate D',
          badge: 'Classic Couple',
          subtitle: 'A Beautiful Experience for Two',
          description: 'Complete seminar admission with essential Ek Duje Ke Liye keepsakes for the couple.',
          amenities: [
            'Classic Couple Seating',
            'Golden Rose',
            'Love Candle',
            'Relationship Workbook',
            'Hanuman Chalisa',
            'Pen',
            'Couple Bag',
            'Promise Card',
            'Thank You Card'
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
          subtitle: 'Be Part of History Together',
          description: 'Official couple admission to the Surat 2026 World Record attempt.',
          amenities: [
            'World Record Couple Seating',
            'Golden Rose',
            'Relationship Workbook',
            'Hanuman Chalisa',
            'Pen',
            'Couple Bag',
            'Promise Card',
            'Thank You Card'
          ]
        }
      ]
    },
    {
      id: 'prog-1786622570507',
      sequenceNumber: 2,
      name: 'Ek Duje Ke Liye - Surat Mega Seminar',
      shortName: 'Surat Seminar',
      slug: 'surat-mega-seminar-sept-2026',
      city: 'Surat',
      venue: 'Sardar Smruti Bhavan, Varachha Road, Surat',
      venueAddress: 'Near Mini Bazar, Varachha Road, Surat, Gujarat 395006',
      date: '2026-09-15',
      time: '8:30 PM',
      price: 1500,
      currency: 'INR',
      capacity: 500,
      bookingsCount: 0,
      status: 'upcoming',
      featured: true,
      headline: 'A Transformative Couple & Relationship Enrichment Seminar',
      subheadline: 'Join hundreds of couples for an evening of connection, communication, and emotional growth.',
      description: 'Ek Duje Ke Liye is a premier relationship seminar conducted by experienced life mentors and relationship coaches. Designed to empower couples with actionable tools for deep understanding, conflict resolution, and lasting marital harmony.',
      highlights: [
        'Interactive Couple Communication Exercises',
        'Psychology of Lasting Marital Harmony',
        'Personalized Couple Entry Pass with QR Code',
        'Complimentary Refreshments & Couple Gift Kit'
      ],
      instructions: 'Please arrive 30 minutes prior to showtime for seamless digital pass scanning at the gate.',
      heroImage: '/sample_couple.png',
      posterImage: '/sample_couple.png',
      contactPhone: '9898532835',
      contactWhatsapp: '919898532835',
      contactEmail: 'contact@ekdujekeliye.in',
      speakerName: 'Mr. Manish Vaghasiya',
      speakerTitle: 'Lead Relationship Mentor & Life Coach',
      ctaLabel: 'Register Couple Pass (₹1500)',
      passTitle: 'Official Couple Admission Pass',
      passInstructions: 'Present this digital pass or printed QR code at the entrance gate for entry check-in.',
      isActive: true,
      isInquiryClosed: false,
      isDateFinal: true
    },
    {
      id: 'prog-1786621655629',
      sequenceNumber: 2,
      name: 'Ek Duje Ke Liye - Ahmedabad Special Session',
      shortName: 'Ahmedabad Seminar',
      slug: 'ahmedabad-special-session-sept-2026',
      city: 'Ahmedabad',
      venue: 'Tagore Memorial Hall, Paldi, Ahmedabad',
      venueAddress: 'Paldi Cross Roads, Ahmedabad, Gujarat 380007',
      date: '2026-09-22',
      time: '8:30 PM',
      price: 1500,
      currency: 'INR',
      capacity: 400,
      bookingsCount: 0,
      status: 'upcoming',
      featured: false,
      headline: 'Strengthen Your Bond & Emotional Connection',
      subheadline: 'Exclusive evening session for couples in Ahmedabad.',
      description: 'An insightful and heartwarming session focused on modern marital challenges and building resilient relationships.',
      highlights: [
        'Practical Conflict Resolution Frameworks',
        'Effective Emotional Expression & Listening',
        'Digital QR Pass Gate Check-in'
      ],
      instructions: 'Gate entry begins at 8:00 PM.',
      heroImage: '/sample_couple.png',
      posterImage: '/sample_couple.png',
      contactPhone: '9825100000',
      contactWhatsapp: '918320594829',
      contactEmail: 'contact@ekdujekeliye.in',
      ctaLabel: 'Register Couple Pass (₹1500)',
      passTitle: 'Official Couple Admission Pass',
      passInstructions: 'Present this digital pass at the entry gate.',
      isActive: true,
      isInquiryClosed: false,
      isDateFinal: true
    },
    {
      id: 'prog-1785566789678',
      sequenceNumber: 3,
      name: 'Ek Duje Ke Liye - Rajkot Grand Seminar',
      shortName: 'Rajkot Seminar',
      slug: 'rajkot-grand-seminar-oct-2026',
      city: 'Rajkot',
      venue: 'Hemut Gadhvi Hall, Tagore Road, Rajkot',
      venueAddress: 'Tagore Road, Rajkot, Gujarat 360001',
      date: '2026-10-10',
      time: '8:30 PM',
      price: 1500,
      currency: 'INR',
      capacity: 450,
      bookingsCount: 0,
      status: 'upcoming',
      featured: false,
      headline: 'Celebrating Love, Trust & Togetherness',
      subheadline: 'Special Grand Seminar for Saurashtra couples.',
      description: 'Discover practical wisdom for nurturing lifelong love and emotional partnership.',
      highlights: [
        'Interactive Q&A Session',
        'Couple Engagement Activities',
        'Official Digital Pass with Asymmetric QR'
      ],
      instructions: 'Please bring your digital QR pass on your mobile.',
      heroImage: '/sample_couple.png',
      posterImage: '/sample_couple.png',
      contactPhone: '9825100000',
      contactWhatsapp: '918320594829',
      contactEmail: 'contact@ekdujekeliye.in',
      ctaLabel: 'Register Couple Pass (₹1500)',
      passTitle: 'Official Couple Admission Pass',
      passInstructions: 'Present this digital pass at the entry gate.',
      isActive: true,
      isInquiryClosed: false,
      isDateFinal: true
    }
  ];

  for (const ev of eventsToSeed) {
    await Event.findOneAndUpdate(
      { id: ev.id },
      { $set: ev },
      { upsert: true, returnDocument: 'after' }
    );
    console.log(`✓ Seeded Event: [${ev.id}] ${ev.name} | ${ev.city} | ₹${ev.price} | Date: ${ev.date}`);
  }

  const count = await Event.countDocuments({});
  console.log(`\n✅ Successfully seeded ${count} active events into local test database (${env.DATABASE_NAME}).`);
  await mongoose.disconnect();
}

seedLocalEvents().catch(err => {
  console.error('Error seeding local events:', err);
  process.exit(1);
});
