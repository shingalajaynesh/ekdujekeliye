import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// Parse env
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

const first = await oplog.find({}).sort({ ts: 1 }).limit(1).toArray();
const last = await oplog.find({}).sort({ ts: -1 }).limit(1).toArray();

console.log('Earliest oplog op:', first[0]?.wall);
console.log('Latest oplog op:', last[0]?.wall);

// How many ops in oplog?
const count = await oplog.estimatedDocumentCount();
console.log('Estimated oplog entries:', count);

// Check if any insert ops for ekdujekeliye_oct25.submission exist in oplog
const inserts = await oplog.find({
  ns: 'ekdujekeliye_oct25.submission',
  op: 'i'
}).limit(5).toArray();
console.log(`Insert ops for oct25.submission: ${inserts.length}`);
if (inserts.length > 0) {
  console.log('Sample insert doc:', inserts[0].o);
}

await conn.close();
