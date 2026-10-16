import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { S3Client, ListObjectsV2Command } from '@aws-sdk/client-s3';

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

const baseUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
console.log('Connecting to Mongo URI host...');
const conn = await mongoose.createConnection(baseUri, { family: 4 }).asPromise();
console.log('Connected.');

const octDb = conn.useDb('ekdujekeliye_oct25');
const priDb = conn.useDb('ekdujekeliye');

// Check collections
const octCollections = await octDb.db.listCollections().toArray();
console.log('octDb collections:', octCollections.map(c => c.name));

const priCollections = await priDb.db.listCollections().toArray();
console.log('priDb collections:', priCollections.map(c => c.name));

// Check Events for 25 Oct
const octEvents = await octDb.collection('program').find({}).toArray();
console.log('\noctDb Events count:', octEvents.length);
octEvents.forEach(e => console.log(`  id: ${e.id}, slug: ${e.slug}, name: ${e.name}, date: ${e.date}`));

const priEvents = await priDb.collection('program').find({
  $or: [
    { date: /25-10-2026/i },
    { date: /2026-10-25/i },
    { slug: /25.*oct/i },
    { id: /25oct/i }
  ]
}).toArray();
console.log('\npriDb 25 Oct Events count:', priEvents.length);
priEvents.forEach(e => console.log(`  id: ${e.id}, slug: ${e.slug}, name: ${e.name}, date: ${e.date}`));

// Count registrations in octDb
const octTotal = await octDb.collection('submission').countDocuments({ isDeleted: { $ne: true } });
console.log(`\noctDb total non-deleted submissions: ${octTotal}`);

// Also check priDb for 25 Oct submissions
const pri25OctTotal = await priDb.collection('submission').countDocuments({
  isDeleted: { $ne: true },
  $or: [
    { programDate: '25-10-2026' },
    { programDate: '2026-10-25' },
    { programId: 'prog-25oct-mega-seminar-2026' },
    { programId: 'couple-seminar-25-october-2026' }
  ]
});
console.log(`priDb total 25 Oct submissions: ${pri25OctTotal}`);

await conn.close();
