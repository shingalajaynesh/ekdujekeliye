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

  console.log('Searching audit_logs, otp_verifications, activity_responses...');
  const prodDb = client.db('ekdujekeliye');
  for (const colName of ['audit_logs', 'otp_verifications', 'activity_responses', 'jobs']) {
    const col = prodDb.collection(colName);
    const matches = await col.find({
      $or: [
        { details: /jaydeep/i },
        { action: /jaydeep/i },
        { target: /jaydeep/i },
        { phone: /9724502954/ },
        { mobile: /9724502954/ }
      ]
    }).toArray();
    console.log(`[ekdujekeliye.${colName}] matches: ${matches.length}`);
    matches.forEach(m => console.log('  ->', m));
  }

  await client.close();
}

run().catch(console.error);
