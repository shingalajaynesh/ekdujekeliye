import fs from 'fs';
import mongoose from 'mongoose';
import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');

async function inspectFlOrigin() {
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

  const targetIds = [
    'EKDL-BL-113', 'EKDL-PL-139', 'EKDL-BL-114',
    'EKDL-WH-0393', 'EKDL-PL-143', 'EKDL-WH-0394',
    'EKDL-WH-0396', 'EKDL-HB-0729', 'EKDL-WH-0397',
    'EKDL-WH-0398', 'EKDL-WH-0400', 'EKDL-HB-0730'
  ];

  console.log(`Inspecting history for all ${targetIds.length} records...`);

  for (const id of targetIds) {
    const sub = await octDb.collection('submission').findOne({ inquiryId: id });
    if (!sub) {
      console.log(`[NOT FOUND] ${id}`);
      continue;
    }

    console.log('\n======================================================');
    console.log(`Inquiry ID: ${sub.inquiryId} | Current Zone: ${sub.zoneName} | Status: ${sub.status}`);
    console.log(`Couple: ${sub.husbandName} & ${sub.wifeName} | Phone: ${sub.phoneNumber}`);
    console.log(`Sub CreatedAt: ${sub.createdAt} | UpdatedAt: ${sub.updatedAt}`);
    console.log(`Upgrade History Count: ${sub.upgradeHistory?.length || 0}`);
    
    if (sub.upgradeHistory && sub.upgradeHistory.length > 0) {
      sub.upgradeHistory.forEach((h, idx) => {
        console.log(`  --- Upgrade Entry #${idx + 1} ---`);
        console.log(`    Date:      ${h.upgradedAt}`);
        console.log(`    From:      ${h.fromZoneName} (${h.oldInquiryId || 'same'})`);
        console.log(`    To:        ${h.toZoneName} (${h.newInquiryId || 'same'})`);
        console.log(`    Delta:     ₹${h.deltaAmount}`);
        console.log(`    Provider:  ${h.provider}`);
        console.log(`    PaymentId: ${h.paymentId}`);
        console.log(`    OrderId:   ${h.orderId}`);
        console.log(`    AdminId:   ${h.adminId}`);
        console.log(`    Notes:     ${h.adminNotes}`);
      });
    }

    // Also check passes collection
    const pass = await priDb.collection('passes').findOne({ registrationId: sub._id });
    console.log(`Pass in passes collection:`);
    console.log(`  passId: ${pass?.passId} | inquiryId: ${pass?.inquiryId} | createdAt: ${pass?.createdAt} | updatedAt: ${pass?.updatedAt}`);
  }

  await mongoose.disconnect();
}

inspectFlOrigin().catch(console.error);
