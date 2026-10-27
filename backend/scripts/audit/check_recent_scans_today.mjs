import mongoose from 'mongoose';
import { env } from '../../src/config/env.js';
import { MongoClient } from 'mongodb';

// Mask URI for safety
const uri = (process.env.PROD_MONGO_URI || process.env.MONGO_URI || env.MONGO_URI);

async function checkScans() {
  console.log('Connecting to MongoDB cluster...');
  const client = new MongoClient(uri);
  await client.connect();

  const dbs = ['ekdujekeliye', 'ekdujekeliye_oct25', 'ekdujekeliye_test', 'ekdujekeliye_test_oct25'];

  for (const dbName of dbs) {
    try {
      const db = client.db(dbName);
      const collections = (await db.listCollections().toArray()).map(c => c.name);
      if (collections.length === 0) continue;

      console.log(`\n=================== DATABASE: ${dbName} ===================`);
      console.log(`Collections present: ${collections.join(', ')}`);

      // 1. Scan records
      const scanColName = collections.find(c => c.toLowerCase().includes('scan'));
      if (scanColName) {
        const count = await db.collection(scanColName).countDocuments();
        console.log(`\n[${scanColName}] Total records: ${count}`);
        const recents = await db.collection(scanColName)
          .find({})
          .sort({ createdAt: -1, receivedAtServer: -1, _id: -1 })
          .limit(20)
          .toArray();
        console.log(`Latest 20 scan records:`);
        recents.forEach((r, idx) => {
          console.log(`  #${idx + 1}: scanId=${r.scanId} passId=${r.passId} inqId=${r.inquiryId} result=${r.result} mode=${r.mode} dev=${r.deviceId} station=${r.stationNumber} gate=${r.gate} time=${r.scannedAtDevice || r.createdAt || r.receivedAtServer}`);
        });
      }

      // 2. Passes scanned
      const passColName = collections.find(c => c.toLowerCase() === 'passes' || c.toLowerCase() === 'pass');
      if (passColName) {
        const scannedPassCount = await db.collection(passColName).countDocuments({ firstScannedAt: { $ne: null } });
        console.log(`\n[${passColName}] Passes with firstScannedAt: ${scannedPassCount}`);
        const recentPasses = await db.collection(passColName)
          .find({ firstScannedAt: { $ne: null } })
          .sort({ firstScannedAt: -1, updatedAt: -1 })
          .limit(10)
          .toArray();
        recentPasses.forEach((p, idx) => {
          console.log(`  #${idx + 1}: passId=${p.passId} inqId=${p.inquiryId} tier=${p.tierCode} gate=${p.gate} firstScannedAt=${p.firstScannedAt} scanCount=${p.scanCount} dev=${p.firstScannedBy?.deviceId}`);
        });
      }

      // 3. Registrations / Submissions attended
      const regColName = collections.find(c => ['submission', 'submissions', 'registration', 'registrations'].includes(c.toLowerCase()));
      if (regColName) {
        const attendedCount = await db.collection(regColName).countDocuments({
          $or: [
            { attended: true },
            { 'attendance.attended': true },
            { status: 'attended' },
            { attendedAt: { $ne: null } }
          ]
        });
        console.log(`\n[${regColName}] Total marked attended: ${attendedCount}`);
        const recentAttended = await db.collection(regColName)
          .find({
            $or: [
              { attended: true },
              { 'attendance.attended': true },
              { status: 'attended' },
              { attendedAt: { $ne: null } }
            ]
          })
          .sort({ attendedAt: -1, updatedAt: -1 })
          .limit(10)
          .toArray();
        recentAttended.forEach((reg, idx) => {
          console.log(`  #${idx + 1}: inqId=${reg.inquiryId} name=${reg.husbandName || reg.name} ${reg.surname || ''} phone=${reg.phoneNumber || reg.phone} tier=${reg.tierCode || reg.zoneName} attendedAt=${reg.attendedAt || reg.attendance?.attendedAt || reg.updatedAt}`);
        });
      }

      // 4. Scanner stations
      const stationColName = collections.find(c => c.toLowerCase().includes('station'));
      if (stationColName) {
        const stations = await db.collection(stationColName).find({}).toArray();
        console.log(`\n[${stationColName}] Stations (${stations.length}):`);
        stations.forEach(s => {
          console.log(`  Station #${s.stationNumber} (${s.name}) gate=${s.gate} admitted=${s.admittedCount} lastActive=${s.lastActiveAt} lastPass=${s.lastScannedPassId}`);
        });
      }

    } catch (err) {
      console.error(`Error inspecting DB ${dbName}:`, err.message);
    }
  }

  await client.close();
  console.log('\nAudit complete.');
}

checkScans().catch(console.error);
