import fs from 'fs';
import mongoose from 'mongoose';

const env = {};
fs.readFileSync('.env', 'utf-8').split('\n').forEach(l => {
  const [k, ...v] = l.trim().split('=');
  if (k && !k.startsWith('#')) env[k.trim()] = v.join('=').trim();
});

async function main() {
  const uri = env.PROD_MONGO_URI;
  const conn = await mongoose.createConnection(uri).asPromise();
  
  // List all databases
  const admin = conn.db.admin();
  const dbs = await admin.listDatabases();
  console.log('Databases:', dbs.databases.map(d => d.name));

  for (const dbInfo of dbs.databases) {
    if (dbInfo.name.startsWith('admin') || dbInfo.name.startsWith('local')) continue;
    const db = conn.useDb(dbInfo.name);
    const collections = await db.db.listCollections().toArray();
    console.log(`\nDB [${dbInfo.name}] collections:`, collections.map(c => c.name));

    // Let's search in submission / users / whatever
    for (const c of collections) {
      if (['submission', 'submissions', 'users', 'contacts', 'vvip', 'guests'].includes(c.name)) {
        const found = await db.collection(c.name).find({
          $or: [
            { husbandName: /sudani/i },
            { surname: /sudani/i },
            { name: /sudani/i },
            { husbandName: /zalavadiya/i },
            { surname: /zalavadiya/i }
          ]
        }).toArray();
        if (found.length > 0) {
          console.log(`Found in ${dbInfo.name}.${c.name}:`, found.map(f => `${f.inquiryId || f._id} | ${f.husbandName || f.name} ${f.surname || ''} | ${f.phoneNumber || f.phone}`));
        }
      }
    }
  }

  await conn.close();
}

main().catch(console.error);
