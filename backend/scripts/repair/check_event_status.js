import mongoose from 'mongoose';
import fs from 'fs';

// Read .env safely
const envContent = fs.readFileSync('.env', 'utf-8');
const envVars = {};
envContent.split('\n').forEach(line => {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
    const idx = trimmed.indexOf('=');
    envVars[trimmed.substring(0, idx).trim()] = trimmed.substring(idx + 1).trim();
  }
});

const mongoUri = envVars.MONGO_URI || process.env.MONGO_URI;
if (!mongoUri) {
  console.error('MONGO_URI is not set in .env');
  process.exit(1);
}
console.log('Using Mongo URI (sanitized):', mongoUri.replace(/:([^:@]+)@/, ':****@'));

async function run() {
  const primaryConn = await mongoose.createConnection(mongoUri).asPromise();
  console.log('Connected to primary DB:', primaryConn.name);

  const oct25Uri = mongoUri.replace(/\/[^/?]+(\?|$)/, '/ekdujekeliye_test_oct25$1');
  const oct25Conn = await mongoose.createConnection(oct25Uri).asPromise();
  console.log('Connected to oct25 DB:', oct25Conn.name);

  const EventSchema = new mongoose.Schema({}, { strict: false, collection: 'program' });
  const PrimaryEvent = primaryConn.model('Event', EventSchema);
  const Oct25Event = oct25Conn.model('Event', EventSchema);

  const primaryRecords = await PrimaryEvent.find({
    $or: [{ id: 'prog-25oct-mega-seminar-2026' }, { slug: 'couple-seminar-25-october-2026' }]
  }).lean();

  console.log('--- Primary DB Records ---');
  console.log('Count:', primaryRecords.length);
  primaryRecords.forEach(r => {
    console.log(JSON.stringify(r, null, 2));
  });

  const oct25Records = await Oct25Event.find({
    $or: [{ id: 'prog-25oct-mega-seminar-2026' }, { slug: 'couple-seminar-25-october-2026' }]
  }).lean();

  console.log('--- Oct25 DB Records ---');
  console.log('Count:', oct25Records.length);
  oct25Records.forEach(r => {
    console.log({
      _id: r._id,
      id: r.id,
      slug: r.slug,
      status: r.status,
      isRegistrationOpen: r.isRegistrationOpen,
      isHousefull: r.isHousefull,
      isPaymentEnabled: r.isPaymentEnabled
    });
  });

  await primaryConn.close();
  await oct25Conn.close();

  if (envVars.PROD_MONGO_URI) {
    const prodConn = await mongoose.createConnection(envVars.PROD_MONGO_URI).asPromise();
    console.log('Connected to Prod Primary DB:', prodConn.name);
    const ProdEvent = prodConn.model('Event', EventSchema);
    const prodRecords = await ProdEvent.find({
      $or: [{ id: 'prog-25oct-mega-seminar-2026' }, { slug: 'couple-seminar-25-october-2026' }]
    }).lean();
    console.log('--- Prod Primary DB Records ---');
    console.log('Count:', prodRecords.length);
    prodRecords.forEach(r => console.log({ id: r.id, slug: r.slug, status: r.status }));
    await prodConn.close();
  }

  process.exit(0);
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
