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
const localDb = conn.useDb('local');
const oplog = localDb.collection('oplog.rs');

const deletes = await oplog.find({
  ns: 'ekdujekeliye.program',
  op: 'd'
}).toArray();
console.log(`Deletes in ekdujekeliye.program (${deletes.length}):`, deletes);

const inserts = await oplog.find({
  ns: 'ekdujekeliye.program',
  op: 'i'
}).toArray();
console.log(`Inserts in ekdujekeliye.program (${inserts.length}):`, inserts.map(i => ({
  id: i.o?.id,
  name: i.o?.name,
  date: i.o?.date,
  ts: i.wall || i.ts
})));

// Check ekdujekeliye.programs
const progPluralOps = await oplog.find({
  ns: 'ekdujekeliye.programs'
}).toArray();
console.log(`Ops in ekdujekeliye.programs (${progPluralOps.length})`);

await conn.close();
