/**
 * PURPOSE: Update 5 canonical couple pass tiers (subtitles, descriptions, badges, amenities)
 *          for 25 October 2026 World Record Couple Seminar.
 * COLLECTIONS: program (Event)
 * ENVIRONMENTS: ekdujekeliye_test, ekdujekeliye_test_oct25 (default)
 *               ekdujekeliye, ekdujekeliye_oct25 (when run with --prod)
 * ROLLBACK: Re-run script with prior tier payload or restore from database backup.
 */

import mongoose from 'mongoose';
import { env } from '../../src/config/env.js';

const isProductionRequested = process.argv.includes('--prod');

const CANONICAL_TIERS = [
  {
    id: 'zone-forever-love',
    name: 'Forever Love',
    price: 4999,
    capacity: 250,
    gate: 'Gate B1',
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
    gate: 'Gate B1',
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
    gate: 'Gate B1',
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
    gate: 'Gate C1 - C2',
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
    gate: 'Gate C / Gate D',
    badge: 'World Record Couple Pass',
    subtitle: 'Be Part of History Together',
    description: 'Official couple admission to the Surat 2026 Guinness World Records™ attempt.',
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
];

async function updateTiersInDatabase(dbName, mongoUri) {
  console.log(`\n--- Connecting to target database: [${dbName}] ---`);
  const conn = await mongoose.createConnection(mongoUri).asPromise();
  const EventCol = conn.collection('program');

  const query = {
    $or: [
      { id: 'prog-25oct-mega-seminar-2026' },
      { slug: 'couple-seminar-25-october-2026' },
      { isMegaEvent: true }
    ]
  };

  const existingEvents = await EventCol.find(query).toArray();
  console.log(`Found ${existingEvents.length} matching event(s) in [${dbName}]`);

  for (const event of existingEvents) {
    console.log(`\nUpdating event: ${event.id} (${event.name})`);

    // Map new zones while safely preserving existing bookings and IDs
    const mergedZones = CANONICAL_TIERS.map(newZone => {
      const oldZone = (event.zones || []).find(z => z.id === newZone.id);
      return {
        ...newZone,
        bookedCouples: oldZone ? (oldZone.bookedCouples || 0) : 0,
        bookedInquiryIds: oldZone ? (oldZone.bookedInquiryIds || []) : []
      };
    });

    const updateRes = await EventCol.updateOne(
      { _id: event._id },
      {
        $set: {
          zones: mergedZones,
          updatedAt: new Date()
        }
      }
    );

    console.log(`✓ Result for ${event.id}: modifiedCount = ${updateRes.modifiedCount}`);
    for (const z of mergedZones) {
      console.log(`  - Tier: ${z.name.padEnd(14)} (${z.badge}) | Subtitle: "${z.subtitle}" | Amenities: ${z.amenities.length} items`);
    }
  }

  await conn.close();
}

async function main() {
  console.log('====================================================');
  console.log('UPDATING MEGA EVENT COUPLE PASS TIERS & AMENITIES');
  console.log('====================================================');

  if (isProductionRequested) {
    const prodUri = process.env.PROD_MONGO_URI || env.PROD_MONGO_URI;
    if (!prodUri) {
      console.error('[ABORT] PROD_MONGO_URI environment variable is required to run with --prod.');
      process.exit(1);
    }
    const masked = prodUri.replace(/:([^:@]+)@/, ':****@');
    console.log(`Target Production URI: ${masked}`);

    // Update both primary and dedicated 25 Oct production databases
    const primaryProdDbUri = prodUri.replace(/\/([^/?]+)(\?|$)/, '/ekdujekeliye$2');
    const oct25ProdDbUri = prodUri.replace(/\/([^/?]+)(\?|$)/, '/ekdujekeliye_oct25$2');

    await updateTiersInDatabase('ekdujekeliye', primaryProdDbUri);
    await updateTiersInDatabase('ekdujekeliye_oct25', oct25ProdDbUri);
  } else {
    // Development / Test databases
    const baseUri = env.MONGO_URI;
    const masked = baseUri.replace(/:([^:@]+)@/, ':****@');
    console.log(`Target Development URI: ${masked}`);

    const testDbUri = baseUri.replace(/\/([^/?]+)(\?|$)/, '/ekdujekeliye_test$2');
    const oct25TestDbUri = baseUri.replace(/\/([^/?]+)(\?|$)/, '/ekdujekeliye_test_oct25$2');

    await updateTiersInDatabase('ekdujekeliye_test', testDbUri);
    await updateTiersInDatabase('ekdujekeliye_test_oct25', oct25TestDbUri);
  }

  console.log('\n✓ All target event databases successfully updated.');
}

main().catch(err => {
  console.error('Fatal error updating tiers:', err);
  process.exit(1);
});
