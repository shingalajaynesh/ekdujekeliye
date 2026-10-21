import fs from 'fs';
import mongoose from 'mongoose';

async function main() {
  const envContent = fs.readFileSync('.env', 'utf-8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      process.env[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
    }
  }

  await mongoose.connect(process.env.PROD_MONGO_URI || process.env.MONGO_URI);
  
  const dbs = ['ekdujekeliye_oct25', 'ekdujekeliye'];
  const phones = ['7984456651', '9924418177', '8511225021', '9157436323', '7990217618'];

  for (const dbName of dbs) {
    const rawDb = mongoose.connection.client.db(dbName);
    const cols = await rawDb.listCollections().toArray();
    console.log(`\n=================== DB: ${dbName} ===================`);
    for (const col of cols) {
      const c = rawDb.collection(col.name);
      for (const phone of phones) {
        const matches = await c.find({
          $or: [
            { phoneNumber: phone },
            { phone: phone },
            { customerPhone: phone },
            { 'husband.phone': phone },
            { 'wife.phone': phone },
            { rawPhone: phone }
          ]
        }).toArray();

        if (matches.length > 0) {
          console.log(`[${dbName}.${col.name}] Found ${matches.length} matches for phone ${phone}:`);
          matches.forEach(m => {
            console.log(`  -> ID: ${m._id} | Inquiry: ${m.inquiryId} | Status: ${m.status} | Tier: ${m.zoneName || m.tierName} | Amount: ${m.payment?.amount || m.amount} | Created: ${m.createdAt}`);
          });
        }
      }
    }
  }

  await mongoose.disconnect();
}

main().catch(console.error);
