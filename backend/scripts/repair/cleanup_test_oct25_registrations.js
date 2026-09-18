/**
 * Purpose: Delete test registrations from the Oct 25 Mega Event database (ekdujekeliye_oct25)
 *          and reset the tier numbering sequence for Beloved (BL) and Forever Love (FL) to 0
 *          so that the first real client gets pass number 001.
 * Preserve: Deepak Ghatad (EKDL-WH-0001) in Warm Hug (WH) tier with counter remaining at 1.
 * Collections: ekdujekeliye_oct25.submission, ekdujekeliye_oct25.payments, ekdujekeliye.counter
 * Environment: production (PROD_MONGO_URI)
 */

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

const prodUri = envVars.PROD_MONGO_URI;

if (!prodUri) {
  console.error('PROD_MONGO_URI not configured in .env');
  process.exit(1);
}

const TEST_INQUIRY_IDS = [
  'EKDL-BL-001',
  'EKDL-FL-002',
  'EKDL-FL-001',
  'EKDL-FL-007',
  'EKDL-FL-003'
];

const PRESERVED_CLIENT_ID = 'EKDL-WH-0001';

async function main() {
  console.log('Connecting to MongoDB cluster...');
  const conn = await mongoose.createConnection(prodUri).asPromise();
  console.log('Connected successfully.\n');

  const oct25Conn = conn.useDb('ekdujekeliye_oct25');
  const mainConn = conn.useDb('ekdujekeliye');

  const subColl = oct25Conn.db.collection('submission');
  const payColl = oct25Conn.db.collection('payments');
  const counterColl = mainConn.db.collection('counter');

  // 1. Verify before state
  console.log('=== STEP 1: VERIFY BEFORE STATE ===');
  const allSubsBefore = await subColl.find({}).toArray();
  console.log(`Total submissions in ekdujekeliye_oct25: ${allSubsBefore.length}`);
  for (const s of allSubsBefore) {
    console.log(`- ${s.inquiryId} | ${s.husbandName} & ${s.wifeName} | ${s.phoneNumber} | Tier: ${s.zoneName || s.zoneId}`);
  }

  // Verify preserved client exists
  const preservedClient = await subColl.findOne({ inquiryId: PRESERVED_CLIENT_ID });
  if (!preservedClient) {
    console.error(`ERROR: Preserved client ${PRESERVED_CLIENT_ID} not found! Aborting.`);
    await conn.close();
    process.exit(1);
  }
  console.log(`\nVerified actual client to PRESERVE: ${preservedClient.inquiryId} (${preservedClient.husbandName} & ${preservedClient.wifeName})`);

  // 2. Delete test submissions
  console.log('\n=== STEP 2: DELETE TEST SUBMISSIONS ===');
  const deleteSubsResult = await subColl.deleteMany({ inquiryId: { $in: TEST_INQUIRY_IDS } });
  console.log(`Deleted ${deleteSubsResult.deletedCount} test submissions from ekdujekeliye_oct25.`);

  // 3. Delete test payments
  console.log('\n=== STEP 3: DELETE TEST PAYMENTS ===');
  const deletePaysResult = await payColl.deleteMany({ inquiryId: { $in: TEST_INQUIRY_IDS } });
  console.log(`Deleted ${deletePaysResult.deletedCount} test payments from ekdujekeliye_oct25.`);

  // 4. Reset counters for FL and BL tiers in ekdujekeliye.counter
  console.log('\n=== STEP 4: RESET TIER COUNTERS ===');
  const flCounter = await counterColl.findOneAndUpdate(
    { name: 'inquiryNumber_prog-25oct-mega-seminar-2026_FL' },
    { $set: { seq: 0 } },
    { returnDocument: 'after' }
  );
  console.log('Reset Forever Love (FL) counter:', flCounter ? `${flCounter.name} => seq: ${flCounter.seq}` : 'Not found by name');

  const blCounter = await counterColl.findOneAndUpdate(
    { name: 'inquiryNumber_prog-25oct-mega-seminar-2026_BL' },
    { $set: { seq: 0 } },
    { returnDocument: 'after' }
  );
  console.log('Reset Beloved (BL) counter:', blCounter ? `${blCounter.name} => seq: ${blCounter.seq}` : 'Not found by name');

  // Verify Warm Hug counter is maintained at 1
  const whCounter = await counterColl.findOne({ name: 'inquiryNumber_prog-25oct-mega-seminar-2026_WH' });
  console.log('Warm Hug (WH) counter (kept for Deepak Ghatad):', whCounter ? `${whCounter.name} => seq: ${whCounter.seq}` : 'Not found');

  // Also reset in ekdujekeliye_test just in case local testing is done
  const testConn = conn.useDb('ekdujekeliye_test');
  await testConn.db.collection('counter').updateMany(
    { name: { $in: ['inquiryNumber_prog-25oct-mega-seminar-2026_FL', 'inquiryNumber_prog-25oct-mega-seminar-2026_BL'] } },
    { $set: { seq: 0 } }
  );

  // 5. Verify after state
  console.log('\n=== STEP 5: VERIFY AFTER STATE ===');
  const remainingSubs = await subColl.find({}).toArray();
  console.log(`Remaining submissions in ekdujekeliye_oct25: ${remainingSubs.length}`);
  for (const s of remainingSubs) {
    console.log(`- ${s.inquiryId} | ${s.husbandName} & ${s.wifeName} | ${s.phoneNumber} | Tier: ${s.zoneName || s.zoneId} | Status: ${s.status}`);
  }

  const remainingPayments = await payColl.find({}).toArray();
  console.log(`Remaining payments in ekdujekeliye_oct25: ${remainingPayments.length}`);
  for (const p of remainingPayments) {
    console.log(`- Payment for ${p.inquiryId} | Status: ${p.status} | Amount: ${p.amount}`);
  }

  await conn.close();
  console.log('\nOperation completed successfully.');
  process.exit(0);
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
