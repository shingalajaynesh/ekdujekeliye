import { MongoClient, ObjectId } from 'mongodb';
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

  console.log('--- Checking ALL documents with ANY team100 field or ambassador name in oct25 ---');
  const oct25Sub = client.db('ekdujekeliye_oct25').collection('submission');

  const allTeam100InOct25 = await oct25Sub.find({
    $or: [
      { team100MemberId: { $exists: true, $ne: null } },
      { team100MemberName: { $exists: true, $ne: null } },
      { team100ReferralCode: { $exists: true, $ne: null } }
    ]
  }, {
    projection: { inquiryId: 1, husbandName: 1, wifeName: 1, surname: 1, phoneNumber: 1, team100MemberId: 1, team100MemberName: 1, team100ReferralCode: 1, promoCode: 1, payment: 1 }
  }).toArray();

  console.log(`Found ${allTeam100InOct25.length} docs with ANY team100 fields in ekdujekeliye_oct25:`);
  for (const d of allTeam100InOct25) {
    console.log(`  ${d.inquiryId} | ${d.husbandName} & ${d.wifeName} ${d.surname} | Ref: ${d.team100ReferralCode} | AmbName: ${d.team100MemberName} | Promo: ${d.promoCode?.code || '-'}`);
  }

  // Check in primary database ekdujekeliye.submission
  const prodSub = client.db('ekdujekeliye').collection('submission');
  const allTeam100InProd = await prodSub.find({
    $or: [
      { team100MemberId: { $exists: true, $ne: null } },
      { team100MemberName: { $exists: true, $ne: null } },
      { team100ReferralCode: { $exists: true, $ne: null } }
    ]
  }).toArray();
  console.log(`\nFound ${allTeam100InProd.length} docs with ANY team100 fields in ekdujekeliye (primary DB)`);

  // Check if there are any promo codes in promo_codes collection
  const promos = await client.db('ekdujekeliye').collection('promo_codes').find({
    code: /jaydeep/i
  }).toArray();
  console.log(`\nPromo codes in ekdujekeliye matching jaydeep: ${promos.length}`, promos.map(p => ({ code: p.code, desc: p.description, active: p.isActive })));

  const oct25Promos = await client.db('ekdujekeliye_oct25').collection('promo_codes').find({
    code: /jaydeep/i
  }).toArray();
  console.log(`Promo codes in ekdujekeliye_oct25 matching jaydeep: ${oct25Promos.length}`, oct25Promos.map(p => ({ code: p.code, desc: p.description, active: p.isActive })));

  await client.close();
}

run().catch(console.error);
