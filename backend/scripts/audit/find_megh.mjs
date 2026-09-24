import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

const candidatePaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), 'backend', '.env')
];
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    fs.readFileSync(envPath, 'utf-8').split('\n').forEach((line) => {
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

const mongoUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
const conn = await mongoose.createConnection(mongoUri, { family: 4 }).asPromise();
const octDb = conn.useDb('ekdujekeliye_oct25');
const priDb = conn.useDb('ekdujekeliye');

for (const [name, db] of [['oct25', octDb], ['primary', priDb]]) {
  for (const collName of ['registrations', 'submission', 'payments']) {
    const res = await db.collection(collName).find({
      $or: [
        { 'partner1.email': { $regex: /megh/i } },
        { 'partner2.email': { $regex: /megh/i } },
        { 'contact.email': { $regex: /megh/i } },
        { 'husband.email': { $regex: /megh/i } },
        { 'wife.email': { $regex: /megh/i } },
        { email: { $regex: /megh/i } },
        { 'rawResponse.email': { $regex: /megh/i } },
        { 'rawResponse.notes.email': { $regex: /megh/i } }
      ]
    }).toArray();
    if (res.length) console.log(`${name}.${collName} matches for megh:`, res.map(r => r.inquiryId || r._id || r.paymentId));
  }
}

// Also check all pending registrations in oct25 for Beloved tier
const pendingBeloved = await octDb.collection('submission').find({
  status: 'pending',
  $or: [{ zoneName: 'Beloved' }, { zonePrice: 3499 }]
}).toArray();
console.log('Pending Beloved registrations in oct25:', pendingBeloved.map(p => ({
  inquiryId: p.inquiryId,
  names: `${p.husbandName} & ${p.wifeName} ${p.surname}`,
  phones: [p.phoneNumber, p.husband?.phone, p.wife?.phone],
  createdAt: p.createdAt
})));

await conn.close();
