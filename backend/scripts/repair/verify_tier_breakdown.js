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

  const prodDoc576 = await client.db('ekdujekeliye_oct25').collection('submission').findOne({ inquiryId: 'EKDL-HB-0576' });
  const testHardik = await client.db('ekdujekeliye_test').collection('team100_members').findOne({ referralCode: 'HARDIK' });
  if (prodDoc576) {
    const clone = { ...prodDoc576 };
    delete clone._id;
    if (testHardik) clone.team100MemberId = testHardik._id;
    await client.db('ekdujekeliye_test_oct25').collection('submission').updateOne(
      { inquiryId: 'EKDL-HB-0576' },
      { $set: clone },
      { upsert: true }
    );
    console.log('✅ Synchronized all fields of EKDL-HB-0576 into ekdujekeliye_test_oct25');
  }

  await client.close();
}

run().catch(console.error);
