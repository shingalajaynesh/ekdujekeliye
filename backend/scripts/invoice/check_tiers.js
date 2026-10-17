import fs from 'fs';
import mongoose from 'mongoose';

async function check() {
  const envContent = fs.readFileSync('.env', 'utf-8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      process.env[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
    }
  }

  await mongoose.connect(process.env.PROD_MONGO_URI || process.env.MONGO_URI);
  const octDb = mongoose.connection.useDb('ekdujekeliye_oct25');
  
  const tiers = await octDb.collection('submission').aggregate([
    { $match: { 'payment.status': 'captured' } },
    { $group: { _id: '$zoneName', count: { $sum: 1 }, amounts: { $addToSet: '$payment.amount' } } }
  ]).toArray();

  console.log('Tier breakdown for captured payments:');
  console.log(JSON.stringify(tiers, null, 2));

  const totalCaptured = await octDb.collection('submission').countDocuments({ 'payment.status': 'captured' });
  console.log('Total captured submissions:', totalCaptured);

  await mongoose.disconnect();
}

check().catch(console.error);
