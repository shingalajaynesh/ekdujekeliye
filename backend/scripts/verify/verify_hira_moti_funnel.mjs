import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import { env } from '../../src/config/env.js';

async function main() {
  console.log('Connecting to database...');
  const conn = await mongoose.createConnection(env.PROD_MONGO_URI, { family: 4 }).asPromise();
  const db = conn.useDb('ekdujekeliye');
  console.log('Connected to ekdujekeliye production database!');

  const Program = db.collection('program');
  const Programs = db.collection('programs');

  for (const progId of ['prog-2026-12-06', 'prog-2026-12-13']) {
    console.log(`\n======================================================`);
    console.log(`Verifying: ${progId}`);
    console.log(`======================================================`);

    const doc1 = await Program.findOne({ id: progId });
    const doc2 = await Programs.findOne({ id: progId });

    if (!doc1 || !doc2) {
      console.error(`ERROR: Document missing in one or both collections for ${progId}!`);
      process.exit(1);
    }

    console.log(`Program doc: hasZones=${doc1.hasZones}, zonesCount=${doc1.zones?.length}`);
    console.log(`Programs doc: hasZones=${doc2.hasZones}, zonesCount=${doc2.zones?.length}`);

    for (const z of doc1.zones || []) {
      console.log(`\n  - Zone [${z.id}] "${z.name}"`);
      console.log(`    Price: ₹${z.price} | Capacity: ${z.capacity} couples | Gate: ${z.gate || 'N/A'}`);
      console.log(`    Amenities: ${(z.amenities || []).join(', ')}`);
      if (z.note) console.log(`    Special Note: ${z.note}`);
    }
  }

  await conn.close();
  console.log('\nAll checks passed successfully!');
}

main().catch(err => {
  console.error('Verification failed:', err);
  process.exit(1);
});
