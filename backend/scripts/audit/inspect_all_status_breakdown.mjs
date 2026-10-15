import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

const candidatePaths = [path.resolve('.env'), path.resolve('backend', '.env')];
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    fs.readFileSync(envPath, 'utf-8').split('\n').forEach(line => {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
        const idx = trimmed.indexOf('=');
        const key = trimmed.substring(0, idx).trim();
        const val = trimmed.substring(idx + 1).trim();
        if (!process.env[key]) process.env[key] = val;
      }
    });
    break;
  }
}

const MONGO_URI = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
const conn = await mongoose.createConnection(MONGO_URI, { family: 4 }).asPromise();

const mainDb = conn.useDb('ekdujekeliye');
const octDb = conn.useDb('ekdujekeliye_oct25');

console.log('=== 1. OCT 25 MEGA SEMINAR AUDIT ===');
const octStats = await octDb.collection('submission').aggregate([
  {
    $group: {
      _id: '$status',
      count: { $sum: 1 },
      paidCount: { $sum: { $cond: [{ $eq: ['$payment.status', 'captured'] }, 1, 0] } }
    }
  }
]).toArray();
const octTotal = await octDb.collection('submission').countDocuments();
console.log('Oct 25 DB Total:', octTotal);
console.log('Oct 25 DB Status Breakdown:', octStats);

// Also check if any oct25 records in primary DB
const octInPrimary = await mainDb.collection('submission').aggregate([
  { $match: { $or: [{ programId: 'prog-25oct-mega-seminar-2026' }, { programDate: '2026-10-25' }] } },
  { $group: { _id: '$status', count: { $sum: 1 } } }
]).toArray();
console.log('Oct 25 records in Primary DB:', octInPrimary);

console.log('\n=== 2. ALL HISTORICAL & OTHER EVENTS IN PRIMARY DB ===');
const allEvents = await mainDb.collection('program').find({}).sort({ date: 1 }).toArray();

const allOldStats = await mainDb.collection('submission').aggregate([
  {
    $group: {
      _id: {
        programId: '$programId',
        status: '$status'
      },
      count: { $sum: 1 },
      paidCount: { $sum: { $cond: [{ $eq: ['$payment.status', 'captured'] }, 1, 0] } }
    }
  }
]).toArray();

const statsByProg = {};
for (const stat of allOldStats) {
  const pid = stat._id.programId || 'UNKNOWN';
  if (!statsByProg[pid]) statsByProg[pid] = { approved: 0, pending: 0, rejected: 0, inquiry: 0, other: 0, total: 0, paid: 0 };
  const s = String(stat._id.status || '').toLowerCase();
  const c = stat.count;
  statsByProg[pid].total += c;
  statsByProg[pid].paid += stat.paidCount;
  if (s === 'approved') statsByProg[pid].approved += c;
  else if (s === 'pending') statsByProg[pid].pending += c;
  else if (s === 'rejected') statsByProg[pid].rejected += c;
  else if (s === 'inquiry') statsByProg[pid].inquiry += c;
  else statsByProg[pid].other += c;
}

console.log('Event Status Matrix:');
console.table(Object.keys(statsByProg).map(pid => ({
  programId: pid,
  approved: statsByProg[pid].approved,
  pending: statsByProg[pid].pending,
  rejected: statsByProg[pid].rejected,
  inquiry: statsByProg[pid].inquiry,
  other: statsByProg[pid].other,
  total: statsByProg[pid].total,
  paid: statsByProg[pid].paid
})));

await conn.close();
