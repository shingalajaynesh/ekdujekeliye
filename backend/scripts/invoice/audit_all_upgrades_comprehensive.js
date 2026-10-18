import fs from 'fs';
import mongoose from 'mongoose';
import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');

async function comprehensiveAudit() {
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
  const priDb = mongoose.connection.useDb('ekdujekeliye');

  // Find all approved registrations that have upgradeHistory OR previousInquiryId OR multiple ledger payments
  const candidates = await octDb.collection('submission').find({
    status: 'approved',
    $or: [
      { upgradeHistory: { $exists: true, $not: { $size: 0 } } },
      { previousInquiryId: { $ne: null } },
      { 'payment.amount': { $in: [500, 1500, 2000, 3499, 4000] } }
    ]
  }).toArray();

  console.log(`Found ${candidates.length} candidate upgraded/special registrations.`);

  const results = [];

  for (const sub of candidates) {
    // 1. Fetch pass
    const pass = await priDb.collection('passes').findOne({
      $or: [
        { registrationId: sub._id },
        { registrationId: sub._id.toString() },
        { inquiryId: sub.inquiryId }
      ]
    });

    // 2. Fetch all ledger payments
    const ledgerPayments = await octDb.collection('payments').find({
      $or: [
        { inquiryId: sub.inquiryId },
        { inquiryId: sub.previousInquiryId || 'NON_EXISTENT' },
        { customerPhone: sub.phoneNumber }
      ]
    }).toArray();

    // Calculate total captured
    const capturedPayments = ledgerPayments.filter(p => p.status === 'captured');
    const totalCaptured = capturedPayments.reduce((s, p) => s + (p.amount || 0), 0);

    results.push({
      inquiryId: sub.inquiryId,
      previousInquiryId: sub.previousInquiryId,
      couple: `${sub.husbandName} & ${sub.wifeName}`,
      phone: sub.phoneNumber,
      currentZone: sub.zoneName,
      subPaymentAmount: sub.payment?.amount,
      totalCapturedInLedger: totalCaptured,
      paymentsCount: capturedPayments.length,
      upgradeHistoryCount: sub.upgradeHistory?.length || 0,
      passExists: !!pass,
      passInquiryId: pass?.inquiryId,
      passZone: pass?.zoneName,
      historySummary: (sub.upgradeHistory || []).map(h => `${h.fromZoneName} -> ${h.toZoneName} (delta: ₹${h.deltaAmount})`),
      capturedPaymentsDetail: capturedPayments.map(p => ({
        inquiryId: p.inquiryId,
        amount: p.amount,
        provider: p.provider,
        paymentId: p.paymentId || p.razorpayPaymentId
      }))
    });
  }

  console.log('\n--- AUDIT RESULTS FOR UPGRADED / SPECIAL REGISTRATIONS ---');
  console.log(JSON.stringify(results, null, 2));

  await mongoose.disconnect();
}

comprehensiveAudit().catch(console.error);
