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

  console.log('Searching for Chirag Goti (8401186713, 7041776785)...');

  for (const dbName of ['ekdujekeliye_oct25', 'ekdujekeliye', 'ekdujekeliye_test_oct25', 'ekdujekeliye_test']) {
    const db = client.db(dbName);
    const results = await db.collection('submission').find({
      $or: [
        { phoneNumber: /8401186713|7041776785/ },
        { 'husband.phone': /8401186713|7041776785/ },
        { 'wife.phone': /8401186713|7041776785/ },
        { 'husband.email': /gotichirag2011/i },
        { 'wife.email': /gotichirag2011/i },
        { husbandName: /chirag/i, surname: /goti/i }
      ]
    }).toArray();

    console.log(`${dbName} matches: ${results.length}`);
    for (const r of results) {
      console.log('  ->', r.inquiryId, r.husbandName, r.wifeName, r.surname, r.phoneNumber, r.zoneName, r.payment?.amount, r.status);
    }
  }

  await client.close();
}

run().catch(console.error);
