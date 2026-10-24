import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { ScanRecord } from '../src/models/ScanRecord.js';
import { Pass } from '../src/models/Pass.js';
import { ScannerStation } from '../src/models/ScannerStation.js';

async function main() {
  await mongoose.connect(env.MONGO_URI);
  console.log('Connected to MongoDB');

  const scanRecordCount = await ScanRecord.countDocuments();
  console.log('Total ScanRecords:', scanRecordCount);

  const sampleScans = await ScanRecord.find().sort({ createdAt: -1 }).limit(10).lean();
  console.log('Recent 10 ScanRecords:', JSON.stringify(sampleScans, null, 2));

  const { Event } = await import('../src/models/Event.js');
  const events = await Event.find().lean();
  console.log('Events in DB:', JSON.stringify(events.map(e => ({ id: e.id, slug: e.slug, date: e.date, name: e.name, isMegaEvent: e.isMegaEvent })), null, 2));

  const eventIdsInScans = await ScanRecord.distinct('eventId');
  console.log('Distinct eventIds in ScanRecord:', eventIdsInScans);

  const eventIdsInPasses = await Pass.distinct('eventId');
  console.log('Distinct eventIds in Pass:', eventIdsInPasses);

  const scannedPasses = await Pass.countDocuments({ firstScannedAt: { $ne: null } });
  console.log('Passes with firstScannedAt:', scannedPasses);

  const samplePasses = await Pass.find({ firstScannedAt: { $ne: null } })
    .sort({ firstScannedAt: -1 })
    .limit(10)
    .lean();
  console.log('Recent 10 Scanned Passes:', JSON.stringify(samplePasses, null, 2));

  const stations = await ScannerStation.find().lean();
  console.log('Stations:', JSON.stringify(stations.map(s => ({
    stationNumber: s.stationNumber,
    name: s.name,
    gate: s.gate,
    operatorName: s.operatorName,
    operatorPhone: s.operatorPhone,
    admittedCount: s.admittedCount,
    lastActiveAt: s.lastActiveAt,
    lastScannedPassId: s.lastScannedPassId,
    eventId: s.eventId
  })), null, 2));

  await mongoose.disconnect();
}

main().catch(console.error);
