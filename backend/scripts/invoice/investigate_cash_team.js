import fs from 'fs';
import mongoose from 'mongoose';

async function investigateCashAndTeam() {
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

  // 1. Search for 'team' or '100' or 'cash' in all string fields
  console.log('--- 1. Searching for team / team 100 / cash ---');
  const cashRegs = await octDb.collection('submission').find({
    $or: [
      { paymentMethod: { $regex: /cash/i } },
      { 'payment.method': { $regex: /cash/i } },
      { remarks: { $regex: /cash/i } },
      { adminNotes: { $regex: /cash/i } },
      { notes: { $regex: /cash/i } },
      { source: { $regex: /cash|team/i } },
      { 'payment.utr': { $regex: /cash/i } },
      { team: { $exists: true } },
      { teamName: { $exists: true } },
      { couponCode: { $regex: /team|100/i } }
    ]
  }).toArray();

  console.log(`Found ${cashRegs.length} records matching cash/team regex:`);
  for (const r of cashRegs.slice(0, 10)) {
    console.log({
      inquiryId: r.inquiryId,
      status: r.status,
      paymentMethod: r.paymentMethod,
      payMethod: r.payment?.method,
      payStatus: r.payment?.status,
      remarks: r.remarks,
      adminNotes: r.adminNotes,
      source: r.source,
      amount: r.payment?.amount
    });
  }

  // 2. Search for any field containing 'team 100' or 'team100' or '100'
  const team100 = await octDb.collection('submission').find({
    $or: [
      { remarks: { $regex: /team\s*100/i } },
      { notes: { $regex: /team\s*100/i } },
      { adminNotes: { $regex: /team\s*100/i } },
      { source: { $regex: /team\s*100/i } },
      { 'husbandName': { $regex: /team/i } },
      { 'wifeName': { $regex: /team/i } }
    ]
  }).toArray();
  console.log(`Found ${team100.length} records with 'team 100':`);
  team100.forEach(r => console.log(r.inquiryId, r.husbandName, r.remarks, r.adminNotes, r.source));

  // 3. Search for 21 registrations in cash or 21 cash payments
  // Let's check payment providers or methods:
  const paymentMethods = await octDb.collection('submission').distinct('payment.method');
  console.log('Distinct payment.method:', paymentMethods);

  const topLevelPaymentMethods = await octDb.collection('submission').distinct('paymentMethod');
  console.log('Distinct top-level paymentMethod:', topLevelPaymentMethods);

  const paymentGateways = await octDb.collection('submission').distinct('payment.gateway');
  console.log('Distinct payment.gateway:', paymentGateways);

  // 4. Also check main database ekdujekeliye
  const mainDb = mongoose.connection.useDb('ekdujekeliye');
  const mainCash = await mainDb.collection('registrations').find({
    eventId: 'prog-25oct-mega-seminar-2026',
    $or: [
      { paymentMethod: { $regex: /cash/i } },
      { 'payment.method': { $regex: /cash/i } }
    ]
  }).count();
  console.log('Main DB registrations with cash for 25oct event:', mainCash);

  await mongoose.disconnect();
}

investigateCashAndTeam().catch(console.error);
