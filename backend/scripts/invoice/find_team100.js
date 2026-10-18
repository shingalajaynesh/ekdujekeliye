import fs from 'fs';
import mongoose from 'mongoose';

async function findTeam100Submissions() {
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

  // Check submissions with promoCode
  const withPromo = await octDb.collection('submission').find({
    status: 'approved',
    'promoCode.code': { $exists: true, $ne: null }
  }).toArray();
  console.log(`Submissions with promoCode.code (${withPromo.length}):`);
  withPromo.forEach(s => console.log(s.inquiryId, s.promoCode.code, s.zoneName, s.payment?.amount, s.payment?.status, s.husbandName));

  // Check promo_codes collection
  const promoCols = await octDb.collection('promo_codes').find().toArray();
  console.log('promo_codes count:', promoCols.length);
  promoCols.forEach(p => console.log('promo_code:', p.code, p.discountPercent || p.discountAmount, p.allocatedTo || p.description));

  // Check promocodes collection
  const promocodes = await octDb.collection('promocodes').find().toArray();
  console.log('promocodes count:', promocodes.length);
  promocodes.forEach(p => console.log('promocode:', p.code, p.discountPercent || p.discountAmount, p.description));

  // Check payments collection in oct25
  const paymentsCash = await octDb.collection('payments').find({
    $or: [
      { method: /cash/i },
      { paymentMethod: /cash/i },
      { status: 'cash' },
      { notes: /cash/i }
    ]
  }).toArray();
  console.log('oct25 payments with cash:', paymentsCash.length);

  // Check payments in mainDb
  const mainDb = mongoose.connection.useDb('ekdujekeliye');
  const mainPaymentsCash = await mainDb.collection('payments').find({
    $or: [
      { method: /cash/i },
      { paymentMethod: /cash/i }
    ]
  }).toArray();
  console.log('mainDb payments with cash:', mainPaymentsCash.length);

  // Search entire submission collection for any occurrences of 21 or cash or Hardik or Yaritu
  const hardikOrYaritu = await octDb.collection('submission').find({
    $or: [
      { 'promoCode.code': /hardik|yaritu/i },
      { referralCode: /hardik|yaritu/i },
      { remarks: /hardik|yaritu/i },
      { adminNotes: /hardik|yaritu/i }
    ]
  }).toArray();
  console.log(`Hardik / Yaritu submissions count: ${hardikOrYaritu.length}`);
  hardikOrYaritu.forEach(s => console.log(s.inquiryId, s.promoCode?.code, s.zoneName, s.payment?.amount, s.husbandName));

  // Check if there are exactly 21 submissions somewhere:
  // e.g. Hardik has 20 allocatedSeats? Let's check!
  console.log('Checking promo codes used by count:');
  const promoUsage = await octDb.collection('submission').aggregate([
    { $match: { 'promoCode.code': { $exists: true, $ne: null } } },
    { $group: { _id: '$promoCode.code', count: { $sum: 1 } } }
  ]).toArray();
  console.log('Promo usage breakdown:', promoUsage);

  await mongoose.disconnect();
}

findTeam100Submissions().catch(console.error);
