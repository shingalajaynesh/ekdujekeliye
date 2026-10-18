import fs from 'fs';
import mongoose from 'mongoose';
import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');

async function checkPassSync() {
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

  const approvedSubs = await octDb.collection('submission').find({ status: 'approved' }).toArray();
  console.log(`Checking ${approvedSubs.length} approved submissions for pass synchronization...`);

  let synced = 0;
  let mismatchedInquiry = 0;
  let missingPass = 0;
  const mismatches = [];

  for (const sub of approvedSubs) {
    const pass = await priDb.collection('passes').findOne({
      $or: [
        { registrationId: sub._id },
        { registrationId: sub._id.toString() },
        { inquiryId: sub.inquiryId }
      ]
    });

    if (!pass) {
      missingPass++;
      mismatches.push({
        type: 'MISSING_PASS',
        inquiryId: sub.inquiryId,
        zone: sub.zoneName,
        phone: sub.phoneNumber
      });
    } else if (pass.inquiryId !== sub.inquiryId) {
      mismatchedInquiry++;
      mismatches.push({
        type: 'MISMATCHED_INQUIRY',
        subInquiryId: sub.inquiryId,
        passInquiryId: pass.inquiryId,
        zone: sub.zoneName,
        passZone: pass.zoneName,
        phone: sub.phoneNumber,
        prevInquiryId: sub.previousInquiryId
      });
    } else {
      synced++;
    }
  }

  console.log(`\nRESULTS:`);
  console.log(`- Fully Synced: ${synced}`);
  console.log(`- Mismatched Inquiry ID in Pass: ${mismatchedInquiry}`);
  console.log(`- Missing Pass: ${missingPass}`);

  if (mismatches.length > 0) {
    console.log('\nMismatch details:');
    console.log(JSON.stringify(mismatches, null, 2));
  }

  await mongoose.disconnect();
}

checkPassSync().catch(console.error);
