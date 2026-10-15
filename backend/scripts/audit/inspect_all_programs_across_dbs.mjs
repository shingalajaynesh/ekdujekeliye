import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

const candidatePaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), 'backend', '.env')
];
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf-8');
    envContent.split('\n').forEach(line => {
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

const baseUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
const conn = await mongoose.createConnection(baseUri, { family: 4 }).asPromise();

const adminDb = conn.db.admin();
const dbsResult = await adminDb.listDatabases();

for (const dbInfo of dbsResult.databases) {
  if (['admin', 'config', 'local'].includes(dbInfo.name)) continue;
  const db = conn.useDb(dbInfo.name);
  const collections = await db.listCollections();
  for (const c of collections) {
    if (c.name.includes('program') || c.name.includes('event')) {
      const count = await db.collection(c.name).countDocuments();
      console.log(`\n=== ${dbInfo.name}.${c.name} (Count: ${count}) ===`);
      const docs = await db.collection(c.name).find({}).toArray();
      docs.forEach((d, i) => {
        console.log(`  [${i+1}] id=${d.id || d.eventId || d._id}, name=${d.name || d.title}, date=${d.date}, status=${d.status}, visibleToAdmin=${d.visibleToAdmin}, visibleToPublic=${d.visibleToPublic}`);
      });
    }
  }
}

// Also check oplog for any deletions or updates in 'program' or 'programs'
const localDb = conn.useDb('local');
const oplog = localDb.collection('oplog.rs');
const programOps = await oplog.find({
  ns: { $in: ['ekdujekeliye.program', 'ekdujekeliye.programs', 'ekdujekeliye_oct25.program'] },
  op: { $in: ['d', 'u'] }
}).sort({ ts: -1 }).limit(30).toArray();

console.log(`\n=== Oplog operations on program/programs (${programOps.length}) ===`);
programOps.forEach(op => {
  console.log(`  ts=${op.wall || op.ts}, ns=${op.ns}, op=${op.op}, id=${op.o?._id || op.o2?._id}, diff/doc=`, op.o?.diff || op.o);
});

await conn.close();
