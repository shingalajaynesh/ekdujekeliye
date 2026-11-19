import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import { env } from '../../src/config/env.js';

async function main() {
  const conn = await mongoose.createConnection(env.PROD_MONGO_URI, { family: 4 }).asPromise();
  const db = conn.useDb('ekdujekeliye');
  
  // 1. Program document check
  const event = await db.collection('program').findOne({ id: 'prog-2026-12-06' });
  console.log('1. Event Record in program collection:');
  console.log({
    id: event.id,
    name: event.name,
    slug: event.slug,
    date: event.date,
    time: event.time,
    capacity: event.capacity,
    price: event.price,
    sequenceNumber: event.sequenceNumber,
    status: event.status,
    visibleToPublic: event.visibleToPublic,
    isRegistrationOpen: event.isRegistrationOpen,
    isPaymentEnabled: event.isPaymentEnabled
  });

  // 2. Counter check
  const counter = await db.collection('counter').findOne({ _id: 'inquiryNumber_prog-2026-12-06' });
  console.log('\n2. Counter Record:');
  console.log(counter);

  // 3. Mirror programs check
  const mirror = await db.collection('programs').findOne({ id: 'prog-2026-12-06' });
  console.log('\n3. Mirror in programs collection:');
  console.log(mirror ? `Found: ${mirror.id}` : 'Not found');

  // 4. Test public upcoming events filtering
  const now = new Date();
  const upcomingEvents = await db.collection('program').find({
    status: { $nin: ['archived', 'completed'] },
    visibleToPublic: { $ne: false }
  }).toArray();

  console.log(`\n4. Public upcoming candidate events count: ${upcomingEvents.length}`);
  for (const e of upcomingEvents) {
    console.log(`   - [${e.date}] ${e.id} | ${e.name} | Status: ${e.status}`);
  }

  await conn.close();
}

main().catch(console.error);
