import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

const candidatePaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), 'backend', '.env')
];
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    fs.readFileSync(envPath, 'utf-8').split('\n').forEach((line) => {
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

const baseUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
if (!baseUri) {
  console.error('FATAL: No MONGO_URI');
  process.exit(1);
}

const conn = await mongoose.createConnection(baseUri, { family: 4 }).asPromise();

console.log('Connected to cluster.');

for (const dbName of ['ekdujekeliye_oct25', 'ekdujekeliye']) {
  const db = conn.useDb(dbName);
  for (const colName of ['program', 'programs']) {
    const col = db.collection(colName);
    const existing = await col.findOne({ id: 'prog-25oct-mega-seminar-2026' });
    if (existing) {
      console.log(`Found prog-25oct-mega-seminar-2026 in ${dbName}.${colName}:`);
      console.log('Current state:', {
        date: existing.date,
        status: existing.status,
        visibleToAdmin: existing.visibleToAdmin,
        visibleToStaff: existing.visibleToStaff,
        visibleToPublic: existing.visibleToPublic,
        recordAttemptLogoUrl: existing.recordAttemptLogoUrl
      });

      // Count approved submissions
      const subCol = db.collection('submission');
      const approvedCount = await subCol.countDocuments({
        $or: [
          { programId: 'prog-25oct-mega-seminar-2026' },
          { programDate: '2026-10-25' },
          { programDate: '2026-10-01' }
        ],
        status: 'approved',
        isDeleted: { $ne: true }
      });
      console.log(`Approved submissions count in ${dbName}.submission:`, approvedCount);

      const updateResult = await col.updateOne(
        { _id: existing._id },
        {
          $set: {
            date: '2026-10-25',
            status: 'upcoming',
            isDateFinal: true,
            isRegistrationOpen: true,
            isInquiryClosed: false,
            visibleToPublic: true,
            visibleToStaff: true,
            visibleToAdmin: true,
            recordAttemptLogoUrl: '',
            bookingsCount: approvedCount > 0 ? approvedCount : existing.bookingsCount,
            updatedAt: new Date()
          }
        }
      );
      console.log(`Updated ${dbName}.${colName} result:`, updateResult);

      const verified = await col.findOne({ _id: existing._id });
      console.log('Verified updated state:', {
        date: verified.date,
        status: verified.status,
        visibleToAdmin: verified.visibleToAdmin,
        visibleToStaff: verified.visibleToStaff,
        visibleToPublic: verified.visibleToPublic,
        recordAttemptLogoUrl: verified.recordAttemptLogoUrl,
        bookingsCount: verified.bookingsCount
      });
    }
  }
}

await conn.close();
console.log('Finished successfully.');
