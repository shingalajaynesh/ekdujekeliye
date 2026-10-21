import fs from 'fs';
import mongoose from 'mongoose';

async function main() {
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

  const outlierIds = [
    'EKDL-WH-0319',
    'EKDL-WH-0280',
    'EKDL-FL-068',
    'EKDL-FL-169',
    'EKDL-FL-107',
    'EKDL-PL-137',
    'EKDL-WH-0029'
  ];

  for (const inquiryId of outlierIds) {
    console.log('========================================================================');
    console.log(`INVESTIGATING: ${inquiryId}`);
    console.log('========================================================================');
    const doc = await octDb.collection('submission').findOne({ inquiryId });
    if (!doc) {
      console.log('Document not found!');
      continue;
    }

    console.log(`Couple       : ${doc.husbandName} & ${doc.wifeName}`);
    console.log(`Phone        : ${doc.phoneNumber}`);
    console.log(`Zone / Tier  : ${doc.zoneName} (zonePrice: ₹${doc.zonePrice})`);
    console.log(`Payment Obj  :`, JSON.stringify(doc.payment, null, 2));
    console.log(`UpgradeHist  :`, JSON.stringify(doc.upgradeHistory, null, 2));
    console.log(`PrevInquiryId:`, doc.previousInquiryId);
    console.log(`UpgradedFrom :`, doc.upgradedFrom);
    console.log(`AdminNotes   :`, doc.adminNotes || doc.notes);
    console.log(`Invoice      :`, JSON.stringify(doc.invoice, null, 2));

    // Look for all records in submission with this phone number
    const allByPhone = await octDb.collection('submission').find({
      phoneNumber: doc.phoneNumber
    }).project({
      inquiryId: 1,
      status: 1,
      zoneName: 1,
      zonePrice: 1,
      'payment.amount': 1,
      'payment.status': 1,
      'payment.paymentId': 1,
      previousInquiryId: 1,
      createdAt: 1
    }).toArray();
    console.log(`All submissions with phone ${doc.phoneNumber} (${allByPhone.length} found):`);
    allByPhone.forEach(p => {
      console.log(`  -> ${p.inquiryId} | Status: ${p.status} | Tier: ${p.zoneName} | Amt: ₹${p.payment?.amount} | Created: ${p.createdAt}`);
    });

    // Look for all payments in payments collection
    const payments = await octDb.collection('payments').find({
      $or: [
        { inquiryId },
        { customerPhone: doc.phoneNumber },
        { registrationId: doc._id }
      ]
    }).toArray();
    console.log(`Payments in 'payments' collection (${payments.length} found):`);
    payments.forEach(p => {
      console.log(`  -> Amt: ₹${p.amount} | Status: ${p.status} | Method: ${p.method || p.provider} | Order: ${p.orderId} | PayId: ${p.paymentId || p.razorpayPaymentId}`);
    });
  }

  await mongoose.disconnect();
}

main().catch(console.error);
