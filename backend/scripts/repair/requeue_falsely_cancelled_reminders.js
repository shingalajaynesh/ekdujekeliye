/**
 * Purpose: Repair & Re-queue falsely cancelled WhatsApp payment reminders
 * Target Collection: ekdujekeliye.whatsapp_messages
 * Target Environment: production or test based on APP_ENV
 * Rollback: Status can be set back to CANCELLED if desired.
 * Usage:
 *   Dry-run: node scripts/repair/requeue_falsely_cancelled_reminders.js
 *   Live execute: node scripts/repair/requeue_falsely_cancelled_reminders.js --execute
 */

import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// Environment loader
const candidatePaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), 'backend', '.env')
];
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    fs.readFileSync(envPath, 'utf-8').split('\n').forEach((line) => {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
        const idx = trimmed.indexOf('=');
        const key = trimmed.substring(0, idx).trim();
        const val = trimmed.substring(idx + 1).trim();
        if (!process.env[key]) process.env[key] = val;
      }
    });
    break;
  }
}

const isLive = process.argv.includes('--execute');
const mongoUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;

if (!mongoUri) {
  console.error('[ABORT] No MONGO_URI configured.');
  process.exit(1);
}

const maskedTarget = mongoUri.replace(/:([^:@]+)@/, ':****@');
console.log('====================================================');
console.log(`[Repair Script] Re-queue Falsely Cancelled Payment Reminders`);
console.log(`Execution Mode: ${isLive ? 'LIVE MUTATION' : 'DRY RUN (Preview Only)'}`);
console.log(`Target Database URI: ${maskedTarget}`);
console.log('====================================================');

const conn = await mongoose.createConnection(mongoUri, { family: 4 }).asPromise();
const db = conn.useDb('ekdujekeliye');
const waCol = db.collection('whatsapp_messages');

const octDb = conn.useDb('ekdujekeliye_oct25');
const subCol = octDb.collection('submission');

const filter = {
  status: 'CANCELLED',
  lastErrorMessage: 'Registration record deleted or missing.',
  messageType: 'payment_pending'
};

const cancelledMsgs = await waCol.find(filter).toArray();
console.log(`\nFound ${cancelledMsgs.length} cancelled payment pending messages.`);

const inqIds = cancelledMsgs.map(m => m.inquiryId).filter(Boolean);
const [octRegs, primRegs] = await Promise.all([
  subCol.find({ inquiryId: { $in: inqIds } }).toArray(),
  db.collection('submission').find({ inquiryId: { $in: inqIds } }).toArray()
]);

const regMap = new Map();
[...primRegs, ...octRegs].forEach(r => {
  if (r && r.inquiryId) regMap.set(r.inquiryId, r);
});

// Check registration status to ONLY re-queue for genuinely pending unpaid attendees
const candidatesToRequeue = [];
let paidCount = 0;
let rejectedCount = 0;
let notFoundCount = 0;
let otherTriggerCount = 0;

const targetTrigger = process.argv.includes('--all-triggers') ? null : 'payment_reminder_24h';

for (const msg of cancelledMsgs) {
  if (targetTrigger && msg.trigger !== targetTrigger) {
    otherTriggerCount++;
    continue;
  }

  const reg = regMap.get(msg.inquiryId);
  if (!reg) {
    notFoundCount++;
    continue;
  }

  if (reg.isDeleted === true) {
    continue;
  }

  const isPaid = reg.status === 'approved' || reg.payment?.status === 'captured';
  if (isPaid) {
    paidCount++;
    continue;
  }

  if (reg.status !== 'pending') {
    rejectedCount++;
    continue;
  }

  // Active, genuinely pending and unpaid
  candidatesToRequeue.push(msg);
}

console.log(`\nClassification Summary:`);
console.log(`- Total cancelled candidate messages: ${cancelledMsgs.length}`);
console.log(`- Filtered out by trigger (!== ${targetTrigger}): ${otherTriggerCount}`);
console.log(`- Already paid (suppressed): ${paidCount}`);
console.log(`- Admin rejected/cancelled (suppressed): ${rejectedCount}`);
console.log(`- Truly missing/not found: ${notFoundCount}`);
console.log(`=> Eligible to RE-QUEUE: ${candidatesToRequeue.length}`);

if (candidatesToRequeue.length === 0) {
  console.log('No pending unpaid registrations need re-queueing.');
  await conn.close();
  process.exit(0);
}

const hiten = candidatesToRequeue.find(x => x.inquiryId === 'EKDL-WH-0303');
if (hiten) {
  console.log(`\nVerified target inquiry EKDL-WH-0303 (Hiten Patel) is in queue: Message ID ${hiten.messageId}`);
}

const sampleList = candidatesToRequeue.slice(0, 5);
console.log('\nSample candidate records to re-queue:');
sampleList.forEach(s => {
  console.log({
    _id: s._id,
    messageId: s.messageId,
    inquiryId: s.inquiryId,
    eventId: s.eventId,
    trigger: s.trigger,
    status: s.status
  });
});

if (!isLive) {
  console.log('\n[DRY RUN COMPLETE] To apply fixes and re-queue these messages for dispatch, run with:');
  console.log('  node scripts/repair/requeue_falsely_cancelled_reminders.js --execute');
  await conn.close();
  process.exit(0);
}

console.log('\n[LIVE EXECUTION] Re-queueing messages...');
const targetIds = candidatesToRequeue.map(c => c._id);
const result = await waCol.updateMany(
  { _id: { $in: targetIds } },
  {
    $set: {
      status: 'QUEUED',
      scheduledFor: new Date(),
      lockedAt: null,
      lastErrorMessage: null,
      attemptCount: 0
    }
  }
);

console.log(`Updated ${result.modifiedCount} message(s) to QUEUED status.`);

const remaining = await waCol.countDocuments(filter);
console.log(`Verification: Remaining falsely cancelled messages = ${remaining}`);

await conn.close();
console.log('Done.');
