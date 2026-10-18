import fs from 'fs';
import mongoose from 'mongoose';
import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');

async function fastCheckPassSync() {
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

  console.log('Fetching all approved submissions...');
  const approvedSubs = await octDb.collection('submission').find({ status: 'approved' }).project({
    _id: 1,
    inquiryId: 1,
    zoneName: 1,
    phoneNumber: 1,
    previousInquiryId: 1,
    'payment.amount': 1
  }).toArray();

  const subIds = approvedSubs.map(s => s._id);
  const subInquiryIds = approvedSubs.map(s => s.inquiryId);

  console.log('Fetching passes in batch...');
  const passes = await priDb.collection('passes').find({
    $or: [
      { registrationId: { $in: subIds } },
      { inquiryId: { $in: subInquiryIds } }
    ]
  }).toArray();

  const passByRegId = new Map();
  const passByInqId = new Map();
  for (const p of passes) {
    if (p.registrationId) passByRegId.set(p.registrationId.toString(), p);
    if (p.inquiryId) passByInqId.set(p.inquiryId, p);
  }

  let fullySynced = 0;
  let mismatched = [];
  let missing = [];

  for (const sub of approvedSubs) {
    const pass = passByRegId.get(sub._id.toString()) || passByInqId.get(sub.inquiryId);
    if (!pass) {
      missing.push({ inquiryId: sub.inquiryId, zone: sub.zoneName });
    } else if (pass.inquiryId !== sub.inquiryId) {
      mismatched.push({
        subInquiryId: sub.inquiryId,
        passInquiryId: pass.inquiryId,
        subZone: sub.zoneName,
        passZone: pass.zoneName,
        phone: sub.phoneNumber,
        prevInquiryId: sub.previousInquiryId
      });
    } else {
      fullySynced++;
    }
  }

  console.log('\n========================================');
  console.log(`TOTAL APPROVED SUBMISSIONS: ${approvedSubs.length}`);
  console.log(`FULLY SYNCED PASSES:        ${fullySynced}`);
  console.log(`MISMATCHED INQUIRY IN PASS: ${mismatched.length}`);
  console.log(`MISSING PASSES:             ${missing.length}`);
  console.log('========================================');

  if (mismatched.length > 0) {
    console.log('\n--- MISMATCHED PASSES DETAILS ---');
    console.log(JSON.stringify(mismatched, null, 2));
  }
  if (missing.length > 0) {
    console.log('\n--- MISSING PASSES DETAILS ---');
    console.log(JSON.stringify(missing, null, 2));
  }

  await mongoose.disconnect();
}

fastCheckPassSync().catch(console.error);
