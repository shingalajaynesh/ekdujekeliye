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

const passes = await priDb.collection('passes').find({
  $or: [
    { eventId: 'prog-25oct-mega-seminar-2026' },
    { eventId: 'couple-seminar-25-october-2026' }
  ],
  status: { $ne: 'CANCELLED' }
}).toArray();

const inqMap = new Map();
const duplicates = [];

passes.forEach(p => {
  if (inqMap.has(p.inquiryId)) {
    duplicates.push({
      inquiryId: p.inquiryId,
      firstPass: inqMap.get(p.inquiryId),
      secondPass: p
    });
  } else {
    inqMap.set(p.inquiryId, p);
  }
});

console.log(`Total passes: ${passes.length}`);
console.log(`Unique inquiryIds: ${inqMap.size}`);
console.log(`Duplicate inquiryIds found: ${duplicates.length}`);
duplicates.forEach(d => {
  console.log(`- Duplicate ${d.inquiryId}:`);
  console.log(`  Pass 1: ${d.firstPass.passId} | RegId: ${d.firstPass.registrationId} | Issued: ${d.firstPass.issuedAt}`);
  console.log(`  Pass 2: ${d.secondPass.passId} | RegId: ${d.secondPass.registrationId} | Issued: ${d.secondPass.issuedAt}`);
});

await conn.close();
