import fs from 'fs';
import mongoose from 'mongoose';

async function main() {
  const envContent = fs.readFileSync('backend/.env', 'utf-8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      process.env[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
    }
  }

  const uri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
  await mongoose.connect(uri);
  console.log('[Transfer] Connected to DB:', mongoose.connection.name);

  const { FreeSeatLink } = await import('../src/models/FreeSeatLink.js');
  const { Team100Member } = await import('../src/models/Team100Member.js');
  const octDb = mongoose.connection.useDb('ekdujekeliye_oct25');
  const OctFreeSeatLink = octDb.models.FreeSeatLink || octDb.model('FreeSeatLink', FreeSeatLink.schema);

  // 1. Transfer WOW AD
  console.log('\n--- Transferring "wow ad" (Code: WOW) ---');
  await Team100Member.updateOne(
    { referralCode: 'WOW' },
    { $set: { status: 'TRANSFERRED', notes: 'Transferred to Free Seats 999 Heartbeat tier' } }
  );
  await octDb.collection('team100_members').updateOne(
    { referralCode: 'WOW' },
    { $set: { status: 'TRANSFERRED', notes: 'Transferred to Free Seats 999 Heartbeat tier' } }
  ).catch(() => {});

  const wowDoc = {
    name: 'wow ad',
    code: 'wow',
    linkType: 'GUEST_CUSTOM_TIER',
    category: 'GUEST',
    programId: 'prog-25oct-mega-seminar-2026',
    programName: 'Ek Duje Ke Liye World Record Couple Seminar',
    programDate: '2026-10-25',
    targetZoneId: 'zone-heartbeat',
    targetZoneName: 'Heartbeat (હાર્ટબીટ પાસ)',
    targetPrice: 999,
    gate: 'Gate C/D',
    maxSeats: 5,
    usedSeats: 0,
    status: 'ACTIVE',
    notes: 'Transferred from Team 100 (Phone: 9712940222)',
    createdBy: 'admin'
  };

  const savedWow = await FreeSeatLink.findOneAndUpdate(
    { code: 'wow' },
    { $set: wowDoc },
    { upsert: true, new: true }
  );
  await OctFreeSeatLink.findOneAndUpdate(
    { code: 'wow' },
    { $set: wowDoc },
    { upsert: true, new: true }
  ).catch(() => {});
  console.log('[Transfer] Successfully created FreeSeatLink for wow ad:', savedWow.code, `(${savedWow.maxSeats} seats)`);

  // 2. Transfer D KHUSHALBHAI JEWELLERS
  console.log('\n--- Transferring "d khushalbhai jewellers" (Code: D) ---');
  await Team100Member.updateOne(
    { referralCode: 'D' },
    { $set: { status: 'TRANSFERRED', notes: 'Transferred to Free Seats 999 Heartbeat tier' } }
  );
  await octDb.collection('team100_members').updateOne(
    { referralCode: 'D' },
    { $set: { status: 'TRANSFERRED', notes: 'Transferred to Free Seats 999 Heartbeat tier' } }
  ).catch(() => {});

  const dDoc = {
    name: 'd khushalbhai jewellers',
    code: 'd',
    linkType: 'GUEST_2999',
    category: 'GUEST',
    programId: 'prog-25oct-mega-seminar-2026',
    programName: 'Ek Duje Ke Liye World Record Couple Seminar',
    programDate: '2026-10-25',
    targetZoneId: 'zone-pure-love',
    targetZoneName: 'Pure Love (પ્યોર લવ પાસ)',
    targetPrice: 2999,
    gate: 'Gate B (VIP)',
    maxSeats: 20,
    usedSeats: 0,
    status: 'ACTIVE',
    notes: 'Transferred from Team 100 - VIP Guest 2999 (Phone: 7046008303)',
    createdBy: 'admin'
  };

  const savedD = await FreeSeatLink.findOneAndUpdate(
    { code: 'd' },
    { $set: dDoc },
    { upsert: true, new: true }
  );
  await OctFreeSeatLink.findOneAndUpdate(
    { code: 'd' },
    { $set: dDoc },
    { upsert: true, new: true }
  ).catch(() => {});
  console.log('[Transfer] Successfully created FreeSeatLink for d khushalbhai jewellers:', savedD.code, `(${savedD.maxSeats} seats)`);

  console.log('\n[Transfer Complete] Both links successfully transferred to Free Seats!');
  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
