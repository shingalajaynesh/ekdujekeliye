import fs from 'fs';
import mongoose from 'mongoose';

async function checkReferrals() {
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
  
  // Find all distinct referral codes or promo codes in submission
  const refCodes = await octDb.collection('submission').distinct('referralCode');
  console.log('Distinct referralCode in submission:', refCodes);

  const promoCodes = await octDb.collection('submission').distinct('promoCode');
  console.log('Distinct promoCode in submission:', promoCodes);

  const coupons = await octDb.collection('submission').distinct('couponCode');
  console.log('Distinct couponCode in submission:', coupons);

  // Group by referralCode
  const refStats = await octDb.collection('submission').aggregate([
    { $match: { referralCode: { $exists: true, $ne: null } } },
    { $group: { _id: '$referralCode', count: { $sum: 1 }, sampleIds: { $push: '$inquiryId' } } }
  ]).toArray();
  console.log('Referral code breakdown in submission:', refStats);

  // Also check all team100_members in mainDb
  const mainDb = mongoose.connection.useDb('ekdujekeliye');
  const mainTeam = await mainDb.collection('team100_members').find().toArray();
  console.log('mainDb team100_members count:', mainTeam.length);
  for (const m of mainTeam) {
    console.log(`Team member: ${m.name}, referralCode: ${m.referralCode}, allocated: ${m.allocatedSeats}`);
  }

  // Check how many submissions have referralCode matching any team100 member
  const allTeamRefs = [...refCodes, ...mainTeam.map(m => m.referralCode).filter(Boolean)];
  console.log('All team referral codes:', allTeamRefs);

  await mongoose.disconnect();
}

checkReferrals().catch(console.error);
