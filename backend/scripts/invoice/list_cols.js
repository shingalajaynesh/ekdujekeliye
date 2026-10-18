import fs from 'fs';
import mongoose from 'mongoose';

async function listAllCollections() {
  const envContent = fs.readFileSync('.env', 'utf-8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      process.env[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
    }
  }

  await mongoose.connect(process.env.PROD_MONGO_URI || process.env.MONGO_URI);
  
  const octDb = mongoose.connection.useDb('ekdujekeliye_oct25');
  const octCols = await octDb.db.listCollections().toArray();
  console.log('oct25 collections:', octCols.map(c => c.name));

  const mainDb = mongoose.connection.useDb('ekdujekeliye');
  const mainCols = await mainDb.db.listCollections().toArray();
  console.log('mainDb collections:', mainCols.map(c => c.name));

  // Check if there is another database or collection with "cash" or "team"
  const dbs = await octDb.db.admin().listDatabases();
  console.log('All DBs on cluster:', dbs.databases.map(d => d.name));

  await mongoose.disconnect();
}

listAllCollections().catch(console.error);
