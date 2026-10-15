import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// 1. Resolve MongoDB URI
const candidatePaths = [
  path.resolve('.env'),
  path.resolve('backend', '.env')
];
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf-8');
    envContent.split('\n').forEach(line => {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
        const idx = trimmed.indexOf('=');
        const key = trimmed.substring(0, idx).trim();
        const val = trimmed.substring(idx + 1).trim();
        if (!process.env[key]) process.env[key] = val;
      }
    });
    break;
  }
}

const MONGO_URI = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
if (!MONGO_URI) {
  console.error('MONGO_URI is not set in environment.');
  process.exit(1);
}

// 2. Authoritative list of 12 historical & TBA programs
const HISTORICAL_PROGRAMS = [
  {
    id: 'prog-2026-06-27',
    sequenceNumber: 101,
    name: 'Ek Duje Ke Liye - Jamnaba Bhavan',
    shortName: 'Jamnaba Bhavan',
    slug: 'surat-27-june-2026',
    city: 'Surat',
    venue: 'Jamna Baa Bhavan, Surat',
    venueAddress: 'Jamna Baa Bhavan, Surat',
    capacity: 460,
    price: 1000,
    date: '2026-06-27',
    time: '8:30 PM',
    status: 'completed',
    isDateFinal: true,
    visibleToAdmin: true,
    visibleToPublic: false,
    visibleToStaff: false,
    isInquiryClosed: true,
    isRegistrationOpen: false,
    isPaymentEnabled: false
  },
  {
    id: 'prog-2026-07-10',
    sequenceNumber: 102,
    name: 'Ek Duje Ke Liye - Jamnaba Bhavan',
    shortName: 'Jamnaba Bhavan',
    slug: 'surat-10-july-2026',
    city: 'Surat',
    venue: 'Jamna Baa Bhavan, Surat',
    venueAddress: 'Jamna Baa Bhavan, Surat',
    capacity: 460,
    price: 1000,
    date: '2026-07-10',
    time: '8:30 PM',
    status: 'completed',
    isDateFinal: true,
    visibleToAdmin: true,
    visibleToPublic: false,
    visibleToStaff: false,
    isInquiryClosed: true,
    isRegistrationOpen: false,
    isPaymentEnabled: false
  },
  {
    id: 'prog-2026-07-24',
    sequenceNumber: 103,
    name: 'Ek Duje Ke Liye - Jamnaba Bhavan',
    shortName: 'Jamnaba Bhavan',
    slug: 'surat-24-july-2026',
    city: 'Surat',
    venue: 'Jamna Baa Bhavan, Surat',
    venueAddress: 'Jamna Baa Bhavan, Surat',
    capacity: 460,
    price: 1000,
    date: '2026-07-24',
    time: '8:30 PM',
    status: 'completed',
    isDateFinal: true,
    visibleToAdmin: true,
    visibleToPublic: false,
    visibleToStaff: false,
    isInquiryClosed: true,
    isRegistrationOpen: false,
    isPaymentEnabled: false
  },
  {
    id: 'prog-2026-08-04',
    sequenceNumber: 104,
    name: 'Ek Duje Ke Liye - Atal Bihari Vajpayee Auditorium',
    shortName: 'Atal Bihari Vajpayee Katargam',
    slug: 'surat-4-august-2026',
    city: 'Surat',
    venue: 'Atal Bihari Vajpayee Auditorium, Katargam, Surat',
    venueAddress: 'Atal Bihari Vajpayee Auditorium, Katargam, Surat',
    capacity: 500,
    price: 1000,
    date: '2026-08-04',
    time: '8:30 PM',
    status: 'completed',
    isDateFinal: true,
    visibleToAdmin: true,
    visibleToPublic: false,
    visibleToStaff: false,
    isInquiryClosed: true,
    isRegistrationOpen: false,
    isPaymentEnabled: false
  },
  {
    id: 'prog-1784728718428',
    sequenceNumber: 105,
    name: 'Ek Duje Ke Liye - Sardar Smruti Bhavan',
    shortName: 'Sardar Smruti Bhavan',
    slug: 'surat-7-august-2026',
    city: 'Surat',
    venue: 'Ek Duje Ke Liye - Sardar Smruti Bhavan',
    venueAddress: 'Sardar Smruti Bhavan, Surat',
    capacity: 600,
    price: 1000,
    date: '2026-08-07',
    time: '8:30 PM',
    status: 'completed',
    isDateFinal: true,
    visibleToAdmin: true,
    visibleToPublic: false,
    visibleToStaff: false,
    isInquiryClosed: true,
    isRegistrationOpen: false,
    isPaymentEnabled: false
  },
  {
    id: 'prog-1785566789678',
    sequenceNumber: 106,
    name: 'Ek Duje Ke Liye - Jamnaba Bhavan',
    shortName: 'Jamnaba Bhavan',
    slug: 'surat-9-august-2026',
    city: 'Surat',
    venue: 'Ek Duje Ke Liye - Jamnaba Bhavan',
    venueAddress: 'Jamna Baa Bhavan, Surat',
    capacity: 460,
    price: 1000,
    date: '2026-08-09',
    time: '8:30 PM',
    status: 'completed',
    isDateFinal: true,
    visibleToAdmin: true,
    visibleToPublic: false,
    visibleToStaff: false,
    isInquiryClosed: true,
    isRegistrationOpen: false,
    isPaymentEnabled: false
  },
  {
    id: 'prog-1786621655629',
    sequenceNumber: 107,
    name: 'Ek Duje Ke Liye - Jamnaba Bhavan',
    shortName: 'Jamnaba Bhavan',
    slug: 'surat-21-august-2026',
    city: 'Surat',
    venue: 'Ek Duje Ke Liye - Jamnaba Bhavan',
    venueAddress: 'Jamna Baa Bhavan, Surat',
    capacity: 460,
    price: 1000,
    date: '2026-08-21',
    time: '8:30 PM',
    status: 'completed',
    isDateFinal: true,
    visibleToAdmin: true,
    visibleToPublic: false,
    visibleToStaff: false,
    isInquiryClosed: true,
    isRegistrationOpen: false,
    isPaymentEnabled: false
  },
  {
    id: 'prog-1786622570507',
    sequenceNumber: 108,
    name: 'Ek Duje Ke Liye - Sardar Smruti Bhavan',
    shortName: 'Sardar Smruti Bhavan',
    slug: 'surat-27-august-2026',
    city: 'Surat',
    venue: 'Ek Duje Ke Liye - Sardar Smruti Bhavan',
    venueAddress: 'Sardar Smruti Bhavan, Surat',
    capacity: 600,
    price: 1000,
    date: '2026-08-27',
    time: '8:30 PM',
    status: 'completed',
    isDateFinal: true,
    visibleToAdmin: true,
    visibleToPublic: false,
    visibleToStaff: false,
    isInquiryClosed: true,
    isRegistrationOpen: false,
    isPaymentEnabled: false
  },
  {
    id: 'prog-2026-09-07',
    sequenceNumber: 109,
    name: 'Ek Duje Ke Liye - Sardar Patel Smruti Bhavan',
    shortName: 'Sardar Patel Smruti Bhavan',
    slug: 'surat-7-september-2026',
    city: 'Surat',
    venue: 'Sardar Patel Smruti Bhavan, Varachha, Surat',
    venueAddress: 'Sardar Patel Smruti Bhavan, Varachha, Surat',
    capacity: 1184,
    price: 1500,
    date: '2026-09-07',
    time: '8:30 PM',
    status: 'completed',
    isDateFinal: true,
    visibleToAdmin: true,
    visibleToPublic: false,
    visibleToStaff: false,
    isInquiryClosed: true,
    isRegistrationOpen: false,
    isPaymentEnabled: false
  },
  {
    id: 'prog-2026-09-11',
    sequenceNumber: 110,
    name: 'Ek Duje Ke Liye - Sardar Patel Smruti Bhavan',
    shortName: 'Sardar Patel Smruti Bhavan',
    slug: 'surat-11-september-2026',
    city: 'Surat',
    venue: 'Sardar Patel Smruti Bhavan, Varachha, Surat',
    venueAddress: 'Sardar Patel Smruti Bhavan, Varachha, Surat',
    capacity: 1184,
    price: 1500,
    date: '2026-09-11',
    time: '8:30 PM',
    status: 'completed',
    isDateFinal: true,
    visibleToAdmin: true,
    visibleToPublic: false,
    visibleToStaff: false,
    isInquiryClosed: true,
    isRegistrationOpen: false,
    isPaymentEnabled: false
  },
  {
    id: 'prog-2026-09-19',
    sequenceNumber: 111,
    name: 'Ek Duje Ke Liye - Zaverchand Meghani Auditorium',
    shortName: 'Zaverchand Meghani Bhavnagar',
    slug: 'bhavnagar-19-september-2026',
    city: 'Bhavnagar',
    venue: 'Zaverchand Meghani Auditorium, Sardarnagar, Bhavnagar',
    venueAddress: 'Zaverchand Meghani Auditorium, Sardarnagar, Bhavnagar',
    capacity: 1100,
    price: 1500,
    date: '2026-09-19',
    time: '8:30 PM',
    status: 'completed',
    isDateFinal: true,
    visibleToAdmin: true,
    visibleToPublic: false,
    visibleToStaff: false,
    isInquiryClosed: true,
    isRegistrationOpen: false,
    isPaymentEnabled: false
  },
  {
    id: 'prog-1785924307713',
    sequenceNumber: 112,
    name: 'Ek Duje Ke Liye (Date To Be Announced)',
    shortName: 'Date TBA Surat',
    slug: 'surat-date-to-be-announced',
    city: 'Surat',
    venue: 'Ek Duje Ke Liye (Date To Be Announced)',
    venueAddress: 'Surat',
    capacity: 1000,
    price: 1000,
    date: 'TBD',
    time: '8:30 PM',
    status: 'date_tba',
    isDateFinal: false,
    visibleToAdmin: true,
    visibleToPublic: false,
    visibleToStaff: false,
    isInquiryClosed: false,
    isRegistrationOpen: false,
    isPaymentEnabled: false
  }
];

