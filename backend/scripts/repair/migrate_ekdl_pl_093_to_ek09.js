/**
 * PURPOSE: Migrate registration 6b08142c1ff591ee2d1d3f0a on prog-2026-12-06 from EKDL-PL-093 to EK09-PL-093
 *          across submissions, passes, payments, and event zones, and send an updated pass link on WhatsApp.
 * COLLECTIONS / PROVIDERS: submission, passes, payment, program, whatsapp_messages + Meta WhatsApp Cloud API.
 * ENVIRONMENT: Defaults to DRY-RUN on test DB (backend/.env).
 *              Production dry-run:  node backend/scripts/repair/migrate_ekdl_pl_093_to_ek09.js --prod
 *              Production execute:  node backend/scripts/repair/migrate_ekdl_pl_093_to_ek09.js --execute --prod
 * ROLLBACK / IDEMPOTENCY: Idempotent (exits cleanly if already EK09-PL-093). Saves pre-mutation JSON backup in backend/backups/.
 */

import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

const args = new Set(process.argv.slice(2));
const isExecute = args.has('--execute') || args.has('--execute-prod');
const isProdTarget = args.has('--prod') || args.has('--execute-prod');

const envFile = isProdTarget
  ? (fs.existsSync(path.resolve(process.cwd(), '.env.production'))
      ? path.resolve(process.cwd(), '.env.production')
      : path.resolve(process.cwd(), 'backend', '.env.production'))
  : (fs.existsSync(path.resolve(process.cwd(), '.env'))
      ? path.resolve(process.cwd(), '.env')
      : path.resolve(process.cwd(), 'backend', '.env'));

if (!fs.existsSync(envFile)) {
  throw new Error(`Target env file not found: ${envFile}`);
}

for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
  const idx = trimmed.indexOf('=');
  const key = trimmed.slice(0, idx).trim();
  const val = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
  process.env[key] = val;
}

const { env } = await import('../../src/config/env.js');
const { Registration } = await import('../../src/models/Registration.js');
const { Pass } = await import('../../src/models/Pass.js');
const { Payment } = await import('../../src/models/Payment.js');
const { Event } = await import('../../src/models/Event.js');
const { qrPassService } = await import('../../src/modules/passes/qrPass.service.js');
const { sendUtilityTemplate } = await import('../../src/integrations/whatsapp/whatsapp.service.js');
const { invalidateRegistrationMediaCache } = await import('../../src/modules/media/media.controller.js');
const { formatToDDMMYYYY } = await import('../../src/utils/dateFormat.js');

const TARGET_REG_ID = '6b08142c1ff591ee2d1d3f0a';
const OLD_ID = 'EKDL-PL-093';
const NEW_ID = 'EK09-PL-093';
const EVENT_ID = 'prog-2026-12-06';

