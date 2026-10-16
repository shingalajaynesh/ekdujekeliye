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

  const oct25Sub = client.db('ekdujekeliye_oct25').collection('submission');
  const chintan = await oct25Sub.findOne({
    $or: [
      { inquiryId: 'EKDL-HB-0576' },
      { phoneNumber: /910651268/ },
      { husbandName: /chintan/i, surname: /saliya/i }
    ]
  });

  console.log('--- Chintan Saliya in ekdujekeliye_oct25 ---');
  console.log(JSON.stringify(chintan, null, 2));

  const prodDb = client.db('ekdujekeliye');
  const wa = await prodDb.collection('whatsapp_messages').find({
    $or: [
      { inquiryId: 'EKDL-HB-0576' },
      { recipientPhone: /910651268/ }
    ]
  }).toArray();
  console.log('\n--- WhatsApp messages ---');
  for (const w of wa) {
    console.log(w.messageType, w.templateName, w.createdAt, w.status, w.templateParameters);
  }

  // Check audit logs
  const audit = await prodDb.collection('audit_logs').find({
    $or: [
      { inquiryId: 'EKDL-HB-0576' },
      { details: /saliya|910651268/i }
    ]
  }).toArray();
  console.log('\n--- Audit logs ---', audit.length);
  audit.forEach(a => console.log(a.action, a.target, a.createdAt, a.details));

  await client.close();
}

run().catch(console.error);
