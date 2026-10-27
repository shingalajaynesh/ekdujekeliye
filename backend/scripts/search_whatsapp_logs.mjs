import fs from 'fs';
import mongoose from 'mongoose';

const env = {};
fs.readFileSync('.env', 'utf-8').split('\n').forEach(l => {
  const [k, ...v] = l.trim().split('=');
  if (k && !k.startsWith('#')) env[k.trim()] = v.join('=').trim();
});

async function main() {
  const conn = await mongoose.createConnection(env.PROD_MONGO_URI).asPromise();
  const octDb = conn.useDb('ekdujekeliye_oct25');
  const mainDb = conn.useDb('ekdujekeliye');

  console.log('Searching whatsapp_messages in mainDb and octDb...');
  const terms = ['sudani', 'zalavadiya', 'ashwin', 'ashvin', 'atul'];

  for (const term of terms) {
    const regex = new RegExp(term, 'i');
    const m1 = await octDb.collection('whatsapp_messages').find({
      $or: [{ recipient: regex }, { 'payload.parameters': regex }, { 'response.messages': regex }]
    }).toArray();
    console.log(`octDb term "${term}": ${m1.length}`);
    m1.forEach(msg => {
      console.log(`  [octDb] to: ${msg.recipient} | template: ${msg.templateName} | params: ${JSON.stringify(msg.parameters || msg.payload?.parameters || '')}`);
    });
  }

  // Also let's search staff_users, admin_users, partners, etc in all collections
  const collections = await mainDb.db.listCollections().toArray();
  for (const coll of collections) {
    const count = await mainDb.collection(coll.name).countDocuments();
    if (count > 0 && count < 500) {
      const docs = await mainDb.collection(coll.name).find({
        $or: [
          { name: /sudani/i },
          { name: /zalavadiya/i },
          { name: /ashvin/i },
          { name: /ashwin/i }
        ]
      }).toArray();
      if (docs.length > 0) {
        console.log(`Found in mainDb.${coll.name}:`, docs);
      }
    }
  }

  await conn.close();
}

main().catch(console.error);
