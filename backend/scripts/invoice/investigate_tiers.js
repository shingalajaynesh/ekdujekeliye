import fs from 'fs';
import mongoose from 'mongoose';

async function investigateTiers() {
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

  const breakdown = await octDb.collection('submission').aggregate([
    {
      $match: {
        status: 'approved',
        'payment.status': 'captured'
      }
    },
    {
      $group: {
        _id: '$zoneName',
        count: { $sum: 1 },
        sampleIds: { $push: '$inquiryId' },
        amounts: { $addToSet: '$payment.amount' }
      }
    }
  ]).toArray();

  console.log('--- ALL TIERS FOR APPROVED + CAPTURED ---');
  for (const b of breakdown) {
    console.log({
      zoneName: b._id,
      count: b.count,
      amounts: b.amounts,
      sampleIds: b.sampleIds.slice(0, 5)
    });
  }

  await mongoose.disconnect();
}

investigateTiers().catch(console.error);
