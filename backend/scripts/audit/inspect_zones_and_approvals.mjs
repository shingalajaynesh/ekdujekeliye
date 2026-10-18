import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// Load .env
const candidatePaths = [path.resolve('.env'), path.resolve('backend', '.env')];
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    fs.readFileSync(envPath, 'utf-8').split('\n').forEach(line => {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
        const idx = trimmed.indexOf('=');
        const key = trimmed.substring(0, idx).trim();
        const val = trimmed.substring(idx + 1).trim();
        if (!process.env[key]) process.env[key] = val;
      }
    });
    break;
  }
}

const baseUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
const conn = await mongoose.createConnection(baseUri, { family: 4 }).asPromise();
const octDb = conn.useDb('ekdujekeliye_oct25');

const event = await octDb.collection('program').findOne({ id: 'prog-25oct-mega-seminar-2026' });
console.log('Event details:');
console.log('Price:', event.price);
console.log('HasZones:', event.hasZones);
console.log('Zones:');
if (event.zones) {
  event.zones.forEach(z => {
    console.log(` - ID: ${z.id}, Name: ${z.name}, Price: ${z.price}, Capacity: ${z.capacity}, Booked: ${z.booked}`);
  });
}

// Check distribution of approved submissions by zone and payment
const approvedSubs = await octDb.collection('submission').find({ status: 'approved' }).toArray();
console.log('\nTotal Approved Submissions:', approvedSubs.length);

const zoneBreakdown = {};
const providerBreakdown = {};
const paymentStatusBreakdown = {};
let vipCount = 0;
let team100Count = 0;
let upgradeCount = 0;

approvedSubs.forEach(s => {
  const zKey = `${s.zoneName || 'No Zone'} (ID: ${s.zoneId || 'None'}, Price: ${s.zonePrice})`;
  zoneBreakdown[zKey] = (zoneBreakdown[zKey] || 0) + 1;

  const pKey = s.payment?.provider || 'No Provider';
  providerBreakdown[pKey] = (providerBreakdown[pKey] || 0) + 1;

  const psKey = s.payment?.status || 'No Status';
  paymentStatusBreakdown[psKey] = (paymentStatusBreakdown[psKey] || 0) + 1;

  if (s.isVip || s.vipCategory || s.vipLinkCode) vipCount++;
  if (s.team100MemberId || s.team100ReferralCode) team100Count++;
  if (s.upgradeHistory && s.upgradeHistory.length > 0) upgradeCount++;
});

console.log('\nZone Breakdown among Approved:');
console.log(zoneBreakdown);

console.log('\nProvider Breakdown among Approved:');
console.log(providerBreakdown);

console.log('\nPayment Status Breakdown among Approved:');
console.log(paymentStatusBreakdown);

console.log(`\nVIP Count: ${vipCount}`);
console.log(`Team100 Referral Count: ${team100Count}`);
console.log(`Upgraded Count: ${upgradeCount}`);

await conn.close();
