import fs from 'fs';
import mongoose from 'mongoose';

const envLines = fs.readFileSync('.env', 'utf-8').split('\n');
const env = {};
for (const line of envLines) {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
    const idx = trimmed.indexOf('=');
    env[trimmed.substring(0, idx).trim()] = trimmed.substring(idx + 1).trim();
  }
}

const mongoUri = env.PROD_MONGO_URI || env.MONGO_URI;
const conn = await mongoose.createConnection(mongoUri, { family: 4 }).asPromise();

const octDb = conn.useDb('ekdujekeliye_oct25');
const priDb = conn.useDb('ekdujekeliye');

console.log('=== SEARCHING FOR CASH & OFFLINE REGISTRATIONS ===\n');

// 1. Search submissions in both DBs
for (const [dbName, db] of [['ekdujekeliye_oct25', octDb], ['ekdujekeliye', priDb]]) {
  for (const collName of ['submission', 'submissions', 'registrations']) {
    try {
      const coll = db.collection(collName);
      const count = await coll.countDocuments();
      if (count === 0) continue;
      
      const cashSubs = await coll.find({
        $or: [
          { paymentMethod: /cash/i },
          { 'paymentDetails.method': /cash/i },
          { paymentStatus: /cash/i },
          { paymentType: /cash/i },
          { notes: /cash/i },
          { remarks: /cash/i },
          { status: /cash/i },
          { isCash: true },
          { cash: true },
          { offline: true }
        ]
      }).toArray();
      
      console.log(`[${dbName}.${collName}] Total docs: ${count} | Cash-matched docs: ${cashSubs.length}`);
      if (cashSubs.length > 0) {
        console.log(`Sample cash doc from ${dbName}.${collName}:`, JSON.stringify(cashSubs.slice(0, 3).map(s => ({
          inquiryId: s.inquiryId,
          passId: s.passId || s.ticketNumber,
          name: s.husband?.name || s.name,
          phone: s.phoneNumber || s.phone,
          amount: s.amount || s.paymentDetails?.amount,
          paymentMethod: s.paymentMethod,
          paymentDetails: s.paymentDetails,
          status: s.status || s.paymentStatus
        })), null, 2));
      }
    } catch (e) {}
  }
}

// 2. Search payments collections
for (const [dbName, db] of [['ekdujekeliye_oct25', octDb], ['ekdujekeliye', priDb]]) {
  try {
    const coll = db.collection('payments');
    const count = await coll.countDocuments();
    const cashPayments = await coll.find({
      $or: [
        { method: /cash/i },
        { provider: /cash/i },
        { paymentMethod: /cash/i },
        { gateway: /cash/i },
        { status: /cash/i },
        { mode: /cash/i },
        { notes: /cash/i },
        { isCash: true }
      ]
    }).toArray();
    console.log(`[${dbName}.payments] Total docs: ${count} | Cash-matched: ${cashPayments.length}`);
    if (cashPayments.length > 0) {
      console.log('Cash payments:', JSON.stringify(cashPayments.slice(0, 5), null, 2));
    }
  } catch (e) {}
}

// 3. Search team100_members
try {
  const coll = priDb.collection('team100_members');
  const count = await coll.countDocuments();
  console.log(`[ekdujekeliye.team100_members] Total members: ${count}`);
  const membersWithSales = await coll.find({
    $or: [
      { 'sales.0': { $exists: true } },
      { 'registrations.0': { $exists: true } },
      { 'couples.0': { $exists: true } },
      { cashCollected: { $gt: 0 } },
      { totalCash: { $gt: 0 } }
    ]
  }).toArray();
  console.log(`Team 100 members with sales/registrations/cash: ${membersWithSales.length}`);
  if (membersWithSales.length > 0) {
    console.log(JSON.stringify(membersWithSales.slice(0, 3), null, 2));
  }
} catch (e) {}

process.exit(0);
