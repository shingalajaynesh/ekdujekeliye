import { MongoClient } from 'mongodb';
import fs from 'fs';

const envPath = fs.existsSync('backend/.env') ? 'backend/.env' : (fs.existsSync('.env') ? '.env' : '../backend/.env');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf-8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      const key = trimmed.slice(0, idx).trim();
      const val = trimmed.slice(idx + 1).trim();
      process.env[key] = val;
    }
  }
}

async function run() {
  const uri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
  const client = new MongoClient(uri);
  await client.connect();

  const prodDb = client.db('ekdujekeliye');
  const pass = await prodDb.collection('passes').findOne({ inquiryId: 'EKDL-HB-0525' });
  console.log('Pass in prod:', JSON.stringify(pass, null, 2));

  const wa = await prodDb.collection('whatsapp_messages').find({ inquiryId: 'EKDL-HB-0525' }).toArray();
  console.log('WhatsApp messages in prod:', wa.length, wa);

  const conv = await prodDb.collection('whatsapp_conversations').find({ inquiryId: 'EKDL-HB-0525' }).toArray();
  console.log('WhatsApp conversations in prod:', conv.length, conv);

  const audit = await prodDb.collection('audit_logs').find({
    $or: [{ inquiryId: 'EKDL-HB-0525' }, { target: /0525/ }, { details: /0525/ }]
  }).toArray();
  console.log('Audit logs in prod:', audit.length, audit);

  // Check all collections for ANY document with string "EKDL-HB-0525"
  console.log('\nSearching all collections in ekdujekeliye & ekdujekeliye_oct25...');
  for (const dbName of ['ekdujekeliye', 'ekdujekeliye_oct25']) {
    const db = client.db(dbName);
    const cols = await db.listCollections().toArray();
    for (const c of cols) {
      const matches = await db.collection(c.name).find({
        $or: [
          { inquiryId: 'EKDL-HB-0525' },
          { passId: pass?.passId }
        ]
      }).toArray();
      if (matches.length > 0) {
        console.log(`Found in ${dbName}.${c.name}: ${matches.length} docs`);
      }
    }
  }

  // Also check if any CSV or backup files mention EKDL-HB-0525
  await client.close();
}

run().catch(console.error);
