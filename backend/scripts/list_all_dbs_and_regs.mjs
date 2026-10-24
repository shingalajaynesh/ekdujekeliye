import fs from 'fs';
import mongoose from 'mongoose';

const env = {};
fs.readFileSync('.env', 'utf-8').split('\n').forEach(l => {
  const [k, ...v] = l.trim().split('=');
  if (k && !k.startsWith('#')) env[k.trim()] = v.join('=').trim();
});

const uri = env.PROD_MONGO_URI || env.MONGO_URI;
console.log('Connecting to URI (masked):', uri ? uri.replace(/:([^:@]+)@/, ':****@') : 'NONE');
const conn = await mongoose.createConnection(uri, { family: 4 }).asPromise();
const admin = conn.db.admin();
const dbs = await admin.listDatabases();
console.log('Available databases:');
for (const d of dbs.databases) {
  console.log(`- ${d.name} (${Math.round(d.sizeOnDisk / 1024 / 1024)} MB)`);
  if (d.name.includes('local') || d.name.includes('admin')) continue;
  const db = conn.useDb(d.name);
  const rawDb = db.db;
  const collections = await rawDb.listCollections().toArray();
  const cNames = collections.map(c => c.name);
  if (cNames.includes('registrations') || cNames.includes('events')) {
    const regCount = cNames.includes('registrations') ? await db.collection('registrations').countDocuments() : 0;
    const evCount = cNames.includes('events') ? await db.collection('events').countDocuments() : 0;
    const freeCount = cNames.includes('free_seat_links') ? await db.collection('free_seat_links').countDocuments() : 0;
    console.log(`    events: ${evCount}, registrations: ${regCount}, free_seat_links: ${freeCount}`);
  }
}
await conn.close();
