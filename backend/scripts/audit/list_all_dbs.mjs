import fs from 'fs';
import mongoose from 'mongoose';

const envLines = fs.readFileSync('.env', 'utf-8').split('\n');
const env = {};
for (const line of envLines) {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
    const idx = trimmed.indexOf('=');
    env[trimmed.substring(0, idx).trim()] = trimmed.substring(idx + 1).trim();
  }
}

const mongoUri = env.PROD_MONGO_URI || env.MONGO_URI;
const conn = await mongoose.createConnection(mongoUri, { family: 4 }).asPromise();

const dbs = await conn.db.admin().listDatabases();
console.log('Available databases:', dbs.databases.map(d => d.name));

for (const dbInfo of dbs.databases) {
  if (dbInfo.name.startsWith('admin') || dbInfo.name.startsWith('local') || dbInfo.name.startsWith('config')) continue;
  const db = conn.useDb(dbInfo.name);
  const colls = await db.listCollections();
  console.log('\nDB [' + dbInfo.name + '] Collections: ' + colls.map(c => c.name).join(', '));
}

process.exit(0);
