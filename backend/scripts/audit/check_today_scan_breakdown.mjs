import { MongoClient } from 'mongodb';
import { env } from '../../src/config/env.js';

const uri = (process.env.PROD_MONGO_URI || process.env.MONGO_URI || env.MONGO_URI);

async function checkTodayStats() {
  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db('ekdujekeliye');

  // Breakdown of scan results today
  const startOfToday = new Date('2026-10-25T00:00:00.000Z');
  const results = await db.collection('scan_records').aggregate([
    { $match: { createdAt: { $gte: startOfToday } } },
    { $group: { _id: '$result', count: { $sum: 1 } } }
  ]).toArray();

  console.log('Today Scan Results Breakdown:');
  console.log(JSON.stringify(results, null, 2));

  // Find any INVALID_SIGNATURE or UNKNOWN_PASS scans today
  const errorScans = await db.collection('scan_records')
    .find({
      createdAt: { $gte: startOfToday },
      result: { $nin: ['ACCEPTED', 'DUPLICATE'] }
    })
    .sort({ createdAt: -1 })
    .limit(10)
    .toArray();

  console.log('\nRecent Non-Accepted Scans:');
  errorScans.forEach(s => {
    console.log(`Time: ${s.createdAt} | Result: ${s.result} | Pass: ${s.passId} | Inq: ${s.inquiryId} | Device: ${s.deviceId}`);
  });

  await client.close();
}

checkTodayStats().catch(console.error);
