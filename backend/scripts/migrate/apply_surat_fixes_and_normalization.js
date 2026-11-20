import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import { env } from '../../src/config/env.js';

async function run() {
  const isApply = process.argv.includes('--apply');
  console.log(`\n======================================================`);
  console.log(`APPLY SURAT FIXES & RECORD NORMALIZATION`);
  console.log(`MODE: ${isApply ? '🚨 LIVE MUTATION (--apply)' : '🔍 DRY RUN (Preview only)'}`);
  console.log(`======================================================\n`);

  const conn = await mongoose.createConnection(env.PROD_MONGO_URI, { family: 4 }).asPromise();
  const db = conn.useDb('ekdujekeliye');
  console.log('Connected to ekdujekeliye database.\n');

  const SubCollection = db.collection('submission');
  const PassCollection = db.collection('passes');
  const PayCollection = db.collection('payments');
  const CounterCol = db.collection('counter');
  const CountersCol = db.collection('counters');

  // --- 1. UPDATE ZONE SUBTITLES IN PROGRAMS & PROGRAM ---
  console.log('--- 1. Updating Pure Love Subtitle (Removing "100 Seats") ---');
  for (const colName of ['programs', 'program']) {
    const col = db.collection(colName);
    const docs = await col.find({ id: { $in: ['prog-2026-12-06', 'prog-2026-12-13'] } }).toArray();
    for (const doc of docs) {
      const zonesField = doc.zones ? 'zones' : (doc.seatingZones ? 'seatingZones' : null);
      if (!zonesField) continue;
      const zones = doc[zonesField];
      let modified = false;
      for (const z of zones) {
        if (z.id === 'zone-pure-love') {
          console.log(`  [${colName}] Event ${doc.id} - Current Pure Love subtitle: "${z.subtitle}"`);
          z.subtitle = 'પ્રીમિયમ કપલ પાસ (Premium Couple Pass)';
          modified = true;
        }
      }
      if (modified) {
        console.log(`  -> Will update ${colName} ${doc.id} Pure Love subtitle to: "પ્રીમિયમ કપલ પાસ (Premium Couple Pass)"`);
        if (isApply) {
          await col.updateOne({ _id: doc._id }, { $set: { [zonesField]: zones } });
          console.log(`  ✓ Updated ${colName} ${doc.id}!`);
        }
      }
    }
  }

  // --- 2. NORMALIZE EK09-17 TO NEXT ATOMIC CANONICAL EK09-WH-* ---
  console.log('\n--- 2. Normalizing Transition Record EK09-17 to Canonical EK09-WH-* ---');
  const ek17 = await SubCollection.findOne({ inquiryId: 'EK09-17' });
  if (ek17) {
    console.log(`  Found EK09-17: ${ek17.husbandName} & ${ek17.wifeName} (${ek17.phoneNumber})`);
    
    // Check current counter to determine next ID
    const currentCounter = await CounterCol.findOne({ name: 'inquiryNumber_prog-2026-12-06_WH' });
    const currentSeq = currentCounter?.seq || 36;
    const nextSeq = currentSeq + 1;
    const newInquiryId = `EK09-WH-${String(nextSeq).padStart(3, '0')}`;
    console.log(`  -> Next available atomic canonical ID: ${newInquiryId}`);
    console.log(`  -> previousInquiryId: EK09-17`);

    if (isApply) {
      // 1. Atomically advance the counter
      await CounterCol.updateOne(
        { name: 'inquiryNumber_prog-2026-12-06_WH' },
        { $set: { seq: nextSeq } },
        { upsert: true }
      );
      await CountersCol.updateOne(
        { name: 'inquiryNumber_prog-2026-12-06_WH' },
        { $set: { seq: nextSeq } },
        { upsert: true }
      );
      console.log(`  ✓ Advanced counters to seq = ${nextSeq}`);

      // 2. Update submission
      await SubCollection.updateOne(
        { _id: ek17._id },
        {
          $set: {
            inquiryId: newInquiryId,
            previousInquiryId: 'EK09-17',
            zoneId: 'zone-warm-hug',
            zoneName: 'Warm Hug',
            zonePrice: 1500,
            updatedAt: new Date().toISOString()
          }
        }
      );
      console.log(`  ✓ Normalized submission EK09-17 to ${newInquiryId}!`);

      // 3. Update any payments or passes referencing EK09-17
      const payRes = await PayCollection.updateMany(
        { inquiryId: 'EK09-17' },
        { $set: { inquiryId: newInquiryId, previousInquiryId: 'EK09-17' } }
      );
      console.log(`  ✓ Updated payments referencing EK09-17: ${payRes.modifiedCount}`);

      const passRes = await PassCollection.updateMany(
        { $or: [{ inquiryId: 'EK09-17' }, { registrationId: 'EK09-17' }] },
        { $set: { inquiryId: newInquiryId, registrationId: newInquiryId, previousInquiryId: 'EK09-17' } }
      );
      console.log(`  ✓ Updated passes referencing EK09-17: ${passRes.modifiedCount}`);
    }
  } else {
    console.log('  Record EK09-17 not found (already normalized).');
  }

  // --- 3. RECONCILE EK09-WH-026 ---
  console.log('\n--- 3. Reconciling EK09-WH-026 Zone ---');
  const ek26 = await SubCollection.findOne({ inquiryId: 'EK09-WH-026' });
  if (ek26 && ek26.zoneId !== 'zone-warm-hug') {
    console.log(`  Found EK09-WH-026 with zoneId=${ek26.zoneId}, zonePrice=${ek26.zonePrice}, amount=${ek26.payment?.amount}`);
    console.log(`  -> Resetting to zoneId='zone-warm-hug', zoneName='Warm Hug', zonePrice=1500, payment.amount=1500`);
    if (isApply) {
      await SubCollection.updateOne(
        { _id: ek26._id },
        {
          $set: {
            zoneId: 'zone-warm-hug',
            zoneName: 'Warm Hug',
            zonePrice: 1500,
            'payment.amount': 1500,
            updatedAt: new Date().toISOString()
          }
        }
      );
      console.log(`  ✓ Reconciled EK09-WH-026!`);
    }
  } else {
    console.log('  EK09-WH-026 is already clean.');
  }

  await conn.close();
  console.log(`\n======================================================`);
  console.log(isApply ? 'MUTATION COMPLETED SUCCESSFULLY!' : 'DRY RUN FINISHED. Pass --apply to execute.');
  console.log(`======================================================\n`);
}

run().catch(console.error);
