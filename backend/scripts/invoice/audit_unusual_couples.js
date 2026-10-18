import fs from 'fs';
import mongoose from 'mongoose';
import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');

async function checkUnusual() {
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

  const unusualDocs = await octDb.collection('submission').find({
    status: 'approved',
    $or: [
      { zoneName: /Warm Hug/i, 'payment.amount': { $ne: 1499 } },
      { zoneName: /Pure Love/i, 'payment.amount': { $ne: 2999 } },
      { zoneName: /Forever Love/i, 'payment.amount': { $ne: 4999 } }
    ]
  }).toArray();

  console.log(`Found ${unusualDocs.length} unusual amount documents:`);

  for (const doc of unusualDocs) {
    const ledger = await octDb.collection('payments').find({
      $or: [
        { inquiryId: doc.inquiryId },
        { customerPhone: doc.phoneNumber },
        { registrationId: doc._id }
      ]
    }).toArray();

    const relatedSubs = await octDb.collection('submission').find({
      phoneNumber: doc.phoneNumber
    }).project({ inquiryId: 1, status: 1, zoneName: 1, 'payment.amount': 1, 'payment.status': 1, createdAt: 1 }).toArray();

    console.log('\n==================================================');
    console.log(`Inquiry: ${doc.inquiryId} | Zone: ${doc.zoneName} | Sub Payment Amount: ₹${doc.payment?.amount}`);
    console.log(`Couple: ${doc.husbandName} & ${doc.wifeName} | Phone: ${doc.phoneNumber}`);
    console.log(`PreviousInquiryId: ${doc.previousInquiryId || 'NONE'}`);
    console.log(`UpgradeHistory:`, JSON.stringify(doc.upgradeHistory || []));
    console.log(`Related Submissions (${relatedSubs.length}):`);
    relatedSubs.forEach(r => {
      console.log(`  * ${r.inquiryId} - ${r.status} - ${r.zoneName} - ₹${r.payment?.amount} (Created: ${r.createdAt})`);
    });
    console.log(`Ledger Payments (${ledger.length}):`);
    ledger.forEach(l => {
      console.log(`  * Ledger [${l.status}]: ₹${l.amount} (Provider: ${l.provider}, PayId: ${l.paymentId || l.razorpayPaymentId}, OrderId: ${l.orderId || l.razorpayOrderId})`);
    });
    const totalPaid = ledger.filter(l => l.status === 'captured').reduce((s, l) => s + l.amount, 0);
    console.log(`>>> TOTAL CAPTURED IN LEDGER: ₹${totalPaid}`);
  }

  await mongoose.disconnect();
}

checkUnusual().catch(console.error);
