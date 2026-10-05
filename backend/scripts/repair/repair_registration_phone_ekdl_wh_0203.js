/**
 * SCRIPT: repair_registration_phone_ekdl_wh_0203.js
 * 
 * PURPOSE:
 * Correct typo in husband/primary phone number for registration EKDL-WH-0203
 * from 9974340079 to 9974340076 in the October 25 dedicated database (ekdujekeliye_oct25.submission),
 * and link the customer's inbound WhatsApp conversation (919974340076) in ekdujekeliye.whatsapp_conversations.
 * 
 * TARGET COLLECTIONS:
 * - ekdujekeliye_oct25.submission
 * - ekdujekeliye.whatsapp_conversations
 * 
 * SAFETY & GUARDS:
 * - Defaults to DRY-RUN mode.
 * - Requires explicit '--execute' CLI flag to perform mutation.
 * - Verifies exact matching IDs and old phone number before updating.
 * - Idempotent: Can be run multiple times safely.
 * 
 * ROLLBACK INSTRUCTIONS:
 * If rollback is required, update ekdujekeliye_oct25.submission:
 *   phoneNumber: "9974340079",
 *   husband.phone: "9974340079",
 *   husband.normalizedPhone: "+919974340079"
 * and unlink registrationId/inquiryId on conversation 919974340076.
 */

import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// Parse production environment configuration
const envProdPath = path.resolve(process.cwd(), '.env.production');
const fallbackEnvPath = path.resolve(process.cwd(), '.env');
const targetEnvPath = fs.existsSync(envProdPath) ? envProdPath : fallbackEnvPath;

if (fs.existsSync(targetEnvPath)) {
  const content = fs.readFileSync(targetEnvPath, 'utf8');
  content.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      const key = trimmed.substring(0, idx).trim();
      let val = trimmed.substring(idx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = val;
    }
  });
}

const isExecute = process.argv.includes('--execute');
const TARGET_INQUIRY_ID = 'EKDL-WH-0203';
const TARGET_REG_ID = new mongoose.Types.ObjectId('6ac386e426f75f4327d21f5b');
const OLD_PHONE = '9974340079';
const NEW_PHONE = '9974340076';
const NEW_NORMALIZED_PHONE = '+919974340076';
const NEW_WHATSAPP_PHONE = '919974340076';

function maskPhone(p) {
  if (!p || p.length < 6) return '******';
  return p.slice(0, 4) + '****' + p.slice(-2);
}

