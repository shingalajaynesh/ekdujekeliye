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
  const prodDb = client.db('ekdujekeliye');

  const guestSubs = await oct25Sub.find({
    $or: [
      { husbandName: /Respected Guest/i },
      { phoneNumber: '' },
      { phoneNumber: null }
    ]
  }).toArray();

  console.log(`Found ${guestSubs.length} submissions in oct25 with 'Respected Guest' or empty phone:`);
  for (const s of guestSubs) {
    // Check if whatsapp_messages has the real name and phone
    const wa = await prodDb.collection('whatsapp_messages').findOne({
      inquiryId: s.inquiryId,
      'templateParameters.customerName': { $exists: true, $ne: 'Respected Guest' }
    });
    console.log(`  ${s.inquiryId} | current: ${s.husbandName} & ${s.wifeName} (${s.phoneNumber}) | WA found: ${wa?.templateParameters?.customerName || 'NONE'} | Phone: ${wa?.recipientPhone || 'NONE'}`);
  }

  await client.close();
}

run().catch(console.error);
