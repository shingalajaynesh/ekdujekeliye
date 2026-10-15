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

const localDb = conn.useDb('local');
const oplog = localDb.collection('oplog.rs');

// Look at all operations in oplog between 17:20Z (10:50 PM IST) and 19:55Z (01:25 AM IST)
const ops = await oplog.find({
  wall: {
    $gte: new Date('2026-10-14T17:20:00Z'),
    $lte: new Date('2026-10-14T19:55:00Z')
  }
}).toArray();

console.log(`Total ops in oplog during that window: ${ops.length}`);

// Group by namespace and op type
const breakdown = {};
for (const o of ops) {
  const key = `${o.ns} [${o.op}]`;
  breakdown[key] = (breakdown[key] || 0) + 1;
}
console.log('Breakdown by collection and op:', JSON.stringify(breakdown, null, 2));

// Check any updates or logins in staff_users, admin, audit, etc.
const nonProgOps = ops.filter(o => o.ns !== 'ekdujekeliye.program' && !o.ns.includes('system.'));
console.log(`Non-program ops during that window (${nonProgOps.length}):`);
for (const o of nonProgOps.slice(0, 30)) {
  console.log(`- ${o.wall.toISOString()} | ${o.ns} | op: ${o.op} |`, JSON.stringify(o.o).substring(0, 100));
}

await conn.close();