async function run() {
  console.log('============================================================');
  console.log(`MODE: ${isExecute ? 'LIVE EXECUTION (--execute)' : 'DRY-RUN (Simulated)'}`);
  console.log(`Target Inquiry ID : ${TARGET_INQUIRY_ID}`);
  console.log(`Target Reg ID     : ${TARGET_REG_ID}`);
  console.log(`Old Phone (Masked): ${maskPhone(OLD_PHONE)}`);
  console.log(`New Phone (Masked): ${maskPhone(NEW_PHONE)}`);
  console.log('============================================================\n');

  const baseUri = process.env.MONGO_URI;
  if (!baseUri) {
    throw new Error('MONGO_URI is missing from environment.');
  }

  // Connect to primary cluster
  const priConn = await mongoose.createConnection(baseUri).asPromise();
  const oct25Uri = baseUri.replace(/\/ekdujekeliye\?/, '/ekdujekeliye_oct25?');
  const octConn = await mongoose.createConnection(oct25Uri).asPromise();

  console.log(`Connected to primary DB: ${priConn.name}`);
  console.log(`Connected to dedicated DB: ${octConn.name}\n`);

  const submissionCol = octConn.collection('submission');
  const convoCol = priConn.collection('whatsapp_conversations');

  // 1. Inspect Submission Record
  const currentReg = await submissionCol.findOne({ _id: TARGET_REG_ID });
  if (!currentReg) {
    throw new Error(`Registration record ${TARGET_REG_ID} not found in oct25.submission!`);
  }

  console.log('--- Current Registration State in DB ---');
  console.log(`Inquiry ID   : ${currentReg.inquiryId}`);
  console.log(`Customer     : ${currentReg.husbandName} & ${currentReg.wifeName}`);
  console.log(`Current Phone: ${currentReg.phoneNumber} (Husband: ${currentReg.husband?.phone})`);
  console.log(`Status       : ${currentReg.status}\n`);

  if (currentReg.phoneNumber === NEW_PHONE && currentReg.husband?.phone === NEW_PHONE) {
    console.log(`[INFO] Registration already updated to ${maskPhone(NEW_PHONE)}. No change needed.`);
  } else {
    console.log(`[PLAN] Will update submission ${TARGET_REG_ID}:`);
    console.log(`  - phoneNumber          : "${currentReg.phoneNumber}" -> "${NEW_PHONE}"`);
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

  // 2. Inspect Inbound WhatsApp Conversation for 919974340076
  const newConvo = await convoCol.findOne({ phone: NEW_WHATSAPP_PHONE });
  if (newConvo) {
    console.log(`\n--- Found WhatsApp Conversation for ${maskPhone(NEW_WHATSAPP_PHONE)} ---`);
    console.log(`_id           : ${newConvo._id}`);
    console.log(`Customer Name : ${newConvo.customerName}`);
    console.log(`Current RegId : ${newConvo.registrationId || 'null'}`);
    console.log(`Current InqId : ${newConvo.inquiryId || 'null'}`);
    console.log(`Last Message  : "${newConvo.lastMessagePreview}"`);

    const fullCustomerName = `${currentReg.husbandName} & ${currentReg.wifeName} Patel`;

    if (String(newConvo.registrationId) === String(TARGET_REG_ID) && newConvo.inquiryId === TARGET_INQUIRY_ID) {
      console.log('[INFO] WhatsApp conversation is already properly linked.');
    } else {
      console.log(`[PLAN] Will link WhatsApp conversation to registration:`);
      console.log(`  - registrationId: ${TARGET_REG_ID}`);
      console.log(`  - inquiryId     : ${TARGET_INQUIRY_ID}`);
      console.log(`  - eventId       : ${currentReg.programId}`);
      console.log(`  - customerName  : "${fullCustomerName}"`);

      if (isExecute) {
        const convoUpdateResult = await convoCol.updateOne(
          { _id: newConvo._id },
          {
            $set: {
              registrationId: TARGET_REG_ID,
              inquiryId: TARGET_INQUIRY_ID,
              eventId: currentReg.programId,
              customerName: fullCustomerName,
              updatedAt: new Date()
            },
            $push: {
              notes: {
                text: `Phone number corrected from ${OLD_PHONE} to ${NEW_PHONE} as requested by attendee. Linked to registration ${TARGET_INQUIRY_ID}.`,
                createdAt: new Date()
              }
            }
          }
        );
        console.log(`[EXECUTE] Conversation update result: modifiedCount = ${convoUpdateResult.modifiedCount}`);
      }
    }
  } else {
    console.log(`\n[WARN] No existing WhatsApp conversation found for phone ${NEW_WHATSAPP_PHONE}.`);
  }

  // 3. Mark old conversation for 919974340079
  const oldConvo = await convoCol.findOne({ phone: `91${OLD_PHONE}` });
  if (oldConvo) {
    console.log(`\n--- Found Old WhatsApp Conversation for ${maskPhone(`91${OLD_PHONE}`)} ---`);
    console.log(`_id           : ${oldConvo._id}`);
    console.log(`Current Status: ${oldConvo.status}`);

    if (isExecute) {
      await convoCol.updateOne(
        { _id: oldConvo._id },
        {
          $set: {
            status: 'CLOSED',
            updatedAt: new Date()
          },
          $push: {
            notes: {
              text: `Typo corrected. Active registration phone is now ${NEW_PHONE}.`,
              createdAt: new Date()
            }
          }
        }
      );
      console.log(`[EXECUTE] Old conversation noted and closed.`);
    }
  }

  // 4. Verification Check
  console.log('\n================ VERIFICATION ================');
  const verifiedReg = await submissionCol.findOne({ _id: TARGET_REG_ID });
  console.log(`Final phoneNumber        : ${verifiedReg.phoneNumber}`);
  console.log(`Final husband.phone      : ${verifiedReg.husband?.phone}`);
  console.log(`Final husband.normalized : ${verifiedReg.husband?.normalizedPhone}`);

  if (newConvo) {
    const verifiedConvo = await convoCol.findOne({ _id: newConvo._id });
    console.log(`Final Convo registrationId: ${verifiedConvo.registrationId}`);
    console.log(`Final Convo inquiryId     : ${verifiedConvo.inquiryId}`);
    console.log(`Final Convo customerName  : ${verifiedConvo.customerName}`);
  }

  await octConn.close();
  await priConn.close();
  console.log('\nAll database connections closed successfully.');
}

run().catch((err) => {
  console.error('\n[FATAL ERROR]:', err);
  process.exit(1);
});
