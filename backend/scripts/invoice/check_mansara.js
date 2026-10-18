import fs from 'fs';
import mongoose from 'mongoose';
import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');

async function checkMansara() {
  const envContent = fs.readFileSync('.env', 'utf-8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      process.env[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
    }
  }

  await mongoose.connect(process.env.PROD_MONGO_URI || process.env.MONGO_URI, { family: 4 });
  const octDb = mongoose.connection.useDb('ekdujekeliye_oct25');

  const payments = await octDb.collection('payments').find({
    $or: [
      { inquiryId: { $in: ['EKDL-HB-0693', 'EKDL-BL-161', 'EKDL-FL-169'] } },
      { customerPhone: '9913167879' }
    ]
  }).toArray();

  console.log('Mansaravipul Payments:');
  payments.forEach(p => console.log(p.inquiryId, 'Amount:', p.amount, 'Status:', p.status, 'PayId:', p.paymentId));

  const subs = await octDb.collection('submission').find({
    $or: [
      { inquiryId: { $in: ['EKDL-HB-0693', 'EKDL-BL-161', 'EKDL-FL-169'] } },
      { phoneNumber: '9913167879' }
    ]
  }).project({ inquiryId: 1, status: 1, zoneName: 1, 'payment.amount': 1, previousInquiryId: 1, upgradeHistory: 1 }).toArray();

  console.log('Mansaravipul Submissions:');
  subs.forEach(s => console.log(s.inquiryId, 'Status:', s.status, 'Zone:', s.zoneName, 'Amt:', s.payment?.amount, 'Prev:', s.previousInquiryId));

  await mongoose.disconnect();
}
checkMansara().catch(console.error);
