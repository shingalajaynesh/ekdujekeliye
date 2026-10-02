import { connectDatabase } from '../src/config/database.js';
import mongoose from 'mongoose';

async function check() {
  await connectDatabase();
  const dbs = ['ekdujekeliye', 'ekdujekeliye_test', 'ekdujekeliye_test_oct25'];
  for (const dbName of dbs) {
    try {
      const db = mongoose.connection.useDb(dbName).db;
      for (const col of ['programs', 'events', 'program']) {
        const docs = await db.collection(col).find({}).toArray();
        if (docs.length) {
          console.log(`=== ${dbName}.${col} (${docs.length}) ===`);
          docs.forEach(d => console.log(d.id || d.slug || d._id, {
            name: d.name,
            cardTemplate: d.cardTemplate,
            cardTemplateUrl: d.cardTemplateUrl,
            heartX: d.heartX,
            heartY: d.heartY,
            heartWidth: d.heartWidth,
            heartHeight: d.heartHeight
          }));
        }
      }
    } catch (e) {
      console.error(e.message);
    }
  }
  process.exit(0);
}

check().catch(console.error);
