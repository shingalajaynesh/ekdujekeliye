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
  const octDb = mongoose.connection.useDb('ekdujekeliye_oct25');

  const groupStats = await octDb.collection('submission').aggregate([
    { $match: { status: 'approved' } },
    {
      $group: {
        _id: { zoneName: '$zoneName', amount: '$payment.amount' },
        count: { $sum: 1 },
        sampleIds: { $push: '$inquiryId' }
      }
    },
    { $sort: { '_id.zoneName': 1, '_id.amount': 1 } }
  ]).toArray();

  console.log('=== APPROVED SUBMISSIONS BY ZONE AND PAYMENT.AMOUNT ===');
  for (const g of groupStats) {
    console.log(`Zone: ${String(g._id.zoneName).padEnd(14)} | Amount: ₹${String(g._id.amount).padEnd(6)} | Count: ${String(g.count).padEnd(4)} | Samples: ${g.sampleIds.slice(0, 4).join(', ')}`);
  }

  console.log('\n=== TICKET PRICES ACROSS TIME ===');
  // Check zonePrice distinct values per zone
  const priceStats = await octDb.collection('submission').aggregate([
    { $match: { status: 'approved' } },
    {
      $group: {
        _id: { zoneName: '$zoneName', zonePrice: '$zonePrice' },
        count: { $sum: 1 }
      }
    },
    { $sort: { '_id.zoneName': 1, '_id.zonePrice': 1 } }
  ]).toArray();
  for (const p of priceStats) {
    console.log(`Zone: ${String(p._id.zoneName).padEnd(14)} | zonePrice: ₹${String(p._id.zonePrice).padEnd(6)} | Count: ${p.count}`);
  }

  await mongoose.disconnect();
}

main().catch(console.error);
