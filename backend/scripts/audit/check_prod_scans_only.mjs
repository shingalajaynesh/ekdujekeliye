import { MongoClient } from 'mongodb';
import { env } from '../../src/config/env.js';

const uri = (process.env.PROD_MONGO_URI || process.env.MONGO_URI || env.MONGO_URI);

async function checkProdDb() {
  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db('ekdujekeliye');

  console.log('--- RECENT 15 SCANS IN ekdujekeliye (PRODUCTION) ---');
  const scans = await db.collection('scan_records')
    .find({})
    .sort({ createdAt: -1, receivedAtServer: -1 })
    .limit(15)
    .toArray();

  for (const s of scans) {
    console.log(`Scan: time=${s.scannedAtDevice || s.createdAt} | result=${s.result} | passId=${s.passId} | inq=${s.inquiryId} | dev=${s.deviceId} | station=${s.stationNumber} | gate=${s.gate}`);
  }

  console.log('\n--- RECENT 10 SCANNED PASSES IN ekdujekeliye (PRODUCTION) ---');
  const passes = await db.collection('passes')
    .find({ firstScannedAt: { $ne: null } })
    .sort({ firstScannedAt: -1 })
    .limit(10)
    .toArray();

  for (const p of passes) {
    console.log(`Pass: firstScannedAt=${p.firstScannedAt} | passId=${p.passId} | inq=${p.inquiryId} | tier=${p.tierCode} | gate=${p.gate} | scans=${p.scanCount} | dev=${p.firstScannedBy?.deviceId}`);
  }

  const totalScanned = await db.collection('passes').countDocuments({ firstScannedAt: { $ne: null } });
  console.log(`\nTotal passes scanned today: ${totalScanned}`);

  await client.close();
}

checkProdDb().catch(console.error);
