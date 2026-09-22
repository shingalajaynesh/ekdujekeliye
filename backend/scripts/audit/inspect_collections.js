import mongoose from 'mongoose';
import { env } from '../../src/config/env.js';

async function inspectCollections() {
  const uri = env.PROD_MONGO_URI || env.MONGO_URI;
  console.log('Connecting to:', uri.replace(/:([^:@]+)@/, ':***@'));
  await mongoose.connect(uri, { family: 4 });

  const admin = mongoose.connection.db.admin();
  const dbs = await admin.listDatabases();
  console.log('All Databases:', dbs.databases.map(d => d.name));

  for (const dbName of ['ekdujekeliye', 'ekdujekeliye_oct25', 'ekdujekeliye_test', 'ekdujekeliye_test_oct25']) {
    if (!dbs.databases.some(d => d.name === dbName)) continue;
    const db = mongoose.connection.useDb(dbName);
    const cols = await db.db.listCollections().toArray();
    console.log(`\nDatabase [${dbName}]:`);
    for (const c of cols) {
      const count = await db.collection(c.name).countDocuments();
      console.log(`  - ${c.name}: ${count} docs`);
    }
  }

  await mongoose.disconnect();
}

inspectCollections().catch(console.error);
