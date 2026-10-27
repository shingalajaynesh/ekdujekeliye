import mongoose from 'mongoose';
import fs from 'fs';

const envContent = fs.readFileSync('.env', 'utf-8');
const env = {};
envContent.split('\n').forEach(line => {
  const [k, ...v] = line.trim().split('=');
  if (k && !k.startsWith('#')) env[k.trim()] = v.join('=').trim();
});

const conn = await mongoose.createConnection(env.PROD_MONGO_URI || env.MONGO_URI, { family: 4 }).asPromise();
for (const dbName of ['ekdujekeliye', 'ekdujekeliye_oct25']) {
  const db = conn.useDb(dbName);
  const colls = (await db.db.listCollections().toArray()).map(c => c.name);
  const progColl = colls.includes('program') ? 'program' : 'events';
  const event = await db.collection(progColl).findOne({ id: 'prog-25oct-mega-seminar-2026' });
  if (event) {
    const zones = event.zones || event.seatingZones || [];
    const updated = zones.map(z => {
      if (z.id === 'zone-vvip-guest') {
        const set = new Set(z.bookedInquiryIds || []);
        set.add('EKDL-VVIP-24');
        set.add('EKDL-VVIP-46');
        const sorted = Array.from(set).sort((a,b) => {
          const numA = parseInt(a.replace(/\D/g, '') || '0', 10);
          const numB = parseInt(b.replace(/\D/g, '') || '0', 10);
          return numA - numB;
        });
        return {
          ...z,
          capacity: 46,
          bookedCouples: sorted.length,
          bookedInquiryIds: sorted,
          isHousefull: true,
          status: 'housefull'
        };
      }
      return z;
    });
    await db.collection(progColl).updateOne(
      { _id: event._id },
      { $set: { zones: updated, seatingZones: updated } }
    );
    console.log(`Updated ${dbName}.${progColl} vvip zone bookedCouples to 46`);
  }
}
await conn.close();
