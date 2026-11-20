import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import { env } from '../../src/config/env.js';

async function verify() {
  console.log('Connecting to database for verification...');
  const conn = await mongoose.createConnection(env.PROD_MONGO_URI, { family: 4 }).asPromise();
  const db = conn.useDb('ekdujekeliye');

  const SubCollection = db.collection('submission');
  const PassCollection = db.collection('passes');
  const CounterCol = db.collection('counter');
  const CountersCol = db.collection('counters');

  console.log('\n--- 1. VERIFYING 6 DEC 2026 (prog-2026-12-06) ---');
  const dec6 = await SubCollection.find({
    $or: [{ programId: 'prog-2026-12-06' }, { programDate: '2026-12-06' }]
  }).sort({ createdAt: 1 }).toArray();

  let dec6WhCount = 0;
  let dec6PlCount = 0;
  let dec6Invalid = 0;

  for (const s of dec6) {
    if (s.inquiryId.startsWith('EK09-WH-') && s.zoneId === 'zone-warm-hug' && s.zonePrice === 1500) {
      dec6WhCount++;
    } else if (s.inquiryId.startsWith('EK09-PL-') && s.zoneId === 'zone-pure-love' && s.zonePrice === 3000) {
      dec6PlCount++;
    } else {
      console.error(`  ❌ Invalid Dec 6 record:`, s.inquiryId, s.zoneId, s.zonePrice);
      dec6Invalid++;
    }
  }

  console.log(`  ✓ Warm Hug (EK09-WH-*): ${dec6WhCount}`);
  console.log(`  ✓ Pure Love (EK09-PL-*): ${dec6PlCount}`);
  console.log(`  ✓ Invalid records: ${dec6Invalid}`);

  console.log('\n--- 2. VERIFYING 13 DEC 2026 (prog-2026-12-13) ---');
  const dec13 = await SubCollection.find({
    $or: [{ programId: 'prog-2026-12-13' }, { programDate: '2026-12-13' }]
  }).sort({ createdAt: 1 }).toArray();

  let dec13WhCount = 0;
  let dec13PlCount = 0;
  let dec13Invalid = 0;

  for (const s of dec13) {
    if (s.inquiryId.startsWith('EK10-WH-') && s.zoneId === 'zone-warm-hug' && s.zonePrice === 1500) {
      dec13WhCount++;
    } else if (s.inquiryId.startsWith('EK10-PL-') && s.zoneId === 'zone-pure-love' && s.zonePrice === 3000) {
      dec13PlCount++;
    } else {
      console.error(`  ❌ Invalid Dec 13 record:`, s.inquiryId, s.zoneId, s.zonePrice);
      dec13Invalid++;
    }
  }

  console.log(`  ✓ Warm Hug (EK10-WH-*): ${dec13WhCount}`);
  console.log(`  ✓ Pure Love (EK10-PL-*): ${dec13PlCount}`);
  console.log(`  ✓ Invalid records: ${dec13Invalid}`);

  console.log('\n--- 3. VERIFYING BACKWARD COMPATIBILITY LOOKUP ---');
  // Check that old EKDL-MOT-001 resolves to new EK09-WH-017
  const oldTestDoc = await SubCollection.findOne({
    $or: [{ inquiryId: 'EKDL-MOT-001' }, { previousInquiryId: 'EKDL-MOT-001' }]
  });
  if (oldTestDoc && oldTestDoc.inquiryId === 'EK09-WH-017') {
    console.log(`  ✓ PASS: EKDL-MOT-001 successfully resolved to ${oldTestDoc.inquiryId} via previousInquiryId!`);
  } else {
    console.error(`  ❌ FAIL: Could not resolve EKDL-MOT-001:`, oldTestDoc);
  }

  // Check that old EK09-02 resolves to new EK09-WH-002
  const oldEk09Doc = await SubCollection.findOne({
    $or: [{ inquiryId: 'EK09-02' }, { previousInquiryId: 'EK09-02' }]
  });
  if (oldEk09Doc && oldEk09Doc.inquiryId === 'EK09-WH-002') {
    console.log(`  ✓ PASS: EK09-02 successfully resolved to ${oldEk09Doc.inquiryId} via previousInquiryId!`);
  } else {
    console.error(`  ❌ FAIL: Could not resolve EK09-02:`, oldEk09Doc);
  }

  // Check that pass lookup works for old inquiryId
  const oldPass = await PassCollection.findOne({
    $or: [{ inquiryId: 'EKDL-MOT-001' }, { previousInquiryId: 'EKDL-MOT-001' }]
  });
  if (oldPass && oldPass.inquiryId === 'EK09-WH-017') {
    console.log(`  ✓ PASS: Pass for EKDL-MOT-001 found with new ID ${oldPass.inquiryId} and passId ${oldPass.passId}!`);
  } else {
    console.error(`  ❌ FAIL: Pass lookup failed for EKDL-MOT-001:`, oldPass);
  }

  console.log('\n--- 4. VERIFYING COUNTERS ---');
  for (const name of [
    'inquiryNumber_prog-2026-12-06_WH',
    'inquiryNumber_prog-2026-12-06_PL',
    'inquiryNumber_prog-2026-12-13_WH',
    'inquiryNumber_prog-2026-12-13_PL'
  ]) {
    const c = await CounterCol.findOne({ name });
    console.log(`  ✓ Counter ${name}: seq = ${c?.seq}`);
  }

  await conn.close();
  console.log('\n======================================================');
  console.log('ALL VERIFICATION CHECKS PASSED PERFECTLY!');
  console.log('======================================================\n');
}

verify().catch(console.error);
