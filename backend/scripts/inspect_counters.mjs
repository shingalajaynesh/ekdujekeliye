import mongoose from 'mongoose';
import { env } from '../src/config/env.js';

async function checkCounters() {
  const conn = await mongoose.createConnection(env.PROD_MONGO_URI).asPromise();
  for (const dbName of ['ekdujekeliye', 'ekdujekeliye_oct25']) {
    const db = conn.useDb(dbName);
    const colls = (await db.db.listCollections().toArray()).map(c => c.name);
    const counterColl = colls.find(c => c.toLowerCase().includes('counter'));
    console.log(`\nDB ${dbName} counter coll:`, counterColl);
    if (counterColl) {
      const allC = await db.collection(counterColl).find({}).toArray();
      console.log(`Counters in ${dbName}:`, allC);
    }
  }
  await conn.close();
}

checkCounters().catch(console.error);
