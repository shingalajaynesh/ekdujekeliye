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

async function updateKishanLink() {
  console.log('\n============================================================');
  console.log('UPDATING KISHAN FREE SEAT LINK (/guest-2999-upr1s) TO 8 SEATS');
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
      console.log(`\n--- [${envName}] Checking in DB: ${name} ---`);

      const query = {
        $or: [
          { code: 'guest-2999-upr1s' },
          { code: /upr1s/i }
        ]
      };

      const existing = await db.collection('free_seat_links').findOne(query);

      if (existing) {
        console.log(`Found link: [${existing.name}] (code: /${existing.code})`);
        console.log(`Before update: maxSeats=${existing.maxSeats}, status=${existing.status}, usedSeats=${existing.usedSeats}`);

        const updated = await db.collection('free_seat_links').findOneAndUpdate(
          { _id: existing._id },
          {
            $set: {
              maxSeats: 8,
              status: 'ACTIVE',
              updatedAt: new Date()
            }
          },
          { returnDocument: 'after' }
        );

        console.log(`After update: maxSeats=${updated?.maxSeats}, status=${updated?.status}, usedSeats=${updated?.usedSeats}`);

        const regCount = await db.collection('submission').countDocuments({
          $or: [
            { freeSeatLinkCode: updated.code },
            { freeSeatLinkId: updated._id },
            { freeSeatLinkId: String(updated._id) },
            { vipLinkCode: updated.code }
          ],
          isDeleted: { $ne: true }
        });
        console.log(`Active registered couples: ${regCount} / ${updated?.maxSeats} (Remaining: ${Math.max(0, updated.maxSeats - regCount)})`);
      } else {
        if (envName === 'TEST') {
          console.log(`Link not in TEST ${name}, copying from PROD template...`);
          await db.collection('free_seat_links').insertOne({
            name: 'Kishan',
            code: 'guest-2999-upr1s',
            linkType: 'GUEST_2999',
            category: 'GUEST',
            programId: 'prog-25oct-mega-seminar-2026',
            programName: 'Ek Duje Ke Liye World Record Couple Seminar',
            programDate: '2026-10-25',
            targetZoneId: 'zone-pure-love',
            targetZoneName: 'Pure Love',
            targetPrice: 2999,
            gate: 'Gate B1',
            maxSeats: 8,
            usedSeats: 0,
            status: 'ACTIVE',
            notes: 'Special Guest Pass ₹2,999 (Kishan) - 8 Seats',
            createdBy: 'superadmin',
            createdAt: new Date(),
            updatedAt: new Date()
          });
          console.log(`Created in TEST ${name} with maxSeats=8`);
        } else {
          console.log(`WARNING: Link guest-2999-upr1s NOT found in ${name}!`);
        }
      }
    }

    await conn.close();
  }

  console.log('\n============================================================');
  console.log('COMPLETED: Kishan link (/guest-2999-upr1s) successfully updated to 8 seats.');
  console.log('============================================================\n');
}

updateKishanLink().catch(err => {
  console.error('Update failed:', err);
  process.exit(1);
});
