import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

// Load .env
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

// Oct 25 submissions
const octSubs = await octDb.collection('submission').find({}).toArray();
console.log('oct25 submissions count:', octSubs.length);

const priOctSubs = await priDb.collection('submission').find({
  $or: [
    { programId: 'prog-25oct-mega-seminar-2026' },
    { programId: 'couple-seminar-25-october-2026' },
    { programDate: '2026-10-25' }
  ]
}).toArray();
console.log('priDb oct25 submissions count:', priOctSubs.length);

// Combine map
const allSubsMap = new Map();
priOctSubs.forEach(s => allSubsMap.set(s.inquiryId, { ...s, _db: 'ekdujekeliye' }));
octSubs.forEach(s => allSubsMap.set(s.inquiryId, { ...s, _db: 'ekdujekeliye_oct25' }));
const allSubs = Array.from(allSubsMap.values());
console.log(`Total unique Oct 25 Submissions: ${allSubs.length}`);

// Status breakdown
const statusCounts = {};
allSubs.forEach(s => {
  statusCounts[s.status] = (statusCounts[s.status] || 0) + 1;
});
console.log('Submission status breakdown:', statusCounts);

// Payment breakdown in submissions
const paymentProviders = {};
allSubs.forEach(s => {
  const p = s.payment?.provider || 'none';
  paymentProviders[p] = (paymentProviders[p] || 0) + 1;
});
console.log('Submission payment.provider breakdown:', paymentProviders);

// Payments collection
const octPayments = await octDb.collection('payments').find({}).toArray();
const priPayments = await priDb.collection('payments').find({
  $or: [
    { eventId: 'prog-25oct-mega-seminar-2026' },
    { eventId: 'couple-seminar-25-october-2026' }
  ]
}).toArray();
console.log(`Payment ledger: oct25=${octPayments.length}, priDb=${priPayments.length}`);

// Webhook events
const webhooks = await priDb.collection('webhook_events').find({}).sort({ receivedAt: -1 }).limit(100).toArray();
console.log(`Webhook events total inspected: ${webhooks.length}`);

// Check for upgrades across submissions and payments
console.log('\n--- Checking for Upgrades ---');
const upgradeCandidates = [];
for (const s of allSubs) {
  // Check if multiple payments exist for this inquiry
  const relatedPayments = [...octPayments, ...priPayments].filter(p => 
    p.inquiryId === s.inquiryId || 
    p.notes?.inquiryId === s.inquiryId ||
    (s.phoneNumber && (p.rawResponse?.contact === s.phoneNumber || p.rawResponse?.customerDetails?.phoneNumber === s.phoneNumber))
  );

  const hasUpgradeNotes = (
    (s.notes && s.notes.toLowerCase().includes('upgrad')) ||
    (s.remarks && s.remarks.toLowerCase().includes('upgrad')) ||
    (s.payment?.notes && JSON.stringify(s.payment.notes).toLowerCase().includes('upgrad'))
  );

  if (relatedPayments.length > 1 || hasUpgradeNotes || s.upgradeHistory || s.isUpgraded) {
    upgradeCandidates.push({
      inquiryId: s.inquiryId,
      names: `${s.husbandName || ''} & ${s.wifeName || ''}`,
      tier: s.zoneName,
      price: s.zonePrice,
      status: s.status,
      paymentsCount: relatedPayments.length,
      payments: relatedPayments.map(p => ({
        paymentId: p.paymentId,
        amount: p.amount,
        provider: p.provider,
        status: p.status,
        date: p.capturedAt || p.createdAt
      })),
      notes: s.notes || s.remarks,
      upgradeHistory: s.upgradeHistory
    });
  }
}
console.log(`Found ${upgradeCandidates.length} upgrade/multi-payment candidates:`);
upgradeCandidates.forEach(u => {
  console.log(`  [${u.inquiryId}] ${u.names} | Tier: ${u.tier} (₹${u.price}) | Payments: ${u.paymentsCount}`);
  u.payments.forEach(p => console.log(`      Payment: ${p.paymentId} | ₹${p.amount} | ${p.provider} | ${p.status} | ${p.date}`));
});

// Let's also check for couples where same phone has multiple inquiries (e.g. initial 2000, then upgraded to 3500/5000)
console.log('\n--- Checking Phone Multi-Registrations (Upgrades / Re-registrations) ---');
const phoneToSubs = new Map();
allSubs.forEach(s => {
  const p = s.phoneNumber ? String(s.phoneNumber).replace(/\D/g, '').slice(-10) : '';
  if (p && p.length === 10) {
    if (!phoneToSubs.has(p)) phoneToSubs.set(p, []);
    phoneToSubs.get(p).push(s);
  }
});

let multiCount = 0;
for (const [phone, subs] of phoneToSubs.entries()) {
  if (subs.length > 1) {
    multiCount++;
    console.log(`Phone: ${phone} has ${subs.length} inquiries:`);
    subs.forEach(s => {
      console.log(`   ${s.inquiryId} | ${s.husbandName} & ${s.wifeName} | Status: ${s.status} | Tier: ${s.zoneName} (₹${s.zonePrice || s.payment?.amount}) | Pmt: ${s.payment?.provider} ${s.payment?.paymentId || s.payment?.utr}`);
    });
  }
}
console.log(`Total multi-inquiry phone numbers: ${multiCount}`);

await conn.close();
