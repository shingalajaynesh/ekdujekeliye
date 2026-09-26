import { connectDatabase } from '../../src/config/database.js';
import mongoose from 'mongoose';
import { Registration } from '../../src/models/Registration.js';
import { getOct25Database } from '../../src/db/megaEventDb.js';

const isFix = process.argv.includes('--fix');
console.log(`====================================================`);
console.log(`DATABASE AUDIT: Finalization States & Payment Providers`);
console.log(`MODE: ${isFix ? 'EXECUTE (REAL DATABASE FIX)' : 'DRY RUN (INSPECTION ONLY)'}`);
console.log(`====================================================`);

async function inspectAndFixCollection(name, model) {
  console.log(`\nChecking collection in ${name}...`);

  const STANDARD_STATES = ['PENDING', 'PROCESSING', 'PARTIAL', 'COMPLETE', 'PENDING_PAYMENT_VERIFICATION', 'FAILED', 'CANCELLED'];
  const STANDARD_PROVIDERS = ['razorpay', 'phonepe', 'legacy_upi', 'cash', 'free', 'manual_invite', 'manual', 'manual_upi'];

  const invalidStates = await model.find({
    'finalization.state': { $exists: true, $nin: STANDARD_STATES }
  }, { inquiryId: 1, 'finalization.state': 1, status: 1 }).lean();

  console.log(`  Invalid finalization.state records: ${invalidStates.length}`);
  if (invalidStates.length > 0) {
    console.log('  Items found:', invalidStates);
    if (isFix) {
      for (const item of invalidStates) {
        const nextState = item.status === 'approved' ? 'COMPLETE' : 'PENDING';
        await model.updateOne(
          { _id: item._id },
          { $set: { 'finalization.state': nextState } }
        );
        console.log(`  ✓ Fixed ${item.inquiryId}: '${item.finalization?.state}' -> '${nextState}'`);
      }
    }
  }

  const invalidProviders = await model.find({
    'payment.provider': { $exists: true, $nin: STANDARD_PROVIDERS }
  }, { inquiryId: 1, 'payment.provider': 1 }).lean();

  console.log(`  Non-standard payment.provider records: ${invalidProviders.length}`);
  if (invalidProviders.length > 0) {
    console.log('  Items found:', invalidProviders);
    if (isFix) {
      for (const item of invalidProviders) {
        await model.updateOne(
          { _id: item._id },
          { $set: { 'payment.provider': 'manual_upi' } }
        );
        console.log(`  ✓ Fixed ${item.inquiryId}: '${item.payment?.provider}' -> 'manual_upi'`);
      }
    }
  }
}

async function main() {
  await connectDatabase();

  // 1. Primary DB
  await inspectAndFixCollection(`Primary DB (${mongoose.connection.name})`, Registration);

  // 2. Oct25 DB
  try {
    const octDb = getOct25Database();
    if (octDb && octDb.Registration) {
      await inspectAndFixCollection(`Oct25 DB (${octDb.connection.name})`, octDb.Registration);
    }
  } catch (err) {
    console.warn('Oct25 DB inspection skipped:', err.message);
  }

  console.log('\nAudit complete.');
  process.exit(0);
}

main().catch(err => {
  console.error('Audit failed:', err);
  process.exit(1);
});
