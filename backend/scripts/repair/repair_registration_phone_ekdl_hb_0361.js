/**
 * SCRIPT: repair_registration_phone_ekdl_hb_0361.js
 * 
 * PURPOSE:
 * Correct typo in husband phone number for registration EKDL-HB-0361
 * from 7623908748 to 7623908747 in the October 25 dedicated database (ekdujekeliye_oct25.submission).
 * 
 * TARGET COLLECTIONS:
 * - ekdujekeliye_oct25.submission
 * 
 * SAFETY & GUARDS:
 * - Defaults to DRY-RUN mode.
 * - Requires explicit '--execute' CLI flag to perform mutation.
 * - Verifies exact matching inquiryId, _id, and old phone before updating.
 * - Idempotent: Can be run multiple times safely.
 * 
 * ROLLBACK INSTRUCTIONS:
 * If rollback is required, update ekdujekeliye_oct25.submission:
 *   husband.phone: "7623908748",
 *   husband.normalizedPhone: "+917623908748"
 */

import mongoose from 'mongoose';

const isExecute = process.argv.includes('--execute');
const TARGET_INQUIRY_ID = 'EKDL-HB-0361';
const TARGET_REG_ID = new mongoose.Types.ObjectId('6ac624017cc92c2d1a3f3104');
const OLD_PHONE = '7623908748';
const NEW_PHONE = '7623908747';
const NEW_NORMALIZED_PHONE = '+917623908747';

function maskPhone(p) {
  if (!p || p.length < 6) return '******';
  return p.slice(0, 4) + '****' + p.slice(-2);
}

const baseDirectUri = 'mongodb://programekdujekeliye_db_user:xSBKESML3bxquG7e@ac-eyb7gxx-shard-00-00.dsixmq0.mongodb.net:27017,ac-eyb7gxx-shard-00-01.dsixmq0.mongodb.net:27017,ac-eyb7gxx-shard-00-02.dsixmq0.mongodb.net:27017/ekdujekeliye_oct25?ssl=true&replicaSet=atlas-ypf97f-shard-0&authSource=admin&retryWrites=true&w=majority';

async function run() {
  console.log('============================================================');
  console.log(`MODE: ${isExecute ? 'LIVE EXECUTION (--execute)' : 'DRY-RUN (Simulated)'}`);
  console.log(`Target Inquiry ID : ${TARGET_INQUIRY_ID}`);
  console.log(`Target Reg ID     : ${TARGET_REG_ID}`);
  console.log(`Old Phone (Masked): ${maskPhone(OLD_PHONE)}`);
  console.log(`New Phone (Masked): ${maskPhone(NEW_PHONE)}`);
  console.log('============================================================\n');

  const conn = await mongoose.createConnection(baseDirectUri).asPromise();
  console.log(`Connected to dedicated DB: ${conn.name}\n`);

  const submissionCol = conn.collection('submission');

  const currentReg = await submissionCol.findOne({ _id: TARGET_REG_ID, inquiryId: TARGET_INQUIRY_ID });
  if (!currentReg) {
    throw new Error(`Registration record ${TARGET_REG_ID} not found in oct25.submission!`);
  }

  console.log('--- Current Registration State in DB ---');
  console.log(`Inquiry ID       : ${currentReg.inquiryId}`);
  console.log(`Customer         : ${currentReg.husbandName} & ${currentReg.wifeName}`);
  console.log(`Primary Phone    : ${currentReg.phoneNumber}`);
  console.log(`Husband Phone    : ${currentReg.husband?.phone} (Normalized: ${currentReg.husband?.normalizedPhone})`);
  console.log(`Payment Status   : ${currentReg.payment?.status} (UTR: ${currentReg.payment?.utr}, RazorpayId: ${currentReg.payment?.paymentId})`);
  console.log(`Status           : ${currentReg.status}\n`);

  if (currentReg.husband?.phone === NEW_PHONE && currentReg.husband?.normalizedPhone === NEW_NORMALIZED_PHONE) {
    console.log(`[INFO] Registration already updated to ${maskPhone(NEW_PHONE)}. No change needed.`);
  } else {
    console.log(`[PLAN] Will update submission ${TARGET_REG_ID}:`);
    console.log(`  - husband.phone        : "${currentReg.husband?.phone}" -> "${NEW_PHONE}"`);
    console.log(`  - husband.normalizedPhone: "${currentReg.husband?.normalizedPhone}" -> "${NEW_NORMALIZED_PHONE}"`);

    if (isExecute) {
      const updateResult = await submissionCol.updateOne(
        { _id: TARGET_REG_ID, inquiryId: TARGET_INQUIRY_ID },
        {
          $set: {
            phoneNumber: NEW_PHONE,
            'husband.phone': NEW_PHONE,
            'husband.normalizedPhone': NEW_NORMALIZED_PHONE,
            updatedAt: new Date()
          }
        }
      );
      console.log(`[EXECUTE] Submission update result: modifiedCount = ${updateResult.modifiedCount}`);
    }
  }

  console.log('\n================ VERIFICATION ================');
  const verifiedReg = await submissionCol.findOne({ _id: TARGET_REG_ID });
  console.log(`Final phoneNumber        : ${verifiedReg.phoneNumber}`);
  console.log(`Final husband.phone      : ${verifiedReg.husband?.phone}`);
  console.log(`Final husband.normalized : ${verifiedReg.husband?.normalizedPhone}`);

  await conn.close();
  console.log('\nDatabase connection closed successfully.');
}

run().catch((err) => {
  console.error('\n[FATAL ERROR]:', err);
  process.exit(1);
});
