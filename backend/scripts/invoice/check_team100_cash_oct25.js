import fs from 'fs';
import mongoose from 'mongoose';

async function checkTeam100CashOct25() {
  const envContent = fs.readFileSync('.env', 'utf-8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      process.env[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
    }
  }

  await mongoose.connect(process.env.PROD_MONGO_URI || process.env.MONGO_URI);
  const octDb = mongoose.connection.useDb('ekdujekeliye_oct25');

  const team100Matches = await octDb.collection('submission').find({
    status: 'approved',
    $or: [
      { team100MemberId: { $exists: true, $ne: null } },
      { team100MemberName: { $exists: true, $ne: null } },
      { team100ReferralCode: { $exists: true, $ne: null } },
      { paymentMode: 'cash' },
      { 'payment.provider': 'cash' },
      { 'payment.provider': 'offline' },
      { 'payment.method': 'cash' },
      { 'payment.method': 'offline' }
    ]
  }).toArray();

  console.log(`Found ${team100Matches.length} matching team100 / cash / offline in oct25 submission:`);
  team100Matches.forEach((s, idx) => {
    console.log(`${idx + 1}. ${s.inquiryId} | ${s.zoneName} | ${s.payment?.amount} | ${s.team100MemberName || s.team100ReferralCode || 'NO_MEMBER'} | Provider: ${s.payment?.provider || s.paymentMode} | Name: ${s.husbandName}`);
  });

  // What about mainDb registrations?
  const mainDb = mongoose.connection.useDb('ekdujekeliye');
  const mainMatches = await mainDb.collection('registrations').find({
    eventId: 'prog-25oct-mega-seminar-2026',
    status: 'approved',
    $or: [
      { team100MemberId: { $exists: true, $ne: null } },
      { team100MemberName: { $exists: true, $ne: null } },
      { team100ReferralCode: { $exists: true, $ne: null } },
      { paymentMode: 'cash' },
      { 'payment.provider': 'cash' },
      { 'payment.provider': 'offline' }
    ]
  }).toArray();
  console.log(`Found ${mainMatches.length} matching team100 / cash in mainDb registrations`);

  await mongoose.disconnect();
}

checkTeam100CashOct25().catch(console.error);
