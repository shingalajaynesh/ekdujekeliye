import { MongoClient } from 'mongodb';
import { env } from '../../src/config/env.js';

const uri = (process.env.PROD_MONGO_URI || process.env.MONGO_URI || env.MONGO_URI);

async function inspectRecent() {
  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db('ekdujekeliye');

  const recentScans = await db.collection('scan_records')
    .find({})
    .sort({ createdAt: -1 })
    .limit(30)
    .toArray();

  console.log('=== LATEST 30 SCANS IN PRODUCTION ===');
  for (const s of recentScans) {
    // Find pass or reg
    const pass = await db.collection('passes').findOne({ passId: s.passId });
    const inq = s.inquiryId || pass?.inquiryId || 'N/A';
    
    // Find reg for couple name
    let coupleName = 'N/A';
    let phone = 'N/A';
    let regNo = inq;
    const reg = await db.collection('registrations').findOne({ inquiryId: inq }) 
             || await db.collection('submission').findOne({ inquiryId: inq })
             || await db.collection('submissions').findOne({ inquiryId: inq });
    if (reg) {
      coupleName = `${reg.husbandName || reg.name || ''} & ${reg.wifeName || ''} ${reg.surname || ''}`.trim();
      phone = reg.phoneNumber || reg.phone || '';
    }

    const timeStr = new Date(s.scannedAtDevice || s.createdAt).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour12: true });
    console.log(`[${timeStr}] Inq: ${inq} | Result: ${s.result} | Name: ${coupleName} | Pass: ${s.passId || 'N/A'} | Stn: ${s.stationNumber || 'N/A'} | Gate: ${s.gate || 'N/A'}`);
  }

  await client.close();
}

inspectRecent().catch(console.error);
