import fs from 'fs';
import mongoose from 'mongoose';
import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');

async function auditUpgradedPairs() {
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

  console.log('=== CHECK 1: DUPLICATE PHONE NUMBERS AMONG APPROVED REGISTRATIONS ===');
  const duplicatePhones = await octDb.collection('submission').aggregate([
    { $match: { status: 'approved' } },
    {
      $group: {
        _id: '$phoneNumber',
        count: { $sum: 1 },
        records: {
          $push: {
            inquiryId: '$inquiryId',
            zoneName: '$zoneName',
            amount: '$payment.amount',
            previousInquiryId: '$previousInquiryId',
            createdAt: '$createdAt',
            names: { $concat: ['$husbandName', ' & ', '$wifeName'] }
          }
        }
      }
    },
    { $match: { count: { $gt: 1 } } }
  ]).toArray();

  console.log(`Found ${duplicatePhones.length} phone numbers with multiple approved registrations:`);
  for (const dp of duplicatePhones) {
    console.log(`\nPhone: ${dp._id} (Count: ${dp.count})`);
    dp.records.forEach(r => {
      console.log(`  - ${r.inquiryId} | ${r.zoneName} | ₹${r.amount} | Prev: ${r.previousInquiryId || 'none'} | Date: ${r.createdAt} | ${r.names}`);
    });
  }

  console.log('\n=== CHECK 2: ALL REGISTRATIONS WITH previousInquiryId NOT NULL ===');
  const withPrev = await octDb.collection('submission').find({
    status: 'approved',
    previousInquiryId: { $ne: null }
  }).project({
    inquiryId: 1,
    zoneName: 1,
    'payment.amount': 1,
    previousInquiryId: 1,
    phoneNumber: 1,
    husbandName: 1,
    wifeName: 1,
    upgradeHistory: 1
  }).toArray();

  console.log(`Found ${withPrev.length} approved registrations with previousInquiryId:`);
  for (const wp of withPrev) {
    // Check if the previousInquiryId exists in DB and what its status is
    const prevDoc = await octDb.collection('submission').findOne({ inquiryId: wp.previousInquiryId });
    console.log(`\nInquiry: ${wp.inquiryId} (${wp.zoneName}, ₹${wp.payment?.amount})`);
    console.log(`  PrevInquiryId: ${wp.previousInquiryId}`);
    if (prevDoc) {
      console.log(`  -> Prev Record Found: Status=${prevDoc.status}, Zone=${prevDoc.zoneName}, Amt=₹${prevDoc.payment?.amount}, Phone=${prevDoc.phoneNumber}`);
    } else {
      console.log(`  -> Prev Record NOT FOUND in submission collection`);
    }
    console.log(`  Upgrade History entries: ${wp.upgradeHistory?.length || 0}`);
  }

  console.log('\n=== CHECK 3: CHECK ALL RECORDS WHERE inquiryId APPEARS IN SOMEONE ELSE\'S previousInquiryId ===');
  const prevIds = withPrev.map(w => w.previousInquiryId).filter(Boolean);
  const oldRecordsThatAreApproved = await octDb.collection('submission').find({
    inquiryId: { $in: prevIds },
    status: 'approved'
  }).project({
    inquiryId: 1,
    status: 1,
    zoneName: 1,
    'payment.amount': 1,
    phoneNumber: 1
  }).toArray();

  console.log(`Old inquiry records that are STILL MARKED AS APPROVED: ${oldRecordsThatAreApproved.length}`);
  oldRecordsThatAreApproved.forEach(o => {
    console.log(`  - ${o.inquiryId}: Zone=${o.zoneName}, Amt=₹${o.payment?.amount}, Phone=${o.phoneNumber}`);
  });

  await mongoose.disconnect();
}

auditUpgradedPairs().catch(console.error);
