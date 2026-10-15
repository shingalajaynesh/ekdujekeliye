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
const conn = await mongoose.createConnection(baseUri, { family: 4 }).asPromise();
const priDb = conn.useDb('ekdujekeliye');
const octDb = conn.useDb('ekdujekeliye_oct25');

console.log('--- Checking priDb.submission for EKDL- ---');
const countEkdl = await priDb.collection('submission').countDocuments({ inquiryId: /^EKDL-/ });
console.log(`Submissions in priDb with inquiryId matching /^EKDL-/: ${countEkdl}`);

const sampleEkdl = await priDb.collection('submission').find({ inquiryId: /^EKDL-/ }).limit(5).toArray();
console.log('Sample EKDL in priDb:', sampleEkdl.map(s => ({
  inquiryId: s.inquiryId,
  programId: s.programId,
  programDate: s.programDate,
  programName: s.programName,
  names: `${s.husbandName} & ${s.wifeName}`,
  status: s.status,
  isDeleted: s.isDeleted
})));

// Check for EKDL-BL-001 specifically
const bl001 = await priDb.collection('submission').findOne({ inquiryId: 'EKDL-BL-001' });
console.log('\nEKDL-BL-001 in priDb:', bl001 ? {
  _id: bl001._id,
  inquiryId: bl001.inquiryId,
  names: `${bl001.husbandName} & ${bl001.wifeName}`,
  programId: bl001.programId,
  programDate: bl001.programDate
} : 'NOT FOUND');

// Also check in all other databases
const dbsToTest = ['ekdujekeliye_test', 'ekdujekeliye_test_oct25', 'divine_website_events'];
for (const dbName of dbsToTest) {
  const testDb = conn.useDb(dbName);
  const collections = await testDb.db.listCollections().toArray();
  for (const c of collections) {
    if (c.name.includes('sub')) {
      const cEkdl = await testDb.collection(c.name).countDocuments({ inquiryId: /^EKDL-/ });
      console.log(`db: ${dbName}, col: ${c.name} has ${cEkdl} EKDL- docs`);
    }
  }
}

await conn.close();
