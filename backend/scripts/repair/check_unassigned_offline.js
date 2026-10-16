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

  // Find all offline / cash registrations that are NOT attributed to Hardik Goti
  const unassignedOfflineOrCash = await oct25Sub.find({
    $and: [
      {
        $or: [
          { 'payment.provider': { $in: ['offline', 'cash', 'manual'] } },
          { paymentMode: 'cash' }
        ]
      },
      { team100ReferralCode: { $ne: 'HARDIK' } },
      { isDeleted: { $ne: true } }
    ]
  }).toArray();

  console.log(`Found ${unassignedOfflineOrCash.length} unassigned offline/cash registrations in oct25:`);
  for (const r of unassignedOfflineOrCash) {
    console.log(`  - ${r.inquiryId} | ${r.husbandName} & ${r.wifeName} ${r.surname} | Phone: ${r.phoneNumber} | Tier: ${r.zoneName} (₹${r.payment?.amount || r.zonePrice}) | Provider: ${r.payment?.provider} | Date: ${r.createdAt?.toISOString()}`);
  }

  await client.close();
}

run().catch(console.error);