async function run() {
  if (isExecute && isProdTarget) {
    if (env.APP_ENV !== 'production' || env.WHATSAPP_MODE !== 'production' || env.DATABASE_ENV !== 'PRODUCTION') {
      throw new Error(`[SAFETY BLOCK] Invalid production environment state.`);
    }
  }

  await mongoose.connect(env.MONGO_URI);
  console.log('====================================================');
  console.log(`MIGRATE ${OLD_ID} -> ${NEW_ID} (${EVENT_ID})`);
  console.log(`MODE: ${isExecute ? 'EXECUTE' : 'DRY-RUN'} | DB: ${mongoose.connection.name} (${env.DATABASE_ENV})`);
  console.log('====================================================');

  const reg = await Registration.findById(TARGET_REG_ID);
  if (!reg) {
    console.log('Target registration not found in this database.');
    await mongoose.disconnect();
    return;
  }

  if (reg.inquiryId === NEW_ID) {
    console.log(`Already migrated: registration inquiryId is already ${NEW_ID}.`);
    await mongoose.disconnect();
    return;
  }

  const collision = await Registration.findOne({ inquiryId: NEW_ID, _id: { $ne: reg._id } }).lean();
  const passCollision = await Pass.findOne({ inquiryId: NEW_ID, registrationId: { $ne: reg._id } }).lean();
  if (collision || passCollision) {
    throw new Error(`Collision detected: ${NEW_ID} is already in use by another registration/pass.`);
  }

  const pass = await Pass.findOne({ eventId: EVENT_ID, $or: [{ registrationId: reg._id }, { inquiryId: OLD_ID }] });
  const payments = await Payment.find({ inquiryId: OLD_ID, eventId: EVENT_ID }).lean();
  const ev = await Event.findOne({ id: EVENT_ID }).lean();

  console.log(`Found couple: ${reg.husbandName} & ${reg.wifeName} (${reg.inquiryId} -> ${NEW_ID})`);
  console.log(`Linked Pass: ${pass?.passId || 'none'} | Linked Payments: ${payments.length}`);

  if (!isExecute) {
    console.log('[DRY-RUN COMPLETE] No mutations executed.');
    await mongoose.disconnect();
    return;
  }

  const backupDir = fs.existsSync(path.resolve(process.cwd(), 'backups'))
    ? path.resolve(process.cwd(), 'backups')
    : path.resolve(process.cwd(), 'backend', 'backups');
  fs.mkdirSync(backupDir, { recursive: true });
  const backupPath = path.join(backupDir, `migrate_ek09_pl_093_${Date.now()}.json`);
  fs.writeFileSync(
    backupPath,
    JSON.stringify({ reg: reg.toObject(), pass: pass?.toObject() || null, payments }, null, 2)
  );
  console.log(`Backup written: ${backupPath}`);

  reg.inquiryId = NEW_ID;
  if (Array.isArray(reg.upgradeHistory)) {
    reg.upgradeHistory = reg.upgradeHistory.map((h) => {
      const obj = typeof h.toObject === 'function' ? h.toObject() : { ...h };
      if (obj.newInquiryId === OLD_ID) obj.newInquiryId = NEW_ID;
      return obj;
    });
  }
  reg.invitationHash = null;
  reg.invitationCardUrl = null;
  await reg.save();

  if (pass) {
    pass.inquiryId = NEW_ID;
    await pass.save();
  }

  await Payment.updateMany({ inquiryId: OLD_ID, eventId: EVENT_ID }, { $set: { inquiryId: NEW_ID } });

  await Event.updateOne(
    { id: EVENT_ID, 'zones.id': 'zone-pure-love' },
    { $pull: { 'zones.$.bookedInquiryIds': { $in: [OLD_ID, 'EK09-WH-328'] } } }
  );
  await Event.updateOne(
    { id: EVENT_ID, 'zones.id': 'zone-pure-love' },
    { $addToSet: { 'zones.$.bookedInquiryIds': NEW_ID } }
  );

  try {
    invalidateRegistrationMediaCache(OLD_ID);
    invalidateRegistrationMediaCache(NEW_ID);
  } catch (_) {}

  await qrPassService.ensurePass(reg, ev);

  const recipientPhone = reg.phoneNumber || reg.husband?.phone || reg.wife?.phone;
  let waRes = null;
  if (recipientPhone) {
    waRes = await sendUtilityTemplate({
      recipientPhone,
      templateKey: 'edkl_payment_confirmed_pass_v1',
      languageCode: 'en_US',
      variables: {
        customerName: `${reg.husbandName || ''} & ${reg.wifeName || ''}`.trim() || 'Respected Couple',
        eventName: ev?.name || reg.programName || 'Ek Duje Ke Liye Seminar',
        eventDate: formatToDDMMYYYY(ev?.date || reg.programDate),
        eventTime: ev?.time || reg.programTime || '8:30 PM',
        venue: ev?.venue || 'Sardar Patel Smruti Bhavan, Varachha, Surat',
        registrationId: NEW_ID,
        inquiryId: NEW_ID
      },
      idempotencyKey: `PASS_ID_CORRECTION:${reg._id}:${NEW_ID}`,
      registrationId: reg._id,
      eventId: EVENT_ID,
      inquiryId: NEW_ID,
      trigger: 'tier_upgrade_payment',
      executionSource: 'MANUAL_ADMIN'
    });
  }

  const verifyReg = await Registration.findById(TARGET_REG_ID).select('inquiryId previousInquiryId zoneId zoneName status').lean();
  const verifyPass = await Pass.findOne({ registrationId: reg._id, eventId: EVENT_ID }).select('passId inquiryId status').lean();
  console.log('VERIFIED:', JSON.stringify({ verifyReg, verifyPass, waSuccess: Boolean(waRes?.success), waId: waRes?.providerMessageId || null }));
  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error('[MIGRATION ERROR]:', err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
