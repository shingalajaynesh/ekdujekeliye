import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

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

for (const dbName of ['ekdujekeliye', 'ekdujekeliye_oct25']) {
  const db = conn.useDb(dbName);
  const cols = await db.listCollections();
  console.log(`\n=================== ${dbName} ===================`);
  for (const c of cols) {
    if (c.name.includes('program') || c.name.includes('event') || c.name.includes('card')) {
      const docs = await db.collection(c.name).find({}).toArray();
      console.log(`Collection: ${c.name} (${docs.length} docs)`);
      docs.forEach(d => {
        console.log('  -', {
          _id: d._id,
          id: d.id,
          name: d.name,
          title: d.title,
          date: d.date,
          status: d.status,
          city: d.city,
          venue: d.venue
        });
      });
    }
  }
}

await conn.close();
