import mongoose from 'mongoose';
import fs from 'fs';

const envFile = fs.existsSync('.env') ? '.env' : 'backend/.env';
const envContent = fs.readFileSync(envFile, 'utf8');
const env = {};
envContent.split('\n').forEach(l => {
  const t = l.trim();
  if (t && !t.startsWith('#') && t.includes('=')) {
    const idx = t.indexOf('=');
    env[t.substring(0, idx).trim()] = t.substring(idx + 1).trim();
  }
});

const conn = await mongoose.createConnection(env.PROD_MONGO_URI, { family: 4 }).asPromise();
const localDb = conn.useDb('local');
const oplog = localDb.collection('oplog.rs');

console.log('Searching oplog for ns: ekdujekeliye_oct25.submission or drop/dropDatabase...');
const ops = await oplog.find({
  $or: [
    { ns: 'ekdujekeliye_oct25.submission' },
    { 'o.drop': 'submission' },
    { 'o.dropDatabase': { $exists: true } }
  ]
}).sort({ ts: -1 }).limit(20).toArray();

console.log(`Found ${ops.length} ops in oplog:`);
ops.forEach(op => {
  console.log({
    ts: op.ts,
    op: op.op, // 'i'=insert, 'd'=delete, 'u'=update, 'c'=command
    ns: op.ns,
    o: op.o,
    o2: op.o2,
    wall: op.wall
  });
});

await conn.close();
