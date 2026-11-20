import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';

async function main() {
  const conn = await mongoose.createConnection(env.PROD_MONGO_URI, { family: 4 }).asPromise();
  const db = conn.useDb('ekdujekeliye');

  for (const cName of ['registrations', 'submissions', 'submission', 'inquiries', 'passes']) {
    const c = db.collection(cName);
    const count6 = await c.countDocuments({
      $or: [{ programId: 'prog-2026-12-06' }, { programDate: '2026-12-06' }]
    });
    const count13 = await c.countDocuments({
      $or: [{ programId: 'prog-2026-12-13' }, { programDate: '2026-12-13' }]
    });
    const total = await c.countDocuments({});
    console.log(`${cName} -> total: ${total}, Dec 6: ${count6}, Dec 13: ${count13}`);

    if (count6 > 0 || count13 > 0) {
      const records = await c.find({
        $or: [
          { programId: 'prog-2026-12-06' },
          { programDate: '2026-12-06' },
          { programId: 'prog-2026-12-13' },
          { programDate: '2026-12-13' }
        ]
      }).toArray();
      for (const r of records) {
        console.log(`   [${cName}] ID: ${r._id}, inquiryId: ${r.inquiryId}, prog: ${r.programId}, zoneId: ${r.zoneId}, status: ${r.status}`);
      }
    }
  }

  await conn.close();
}

main().catch(console.error);
