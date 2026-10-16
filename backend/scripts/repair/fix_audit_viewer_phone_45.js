import { MongoClient } from 'mongodb';
import fs from 'fs';

const envPath = fs.existsSync('backend/.env') ? 'backend/.env' : '.env';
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

  const mainDb = client.db('ekdujekeliye');
  const oct25Db = client.db('ekdujekeliye_oct25');

  // 1. Look up Shivam / Jayeshbhai Sutariya's registration
  const reg = await oct25Db.collection('submission').findOne({
    $or: [
      { 'husband.email': 'shivamsutariya45@gmail.com' },
      { 'wife.email': 'shivamsutariya45@gmail.com' },
      { email: 'shivamsutariya45@gmail.com' }
    ]
  });

  console.log('Found registration for shivamsutariya45@gmail.com:', reg ? {
    inquiryId: reg.inquiryId,
    couple: `${reg.husbandName} & ${reg.wifeName}`,
    phone: reg.phoneNumber,
    email: reg.husband?.email
  } : 'NOT FOUND');

  const resolvedPhone = reg?.phoneNumber || '9979943801';

  // 2. Update the 8 audit log records with viewerPhone '45'
  const updateRes = await mainDb.collection('audit_logs').updateMany(
    {
      action: 'PASS_VIEW_OUTER_NUMBER',
      $or: [
        { 'metadata.viewerPhone': '45' },
        { userId: '45' }
      ]
    },
    {
      $set: {
        userId: resolvedPhone,
        'metadata.viewerPhone': resolvedPhone,
        'metadata.viewerEmail': 'shivamsutariya45@gmail.com'
      }
    }
  );

  console.log(`Updated ${updateRes.modifiedCount} audit log records from "45" to "${resolvedPhone}".`);

  await client.close();
}

run().catch(console.error);
