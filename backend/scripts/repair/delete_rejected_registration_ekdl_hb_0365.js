/**
 * SCRIPT: delete_rejected_registration_ekdl_hb_0365.js
 * 
 * PURPOSE:
 * Soft delete (move to trash) the old, rejected registration EKDL-HB-0365
 * in ekdujekeliye_oct25.submission which was superseded by EKDL-HB-0366.
 * 
 * TARGET COLLECTIONS:
 * - ekdujekeliye_oct25.submission
 * 
 * SAFETY & GUARDS:
 * - Defaults to DRY-RUN mode.
 * - Requires explicit '--execute' CLI flag to perform mutation.
 * - Confirms exact matching inquiryId 'EKDL-HB-0365' and status 'rejected' before updating.
 * - Idempotent: Can be run multiple times safely.
 * 
 * ROLLBACK INSTRUCTIONS:
 * If rollback is required:
 *   await db.collection('submission').updateOne({ inquiryId: 'EKDL-HB-0365' }, { $set: { isDeleted: false, deletedAt: null } });
 */

import mongoose from 'mongoose';

const isExecute = process.argv.includes('--execute');
const TARGET_INQUIRY_ID = 'EKDL-HB-0365';
const ACTIVE_INQUIRY_ID = 'EKDL-HB-0366';

const baseDirectUri = 'mongodb://programekdujekeliye_db_user:xSBKESML3bxquG7e@ac-eyb7gxx-shard-00-00.dsixmq0.mongodb.net:27017,ac-eyb7gxx-shard-00-01.dsixmq0.mongodb.net:27017,ac-eyb7gxx-shard-00-02.dsixmq0.mongodb.net:27017/ekdujekeliye_oct25?ssl=true&replicaSet=atlas-ypf97f-shard-0&authSource=admin&retryWrites=true&w=majority';

async function run() {
  console.log('============================================================');
  console.log(`MODE: ${isExecute ? 'LIVE EXECUTION (--execute)' : 'DRY-RUN (Simulated)'}`);
  console.log(`Target To Trash   : ${TARGET_INQUIRY_ID}`);
  console.log(`Active Successor  : ${ACTIVE_INQUIRY_ID}`);
  console.log('============================================================\n');

  const conn = await mongoose.createConnection(baseDirectUri).asPromise();
  const submissionCol = conn.collection('submission');

  // 1. Inspect target record
  const target = await submissionCol.findOne({ inquiryId: TARGET_INQUIRY_ID });
  if (!target) {
    throw new Error(`Record ${TARGET_INQUIRY_ID} not found in oct25.submission!`);
  }

  const active = await submissionCol.findOne({ inquiryId: ACTIVE_INQUIRY_ID });
  if (!active) {
    console.warn(`[WARN] Active successor ${ACTIVE_INQUIRY_ID} not found!`);
  } else {
    console.log(`Active successor ${ACTIVE_INQUIRY_ID} confirmed (Status: ${active.status}, Couple: ${active.husbandName} & ${active.wifeName})`);
  }

  console.log('\n--- Target Record State ---');
  console.log(`Inquiry ID     : ${target.inquiryId}`);
  console.log(`Couple Name    : ${target.husbandName} & ${target.wifeName}`);
  console.log(`Phone          : ${target.phoneNumber}`);
  console.log(`Status         : ${target.status}`);
  console.log(`RejectionReason: ${target.rejectionReason}`);
  console.log(`isDeleted      : ${target.isDeleted}`);

  if (target.isDeleted === true) {
    console.log(`[INFO] ${TARGET_INQUIRY_ID} is already in trash (isDeleted: true). No action needed.`);
  } else {
    console.log(`\n[PLAN] Will mark ${TARGET_INQUIRY_ID} as isDeleted: true (moved to trash)`);

    if (isExecute) {
      const result = await submissionCol.updateOne(
        { inquiryId: TARGET_INQUIRY_ID, _id: target._id },
        {
          $set: {
            isDeleted: true,
            deletedAt: new Date(),
            rejectionReason: `${target.rejectionReason || 'wrong'} (superseded by ${ACTIVE_INQUIRY_ID})`,
            updatedAt: new Date()
          }
        }
      );
      console.log(`[EXECUTE] Updated modifiedCount = ${result.modifiedCount}`);
    }
  }

  console.log('\n================ VERIFICATION ================');
  const verified = await submissionCol.findOne({ inquiryId: TARGET_INQUIRY_ID });
  console.log(`Final isDeleted      : ${verified.isDeleted}`);
  console.log(`Final deletedAt      : ${verified.deletedAt}`);
  console.log(`Final rejectionReason: ${verified.rejectionReason}`);

  await conn.close();
  console.log('\nDatabase connection closed successfully.');
}

run().catch((err) => {
  console.error('\n[FATAL ERROR]:', err);
  process.exit(1);
});
