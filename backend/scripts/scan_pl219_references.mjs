import mongoose from 'mongoose';
import { env } from '../src/config/env.js';

async function scanAllCollections() {
  const conn = await mongoose.createConnection(env.PROD_MONGO_URI).asPromise();
  for (const dbName of ['ekdujekeliye', 'ekdujekeliye_oct25']) {
    console.log(`\n--- Scanning all collections in ${dbName} ---`);
    const db = conn.useDb(dbName);
    const colls = await db.db.listCollections().toArray();
    for (const c of colls) {
      const name = c.name;
      try {
        const count = await db.collection(name).countDocuments({
          $or: [
            { inquiryId: 'EKDL-PL-219' },
            { registrationId: 'EKDL-PL-219' },
            { phone: '9099099999' },
            { phoneNumber: '9099099999' },
            { recipientPhone: '9099099999' },
            { recipientPhone: '919099099999' }
          ]
        });
        if (count > 0) {
          console.log(`Found ${count} match(es) in collection [${name}]`);
        }
      } catch (err) {
        // Some collections might have different schema
      }
    }
  }
  await conn.close();
}

scanAllCollections().catch(console.error);
