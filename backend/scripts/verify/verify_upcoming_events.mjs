import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import { env } from '../../src/config/env.js';

async function main() {
  const conn = await mongoose.createConnection(env.PROD_MONGO_URI, { family: 4 }).asPromise();
  const db = conn.useDb('ekdujekeliye');

  console.log('='.repeat(70));
  console.log('VERIFY ALL PUBLIC UPCOMING EVENTS IN PRODUCTION');
  console.log('='.repeat(70));

  const upcomingEvents = await db.collection('program').find({
    status: { $nin: ['archived', 'completed'] },
    visibleToPublic: { $ne: false },
    date: { $gte: '2026-11-20' }
  }).sort({ date: 1 }).toArray();

  console.log(`Found ${upcomingEvents.length} public upcoming future events:`);
  for (const e of upcomingEvents) {
    console.log(`\n- [${e.date}] ${e.name}`);
    console.log(`  ID         : ${e.id}`);
    console.log(`  Slug       : ${e.slug}`);
    console.log(`  Venue      : ${e.venue}`);
    console.log(`  Capacity   : ${e.capacity} couples`);
    console.log(`  Price      : ₹${e.price}`);
    console.log(`  Sequence   : ${e.sequenceNumber} (Prefix: EK${String(e.sequenceNumber).padStart(2, '0')})`);
    console.log(`  Status     : ${e.status}`);
    console.log(`  Public Vis : ${e.visibleToPublic}`);
    console.log(`  Map URL    : ${e.mapUrl}`);
  }

  // Verify counters for both
  console.log('\n--- ATOMIC INQUIRY COUNTERS ---');
  for (const e of upcomingEvents) {
    const counterKey = `inquiryNumber_${e.id}`;
    const counter = await db.collection('counter').findOne({ _id: counterKey });
    console.log(`Counter [${counterKey}]: seq=${counter ? counter.seq : 'MISSING'}`);
  }

  console.log('='.repeat(70));
  await conn.close();
}

main().catch(console.error);
