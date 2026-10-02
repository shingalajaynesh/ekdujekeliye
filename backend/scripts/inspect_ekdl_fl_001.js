import { connectDatabase } from '../src/config/database.js';
import mongoose from 'mongoose';

async function check() {
  await connectDatabase();
  const dbs = ['ekdujekeliye_test', 'ekdujekeliye'];
  const ids = [
    '6aae20f6d7594017f6739fad',
    '6aabddba22a6540880354603',
    '6aacd9122c3b9d3430669a1b'
  ].map(id => new mongoose.Types.ObjectId(id));

  for (const dbName of dbs) {
    const db = mongoose.connection.useDb(dbName).db;
    const collections = ['registrations', 'submissions'];
    for (const col of collections) {
      const docs = await db.collection(col).find({ _id: { $in: ids } }).toArray();
      if (docs.length) {
        console.log(`[${dbName}.${col}]:`, JSON.stringify(docs, null, 2));
      }
    }
  }
  process.exit(0);
}

check().catch(err => {
  console.error(err);
  process.exit(1);
});
