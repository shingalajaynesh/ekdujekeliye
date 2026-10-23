import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

const envPath = path.resolve(process.cwd(), '.env');
const envContent = fs.readFileSync(envPath, 'utf-8');
let testMongoUri = '';
for (const line of envContent.split('\n')) {
  const trimmed = line.trim();
  if (trimmed.startsWith('MONGO_URI=')) {
    testMongoUri = trimmed.substring(trimmed.indexOf('=') + 1).trim();
    break;
  }
}

if (!testMongoUri) {
  console.error('No MONGO_URI found in .env');
  process.exit(1);
}

const prodMongoUri = testMongoUri.replace('ekdujekeliye_test', 'ekdujekeliye');

async function updateJasubhaiLink() {
  console.log('\n============================================================');
  console.log('UPDATING JASUBHAI BOMBAY FREE SEAT LINK TO 9 COUPLES');
  console.log('============================================================\n');

  for (const [envName, uri] of [['PROD', prodMongoUri], ['TEST', testMongoUri]]) {
    console.log(`\nConnecting to ${envName}...`);
    const conn = await mongoose.createConnection(uri, { family: 4 }).asPromise();
    const primaryDbName = envName === 'PROD' ? 'ekdujekeliye' : 'ekdujekeliye_test';
    const octDbName = envName === 'PROD' ? 'ekdujekeliye_oct25' : 'ekdujekeliye_test_oct25';

    const dbs = [
      { name: primaryDbName, db: conn.useDb(primaryDbName) },
      { name: octDbName, db: conn.useDb(octDbName) }
    ];

    for (const { name, db } of dbs) {
      console.log(`\n--- [${envName}] Updating in DB: ${name} ---`);

      // 1. Find existing
      const existing = await db.collection('free_seat_links').findOne({ code: 'jasubhaibombay' });
      if (!existing && envName === 'TEST') {
        console.log(`Link jasubhaibombay does not exist in TEST ${name}, syncing copy from PROD.`);
        // Copy structure to test so test environment has it too
        await db.collection('free_seat_links').insertOne({
          name: 'Jasubhai Bombay',
          code: 'jasubhaibombay',
          linkType: 'GUEST_CUSTOM_TIER',
          category: 'GUEST',
          programId: 'prog-25oct-mega-seminar-2026',
          programName: 'Ek Duje Ke Liye World Record Couple Seminar',
          programDate: '2026-10-25',
          targetZoneId: 'zone-warm-hug',
          targetZoneName: 'Warm Hug',
          targetPrice: 1499,
          gate: 'Gate C1 - C2',
          maxSeats: 9,
          usedSeats: 0,
          status: 'ACTIVE',
          notes: 'Jasubhai Bombay Custom Free Pass Link (Warm Hug ₹1499) - 9 Couples',
          createdBy: 'superadmin',
          createdAt: new Date(),
          updatedAt: new Date()
        });
      } else if (existing) {
        console.log(`Before update in ${name}: maxSeats=${existing.maxSeats}, status=${existing.status}, usedSeats=${existing.usedSeats}`);

        const result = await db.collection('free_seat_links').findOneAndUpdate(
          { code: 'jasubhaibombay' },
          {
            $set: {
              maxSeats: 9,
              status: 'ACTIVE',
              updatedAt: new Date()
            }
          },
          { returnDocument: 'after' }
        );

        console.log(`After update in ${name}: maxSeats=${result?.maxSeats}, status=${result?.status}, usedSeats=${result?.usedSeats}`);
      }

      // 2. Count current registered couples
      const regCount = await db.collection('submission').countDocuments({
        $or: [
          { freeSeatLinkCode: 'jasubhaibombay' },
          { vipLinkCode: 'jasubhaibombay' }
        ],
        isDeleted: { $ne: true }
      });
      console.log(`Active registered couples in ${name}: ${regCount} / 9 (Remaining: ${Math.max(0, 9 - regCount)})`);
    }

    await conn.close();
  }

  console.log('\n============================================================');
  console.log('SUCCESS: jasubhaibombay link successfully updated to 9 couples in PRODUCTION & TEST!');
  console.log('============================================================\n');
}

updateJasubhaiLink().catch(err => {
  console.error('Update failed:', err);
  process.exit(1);
});
