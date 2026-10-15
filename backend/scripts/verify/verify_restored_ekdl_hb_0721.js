import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// Parse env
const candidatePaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), 'backend', '.env')
];
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf-8');
    envContent.split('\n').forEach(line => {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
        const idx = trimmed.indexOf('=');
        const key = trimmed.substring(0, idx).trim();
        const val = trimmed.substring(idx + 1).trim();
        if (!process.env[key]) process.env[key] = val;
      }
    });
    break;
  }
}

const baseUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
await mongoose.connect(baseUri, { family: 4 });

const { getOct25Database } = await import('../../src/db/megaEventDb.js');
const { Pass } = await import('../../src/models/Pass.js');

console.log('=== VERIFYING VIA APPLICATION LAYER ===\n');

// 1. Admin Query Test (simulating Admin Submissions list search for EKDL-HB-0721)
console.log('[1] Testing Admin Registration Query...');
const octRegModel = getOct25Database('ekdujekeliye_oct25').Registration;
const adminFound = await octRegModel.findOne({
  inquiryId: 'EKDL-HB-0721',
  isDeleted: { $ne: true }
}).lean();

if (adminFound) {
  console.log('✅ Admin Query MATCH:');
  console.log(`   _id:        ${adminFound._id}`);
  console.log(`   inquiryId:  ${adminFound.inquiryId}`);
  console.log(`   Names:      ${adminFound.husbandName} & ${adminFound.wifeName}`);
  console.log(`   Phone:      ${adminFound.phoneNumber}`);
  console.log(`   Zone:       ${adminFound.zoneName} (₹${adminFound.zonePrice})`);
  console.log(`   Status:     ${adminFound.status}`);
  console.log(`   Payment:    ${adminFound.payment?.status} (${adminFound.payment?.provider})`);
} else {
  console.error('❌ Admin Query FAILED');
}

// 2. Pass Linkage Test (simulating Door Scanner Lookup)
console.log('\n[2] Testing Scanner / Check-in Linkage...');
const passDoc = await Pass.findOne({ inquiryId: 'EKDL-HB-0721' }).lean();
if (passDoc) {
  console.log('✅ Pass Found in passes collection:');
  console.log(`   Pass ID:    ${passDoc.passId}`);
  console.log(`   Status:     ${passDoc.status}`);
  console.log(`   Scanned:    ${passDoc.scanCount > 0 ? 'YES' : 'NO (Ready for entry)'}`);
  console.log(`   RegId Match: ${passDoc.registrationId.toString() === adminFound?._id?.toString()}`);
} else {
  console.error('❌ Pass not found');
}

await mongoose.disconnect();
console.log('\n=== VERIFICATION COMPLETE ===');
