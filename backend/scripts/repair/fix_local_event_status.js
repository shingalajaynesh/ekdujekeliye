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

async function run() {
  const primaryConn = await mongoose.createConnection(mongoUri).asPromise();
  console.log('Connected to primary DB:', primaryConn.name);

  const EventSchema = new mongoose.Schema({}, { strict: false, collection: 'program' });
  const PrimaryEvent = primaryConn.model('Event', EventSchema);

  const result = await PrimaryEvent.updateMany(
    { $or: [{ id: 'prog-25oct-mega-seminar-2026' }, { slug: 'couple-seminar-25-october-2026' }] },
    {
      $set: {
        status: 'upcoming',
        isActive: true,
        isRegistrationOpen: true,
        isInquiryClosed: false,
        isPaymentEnabled: true,
        updatedAt: new Date()
      }
    }
  );

  console.log('Updated records in primary DB:', result.modifiedCount);

  // Verify
  const verified = await PrimaryEvent.find({
    $or: [{ id: 'prog-25oct-mega-seminar-2026' }, { slug: 'couple-seminar-25-october-2026' }]
  }).lean();

  verified.forEach(r => {
    console.log(`[Primary DB] ${r.id} (${r.slug}) -> status: ${r.status}, isRegistrationOpen: ${r.isRegistrationOpen}`);
  });

  await primaryConn.close();
  process.exit(0);
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
