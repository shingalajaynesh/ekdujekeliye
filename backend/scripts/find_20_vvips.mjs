import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

const envContent = fs.readFileSync('.env', 'utf-8');
const env = {};
envContent.split('\n').forEach(line => {
  const [k, ...v] = line.trim().split('=');
  if (k && !k.startsWith('#')) env[k.trim()] = v.join('=').trim();
});

async function main() {
  const uri = env.PROD_MONGO_URI || env.MONGO_URI;
  const conn = await mongoose.createConnection(uri).asPromise();
  const db = conn.useDb('ekdujekeliye_oct25');

  const terms = ['zalavadiya', 'ઝાલાવાડિયા', 'atul', 'અતુલ', 'sudani', 'સુદાણી', 'cheta', 'chheta', 'છેટા', 'velji', 'વેલજી', 'ashvin', 'અશ્વિન', 'v d', 'vd'];
  for (const term of terms) {
    const regex = new RegExp(term, 'i');
    const results = await db.collection('submission').find({
      $or: [
        { husbandName: regex },
        { surname: regex },
        { wifeName: regex },
        { trackingLinkName: regex },
        { freeSeatLinkName: regex },
        { vipLinkName: regex }
      ]
    }).toArray();
    console.log(`\n=== Term: "${term}" (${results.length} found) ===`);
    results.forEach(r => {
      console.log(`  [${r.inquiryId}] ${r.husbandName} ${r.surname || ''} | Phone: ${r.phoneNumber} | Gate: ${r.gate} | Cat: ${r.freeSeatType || r.passCategory || r.zoneName}`);
    });
  }

  // Also let's check other databases if any
  const adminDb = conn.useDb('admin');
  const dbs = await adminDb.admin().listDatabases();
  console.log('\nDatabases on cluster:', dbs.databases.map(d => d.name));

  // Also check if there is an invites or guests collection
  const allCollections = await db.db.listCollections().toArray();
  console.log('\nCollections in ekdujekeliye_oct25:', allCollections.map(c => c.name));

  for (const c of allCollections) {
    if (['vip', 'guest', 'invitation', 'attendee', 'member'].some(k => c.name.toLowerCase().includes(k))) {
      const docs = await db.collection(c.name).find({}).limit(10).toArray();
      console.log(`Collection ${c.name} has sample:`, docs.length);
    }
  }

  await conn.close();
}

main().catch(console.error);
