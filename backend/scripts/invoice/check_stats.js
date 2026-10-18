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

  // Breakdown of approved submissions
  const stats = await octDb.collection('submission').aggregate([
    {
      $group: {
        _id: {
          status: '$status',
          payStatus: '$payment.status',
          payMethod: '$paymentMethod',
          nestedMethod: '$payment.method'
        },
        count: { $sum: 1 }
      }
    }
  ]).toArray();

  console.log('Submission status breakdown:');
  console.log(JSON.stringify(stats, null, 2));

  // Count approved, captured, not cash
  const targetCount = await octDb.collection('submission').countDocuments({
    status: 'approved',
    'payment.status': 'captured',
    $and: [
      { paymentMethod: { $nin: ['cash', 'CASH', 'Cash'] } },
      { 'payment.method': { $nin: ['cash', 'CASH', 'Cash'] } }
    ]
  });
  console.log('Target count (approved, captured, non-cash):', targetCount);

  // Check cash submissions count
  const cashCount = await octDb.collection('submission').countDocuments({
    status: 'approved',
    $or: [
      { paymentMethod: { $in: ['cash', 'CASH', 'Cash'] } },
      { 'payment.method': { $in: ['cash', 'CASH', 'Cash'] } }
    ]
  });
  console.log('Cash submissions count:', cashCount);

  await mongoose.disconnect();
}

check().catch(console.error);
