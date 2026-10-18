import fs from 'fs';
import mongoose from 'mongoose';
import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');

async function auditUpgradesAndAmounts() {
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

  console.log('=== 1. ALL APPROVED SUBMISSIONS BY ZONE AND AMOUNT ===');
  const groupStats = await octDb.collection('submission').aggregate([
    { $match: { status: 'approved' } },
    {
      $group: {
        _id: { zoneName: '$zoneName', amount: '$payment.amount' },
        count: { $sum: 1 },
        hasUpgradeHistory: {
          $sum: {
            $cond: [
              { $gt: [{ $size: { $ifNull: ['$upgradeHistory', []] } }, 0] },
              1,
              0
            ]
          }
        },
        hasPrevInquiryId: {
          $sum: {
            $cond: [
              { $ifNull: ['$previousInquiryId', false] },
              1,
              0
            ]
          }
        },
        sampleIds: { $push: '$inquiryId' }
      }
    },
    { $sort: { '_id.zoneName': 1, '_id.amount': 1 } }
  ]).toArray();

  for (const g of groupStats) {
    console.log(JSON.stringify({
      zone: g._id.zoneName,
      amount: g._id.amount,
      count: g.count,
      withUpgradeHistory: g.hasUpgradeHistory,
      withPrevInquiryId: g.hasPrevInquiryId,
      sampleIds: g.sampleIds.slice(0, 3)
    }));
  }

  console.log('\n=== 2. DETAILED INSPECTION OF NON-STANDARD AMOUNT SAMPLES ===');
  // Examine samples of Warm Hug with 500, Pure Love with 1500, Forever Love with 2000, 3499, 4000
  const unusualDocs = await octDb.collection('submission').find({
    status: 'approved',
    $or: [
      { zoneName: /Warm Hug/i, 'payment.amount': 500 },
      { zoneName: /Pure Love/i, 'payment.amount': { $lt: 2999 } },
      { zoneName: /Forever Love/i, 'payment.amount': { $lt: 4999 } }
    ]
  }).toArray();

  console.log(`Found ${unusualDocs.length} unusual amount documents.`);
  for (const doc of unusualDocs) {
    // Check ledger payments for this inquiryId or phone
    const ledgerPayments = await octDb.collection('payments').find({
      $or: [
        { inquiryId: doc.inquiryId },
        { customerPhone: doc.phoneNumber },
        { registrationId: doc._id }
      ]
    }).toArray();

    // Check if there are other submissions with the same phone or previousInquiryId
    const relatedSubs = await octDb.collection('submission').find({
      $or: [
        { phoneNumber: doc.phoneNumber },
        { previousInquiryId: doc.inquiryId },
        { inquiryId: doc.previousInquiryId || 'NON_EXISTENT' }
      ]
    }).project({
      inquiryId: 1,
      status: 1,
      zoneName: 1,
      'payment.amount': 1,
      'payment.status': 1,
      previousInquiryId: 1,
      createdAt: 1
    }).toArray();

    console.log('\n--------------------------------------------------');
    console.log(`Inquiry: ${doc.inquiryId} | Zone: ${doc.zoneName} | Payment Amount: ${doc.payment?.amount}`);
    console.log(`Couple: ${doc.husbandName} & ${doc.wifeName} | Phone: ${doc.phoneNumber}`);
    console.log(`PreviousInquiryId: ${doc.previousInquiryId || 'NONE'}`);
    console.log(`UpgradeHistory:`, JSON.stringify(doc.upgradeHistory, null, 2));
    console.log(`Related submissions count: ${relatedSubs.length}`);
    for (const rs of relatedSubs) {
      console.log(`  -> Sub ${rs.inquiryId}: status=${rs.status}, zone=${rs.zoneName}, amt=${rs.payment?.amount}, prev=${rs.previousInquiryId}`);
    }
    console.log(`Ledger payments count: ${ledgerPayments.length}`);
    for (const lp of ledgerPayments) {
      console.log(`  -> Ledger: id=${lp._id}, inq=${lp.inquiryId}, amt=${lp.amount}, status=${lp.status}, notes=${lp.notes || ''}`);
    }
  }

  console.log('\n=== 3. ALL RECORDS WITH upgradeHistory > 0 ===');
  const allUpgraded = await octDb.collection('submission').find({
    status: 'approved',
    upgradeHistory: { $exists: true, $not: { $size: 0 } }
  }).project({
    inquiryId: 1,
    zoneName: 1,
    'payment.amount': 1,
    previousInquiryId: 1,
    upgradeHistory: 1
  }).toArray();
  console.log(`Total approved records with upgradeHistory: ${allUpgraded.length}`);
  for (const u of allUpgraded) {
    console.log(`Inquiry: ${u.inquiryId}, Zone: ${u.zoneName}, SubAmount: ${u.payment?.amount}, PrevInq: ${u.previousInquiryId}`);
    console.log(`  History:`, JSON.stringify(u.upgradeHistory));
  }

  await mongoose.disconnect();
}

auditUpgradesAndAmounts().catch(console.error);
