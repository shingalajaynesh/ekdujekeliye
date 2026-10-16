import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// Load .env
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

const report = JSON.parse(fs.readFileSync('backend/scripts/audit/oct25_photo_matches.json', 'utf8'));
const stillMissingIds = report.stillMissing;

const baseUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
const conn = await mongoose.createConnection(baseUri, { family: 4 }).asPromise();
const octDb = conn.useDb('ekdujekeliye_oct25');
const priDb = conn.useDb('ekdujekeliye');

const stillMissingDocs = await octDb.collection('submission').find({ inquiryId: { $in: stillMissingIds } }).toArray();

console.log(`Analyzing ${stillMissingDocs.length} still missing records:`);
const statusBreakdown = {};
let withCloudinary = 0;
let withDrive = 0;
let withAnyPhotoField = 0;

for (const d of stillMissingDocs) {
  statusBreakdown[d.status] = (statusBreakdown[d.status] || 0) + 1;
  if (d.couplePhoto && !d.couplePhoto.includes('sample_couple')) {
    withAnyPhotoField++;
    console.log(`  Found custom couplePhoto on ${d.inquiryId}: ${d.couplePhoto}`);
  }
}

console.log('Status breakdown for 113 missing:', statusBreakdown);
console.log(`With non-sample couplePhoto: ${withAnyPhotoField}`);

// Check if any of these 113 have archives in media_archives
const archives = await priDb.collection('media_archives').find({
  registrationId: { $in: stillMissingIds }
}).toArray();
console.log(`Found ${archives.length} archives in priDb for these 113.`);

// Check first 10 of these 113 to see when they were created and who they are
console.log('\nSample of the 113 still missing records:');
stillMissingDocs.slice(0, 10).forEach(d => {
  console.log(`- ${d.inquiryId} | ${d.husbandName} & ${d.wifeName} | Status: ${d.status} | Created: ${d.createdAt} | Phone: ${d.phoneNumber}`);
});

await conn.close();
