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
  const allVekariya = await oct25Sub.find({
    $or: [
      { surname: /vekariya/i },
      { husbandName: /vekariya/i },
      { wifeName: /vekariya/i }
    ]
  }).toArray();

  console.log(`Found ${allVekariya.length} attendees with surname/name Vekariya in 25 Oct Mega Seminar:`);
  for (const v of allVekariya) {
    console.log(`  - ${v.inquiryId} | ${v.husbandName} & ${v.wifeName} ${v.surname} | Phone: ${v.phoneNumber} | Tier: ${v.zoneName} (₹${v.payment?.amount}) | Provider: ${v.payment?.provider} | Status: ${v.status} | Date: ${v.createdAt?.toISOString?.()?.slice(0, 10)}`);
  }

  await client.close();
}

run().catch(console.error);
