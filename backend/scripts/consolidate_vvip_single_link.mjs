import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';

const prodUri = 'mongodb+srv://programekdujekeliye_db_user:xSBKESML3bxquG7e@cluster0.dsixmq0.mongodb.net/ekdujekeliye?retryWrites=true&w=majority';
const PROGRAM_ID = 'prog-25oct-mega-seminar-2026';

async function consolidateVvipInDb(conn, dbName, eventData) {
  console.log(`\n========================================`);
  console.log(`Processing Database: [${dbName}]`);
  console.log(`========================================`);

  const db = conn.useDb(dbName);
  const colls = (await db.db.listCollections().toArray()).map(c => c.name);
  const collName = colls.includes('freeseatlinks') ? 'freeseatlinks' : 'free_seat_links';
  const collection = db.collection(collName);

  // 1. Delete all multi-link vvip-xx batch entries (vvip-01 .. vvip-50)
  const deleteResult = await collection.deleteMany({
    $or: [
      { code: /^vvip-\d+/i },
      { name: /^Special VVIP Guest \d+/i },
      { name: /^Special VVIP Guest Pass #\d+/i }
    ]
  });
  console.log(`Deleted ${deleteResult.deletedCount} batch VVIP links (vvip-01..50).`);

  // 2. Upsert single authoritative /vvip link with 50 seats using authoritative event data from DB
  const vvipDoc = {
    name: 'Special VVIP Guest Pass (૫૦ સીટ્સ)',
    code: 'vvip',
    linkType: 'VVIP_GUEST',
    category: 'VVIP',
    programId: eventData.id || PROGRAM_ID,
    programName: eventData.name,
    programDate: eventData.date,
    programTime: eventData.time || '1:30 PM',
    venue: eventData.venue,
    city: eventData.city,
    targetZoneId: 'zone-vvip-guest',
    targetZoneName: 'Special VVIP Guest (Gate B)',
    targetPrice: 0,
    gate: 'Gate B (Special VVIP Entrance)',
    maxSeats: 50,
    usedSeats: 0,
    status: 'ACTIVE',
    notes: 'Exclusive 50-Couples Special VVIP Guest Pass Single Link',
    createdBy: 'Krishna (SuperAdmin)',
    updatedAt: new Date()
  };

  const upsertRes = await collection.updateOne(
    { code: 'vvip' },
    {
      $set: vvipDoc,
      $setOnInsert: { createdAt: new Date() }
    },
    { upsert: true }
  );
  console.log(`Upserted single '/vvip' link:`, upsertRes.upsertedId ? `Inserted new ID: ${upsertRes.upsertedId}` : `Updated existing`);

  // 3. Print all current links in collection
  const allLinks = await collection.find({}).toArray();
  console.log(`Current Total Links in [${dbName}.${collName}]: ${allLinks.length}`);
  allLinks.forEach((l, i) => {
    console.log(` [${i+1}] code: /${l.code.padEnd(12)} | venue: ${l.venue || 'N/A'} | city: ${l.city || 'N/A'} | time: ${l.programTime || 'N/A'}`);
  });
}

async function run() {
  const conn = await mongoose.createConnection(prodUri, { family: 4 }).asPromise();
  console.log('Connected to MongoDB Cluster0.');

  // Fetch authoritative event details directly from the event database (program collection)
  const octDb = conn.useDb('ekdujekeliye_oct25');
  const eventDoc = await octDb.collection('program').findOne({
    $or: [{ id: PROGRAM_ID }, { slug: PROGRAM_ID }]
  });

  if (!eventDoc) {
    throw new Error(`Authoritative event document "${PROGRAM_ID}" not found in ekdujekeliye_oct25.program!`);
  }

  console.log('Authoritative Event Details Loaded from DB:');
  console.log(' - Name:', eventDoc.name);
  console.log(' - Date:', eventDoc.date);
  console.log(' - Time:', eventDoc.time);
  console.log(' - Venue:', eventDoc.venue);
  console.log(' - City:', eventDoc.city);

  await consolidateVvipInDb(conn, 'ekdujekeliye', eventDoc);
  await consolidateVvipInDb(conn, 'ekdujekeliye_oct25', eventDoc);
  await consolidateVvipInDb(conn, 'ekdujekeliye_test', eventDoc);
  await consolidateVvipInDb(conn, 'ekdujekeliye_test_oct25', eventDoc);

  await conn.close();
  console.log('\nAll databases consolidated successfully with exact event venue and details from DB!');
}

run().catch(err => {
  console.error('Fatal error during consolidation:', err);
  process.exit(1);
});