async function main() {
  console.log('Connecting to MongoDB...');
  const conn = await mongoose.createConnection(MONGO_URI, { family: 4 }).asPromise();
  const db = conn.useDb('ekdujekeliye');
  const programCol = db.collection('program');

  console.log(`Checking existing programs in ekdujekeliye.program...`);
  const existingCount = await programCol.countDocuments();
  console.log(`Found ${existingCount} documents in ekdujekeliye.program.`);

  let restoredCount = 0;
  for (const prog of HISTORICAL_PROGRAMS) {
    const filter = { id: prog.id };
    const update = {
      $set: {
        ...prog,
        updatedAt: new Date()
      },
      $setOnInsert: {
        createdAt: new Date()
      }
    };
    const res = await programCol.updateOne(filter, update, { upsert: true });
    if (res.upsertedCount > 0) {
      console.log(`[RESTORED] ${prog.id} (${prog.date}) - ${prog.name}`);
      restoredCount++;
    } else {
      console.log(`[UPDATED/SYNCED] ${prog.id} (${prog.date}) - ${prog.name}`);
    }
  }

  const finalCount = await programCol.countDocuments();
  console.log(`\nOperation Complete:`);
  console.log(`Restored/Inserted: ${restoredCount}`);
  console.log(`Total programs in ekdujekeliye.program now: ${finalCount}`);

  await conn.close();
}

main().catch(err => {
  console.error('Error during restoration:', err);
  process.exit(1);
});
