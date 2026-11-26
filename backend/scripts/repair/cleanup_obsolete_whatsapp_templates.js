/**
 * Purpose: Safely back up and delete approved obsolete/past-event WhatsApp templates
 *          from Meta WABA (Graph API v26.0) and MongoDB `whatsapp_template`, and restore
 *          the generic `Default Pass Delivery` fallback as active.
 *          Preserves `whatsapp_messages` historical ledger logs completely untouched.
 * Target Collections / Providers:
 *   - Meta WhatsApp Business Account (`/{WABA_ID}/message_templates`)
 *   - `ekdujekeliye.whatsapp_template` (DB metadata)
 * Target Environment:
 *   - Defaults to dry-run preview against test `.env`
 *   - Pass `--dry-run-prod` (read-only against production `.env.production`)
 *   - Pass `--execute-prod` with `APP_ENV=production` for live Meta + production DB deletion
 *   - Pass `--verify` with `--dry-run-prod` to verify post-cleanup Meta + DB state
 * Rollback:
 *   - Pre-mutation backup saved to `backend/backups/whatsapp_templates_backup_<timestamp>.json`
 *   - Note: Meta enforces a 30-day cooldown before reusing an identical deleted template name.
 */

import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

const args = new Set(process.argv.slice(2));
const executeProd = args.has('--execute-prod');
const dryRunProd = args.has('--dry-run-prod') || args.has('--verify');
const verifyOnly = args.has('--verify');

if (executeProd || dryRunProd) {
  if (executeProd && (process.env.APP_ENV || '').toLowerCase() !== 'production') {
    console.error('[ABORT] --execute-prod requires APP_ENV=production explicitly set in the shell.');
    process.exit(1);
  }
  const prodEnvPath = fs.existsSync(path.resolve(process.cwd(), '.env.production'))
    ? path.resolve(process.cwd(), '.env.production')
    : path.resolve(process.cwd(), 'backend', '.env.production');
  if (!fs.existsSync(prodEnvPath)) {
    console.error('[ABORT] Could not locate .env.production file.');
    process.exit(1);
  }
  const content = fs.readFileSync(prodEnvPath, 'utf-8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      const key = trimmed.substring(0, idx).trim();
      let val = trimmed.substring(idx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      process.env[key] = val;
    }
  }
  if (!process.env.APP_ENV) {
    process.env.APP_ENV = 'production';
  }
}

const { env, getMetaGraphApiUrl, maskSecret } = await import('../../src/config/env.js');
const { WhatsappTemplate } = await import('../../src/models/WhatsappTemplate.js');
const { WhatsappMessage } = await import('../../src/models/WhatsappMessage.js');

const KEEP_META_TEMPLATES = new Set([
  'edkl_payment_confirmed_pass_v1',
  'edkl_polite_payment_pending_v1',
  'edkl_registration_received_v1',
  'edkl_personal_invitation_24h_v2',
  'edkl_event_pass_reminder_24h_v1',
  'edkl_post_event_memories_feedback_v1',
  'edkl_event_update_v1',
  'edkl_event_cancelled_v1',
  'edkl_pass_reissued_v1',
  'edkl_auth_otp',
  'edkl_all_couples_invite_v1'
]);

const OBSOLETE_META_TEMPLATES = [
  // Present in Meta WABA + CORE_TEMPLATES + DB
  'edkl_48h_pass_reminder_v3',
  'edkl_gst_invoice_pass_reminder_v1',
  'edkl_surat_25oct_couple_exp_v1',
  'edkl_surat_25oct_pro_video_v1',
  'edkl_bhavnagar_19sep_invite_v1',
  'edkl_september_gift_share_v3',
  'edkl_jamnagar_couples_show_v1',
  'edkl_jamnagar_hall_pass_v1',
  'edkl_13sep_special_evening_mkt_v1',
  'edkl_vadodara_photos_utility_v1',
  // Legacy 48h reminder superseded by T-48h invitation + T-24h pass reminder
  'edkl_event_pass_reminder_v2',
  // Meta WABA only (orphan past-event / onboarding templates)
  'edkl_bhavnagar_1day_countdown_v1',
  'edkl_rajkot_27oct_urgent_v1',
  'edkl_september_special_invite_v1',
  'edkl_sponsorship_pro_v2',
  'edkl_sponsorship_brand_v1',
  'edkl_vvip_special_parking_v1',
  'edkl_vvip_special_parking_v2',
  'edkl_vvip_stadium_guidance_v1',
  'edkl_vvip_gate_parking_v1',
  'edkl_vvip_gate_parking_v2',
  'edkl_gate_parking_utility_text_v1'
  // Note: Meta forbids deleting its built-in `hello_world` sample template (subcode 2388094).
];

// Two obsolete August 2026 manual pass-delivery text records in whatsapp_template DB collection
const OBSOLETE_DB_LEGACY_IDS = [
  '6a82cb952fe72466fbaec41a',
  '6a895593cbbbd684baa0155a'
];
const GENERIC_DEFAULT_PASS_TEMPLATE_ID = '6a6c7ccd43e1eeb0fa06dad0';

// Fail-closed invariant checks
if (OBSOLETE_META_TEMPLATES.length === 0) {
  console.error('[ABORT] Empty deletion allowlist.');
  process.exit(1);
}
for (const name of OBSOLETE_META_TEMPLATES) {
  if (KEEP_META_TEMPLATES.has(name)) {
    console.error(`[ABORT] Safety guard triggered: protected template "${name}" was in deletion list.`);
    process.exit(1);
  }
}

async function fetchAllMetaTemplates() {
  const all = [];
  let nextUrl = getMetaGraphApiUrl(
    `${env.WHATSAPP_WABA_ID}/message_templates?limit=100&fields=id,name,status,category,language,components`
  );
  while (nextUrl) {
    const res = await fetch(nextUrl, {
      headers: { Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}` }
    });
    const data = await res.json();
    if (!res.ok || data.error) {
      throw new Error(`Meta API error (${res.status}): ${data.error?.message || JSON.stringify(data)}`);
    }
    all.push(...(data.data || []));
    nextUrl = data.paging?.next || null;
  }
  return all;
}

async function main() {
  const maskedUri = env.MONGO_URI.replace(/:([^:@]+)@/, ':****@');
  console.log('================================================================');
  console.log('WHATSAPP TEMPLATE CLEANUP & BACKUP SCRIPT');
  console.log(`Mode          : ${executeProd ? 'LIVE PRODUCTION EXECUTION' : (verifyOnly ? 'VERIFY ONLY' : 'DRY RUN (No Mutations)')}`);
  console.log(`APP_ENV       : ${env.APP_ENV} (${env.DATABASE_ENV})`);
  console.log(`Database      : ${env.DATABASE_NAME} (${maskedUri})`);
  console.log(`WABA ID       : ${env.WHATSAPP_WABA_ID}`);
  console.log(`Token         : ${maskSecret(env.WHATSAPP_ACCESS_TOKEN)}`);
  console.log('================================================================\n');

  await mongoose.connect(env.MONGO_URI);

  try {
    // 1. Pre-flight Queue Safety Check
    const queuedConflict = await WhatsappMessage.countDocuments({
      status: { $in: ['QUEUED', 'SENDING'] },
      templateName: { $in: OBSOLETE_META_TEMPLATES }
    });
    if (queuedConflict > 0) {
      console.error(`[ABORT] Found ${queuedConflict} QUEUED/SENDING messages using a candidate deletion template!`);
      process.exit(1);
    }

    // 2. Fetch Live Meta Templates & DB Templates
    const metaTemplates = await fetchAllMetaTemplates();
    const dbTemplates = await WhatsappTemplate.find({}).lean();

    const metaByName = new Map();
    for (const tpl of metaTemplates) {
      if (!metaByName.has(tpl.name)) metaByName.set(tpl.name, []);
      metaByName.get(tpl.name).push(tpl);
    }

    const metaTargets = [];
    for (const name of OBSOLETE_META_TEMPLATES) {
      const matches = metaByName.get(name) || [];
      if (matches.length > 0) {
        metaTargets.push({ name, instances: matches });
      }
    }

    const dbMetaTargets = dbTemplates.filter((d) => OBSOLETE_META_TEMPLATES.includes(d.name));
    const dbLegacyTargets = dbTemplates.filter((d) => OBSOLETE_DB_LEGACY_IDS.includes(String(d._id)));
    const defaultPassDoc = dbTemplates.find((d) => String(d._id) === GENERIC_DEFAULT_PASS_TEMPLATE_ID);

    console.log(`Before Counts -> Meta WABA: ${metaTemplates.length} | DB whatsapp_template: ${dbTemplates.length}`);
    console.log(`Active QUEUED/SENDING conflicts: ${queuedConflict}`);
    console.log(`Meta Templates to delete      : ${metaTargets.length} (${OBSOLETE_META_TEMPLATES.length} allowlisted names)`);
    console.log(`DB Meta rows to delete        : ${dbMetaTargets.length}`);
    console.log(`DB Legacy manual rows delete  : ${dbLegacyTargets.length}`);
    console.log(`Default Pass fallback restore : ${defaultPassDoc ? `${defaultPassDoc.name} (current type=${defaultPassDoc.type || 'none'}, isActive=${defaultPassDoc.isActive})` : 'NOT FOUND'}\n`);

    console.log('Target Meta Samples:');
    metaTargets.forEach((t) => {
      console.log(` - ${t.name} [ids=${t.instances.map((i) => `${i.id}(${i.language}/${i.category})`).join(', ')}]`);
    });

    if (dbLegacyTargets.length > 0) {
      console.log('\nTarget Legacy DB Manual Rows:');
      dbLegacyTargets.forEach((d) => {
        console.log(` - ${d._id}: "${d.name}" (type=${d.type}, isActive=${d.isActive})`);
      });
    }

    const remainingMeta = metaTemplates.filter((t) => !OBSOLETE_META_TEMPLATES.includes(t.name));
    console.log(`\nProjected Meta Remaining (${remainingMeta.length}): ${remainingMeta.map((t) => t.name).join(', ')}`);

    if (!executeProd || verifyOnly) {
      console.log('\n[DRY RUN / VERIFY COMPLETE] Zero changes written.');
      return;
    }

    if (env.DATABASE_ENV !== 'PRODUCTION') {
      console.error('[ABORT] --execute-prod safety check: resolved DB is not PRODUCTION.');
      process.exit(1);
    }

    // 3. Create Pre-Mutation JSON Backup (Rule 15 #12)
    const backupsDir = fs.existsSync(path.resolve(process.cwd(), 'backups'))
      ? path.resolve(process.cwd(), 'backups')
      : path.resolve(process.cwd(), 'backend', 'backups');
    fs.mkdirSync(backupsDir, { recursive: true });
    const backupFile = path.join(backupsDir, `whatsapp_templates_backup_${Date.now()}.json`);
    fs.writeFileSync(
      backupFile,
      JSON.stringify(
        {
          createdAt: new Date().toISOString(),
          wabaId: env.WHATSAPP_WABA_ID,
          databaseName: env.DATABASE_NAME,
          beforeMetaCount: metaTemplates.length,
          beforeDbCount: dbTemplates.length,
          metaTemplates,
          dbTemplates
        },
        null,
        2
      )
    );
    console.log(`\nBackup saved -> ${backupFile}`);

    // 4. Delete from Meta WABA
    let metaDeleted = 0;
    let metaSkipped = 0;
    let metaFailed = 0;

    for (const name of OBSOLETE_META_TEMPLATES) {
      if (!metaByName.has(name)) {
        metaSkipped++;
        continue;
      }
      const delUrl = getMetaGraphApiUrl(`${env.WHATSAPP_WABA_ID}/message_templates?name=${encodeURIComponent(name)}`);
      try {
        const res = await fetch(delUrl, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}` }
        });
        const data = await res.json();
        if (res.ok && data.success) {
          console.log(` [META DELETED] ${name}`);
          metaDeleted++;
        } else {
          console.error(` [META FAILED]  ${name}: ${data.error?.message || JSON.stringify(data)}`);
          metaFailed++;
        }
      } catch (err) {
        console.error(` [META ERROR]   ${name}: ${err.message}`);
        metaFailed++;
      }
      await new Promise((r) => setTimeout(r, 250));
    }

    // 5. Delete matching rows from MongoDB `whatsapp_template`
    const dbDeleteNamesResult = await WhatsappTemplate.deleteMany({
      name: { $in: OBSOLETE_META_TEMPLATES }
    });
    const legacyObjectIds = OBSOLETE_DB_LEGACY_IDS.filter((id) => mongoose.isValidObjectId(id)).map(
      (id) => new mongoose.Types.ObjectId(id)
    );
    const dbDeleteLegacyResult = legacyObjectIds.length > 0
      ? await WhatsappTemplate.deleteMany({ _id: { $in: legacyObjectIds } })
      : { deletedCount: 0 };

    // 6. Ensure generic Default Pass Delivery is active for `type: 'pass_delivery'`
    let restoredDefault = false;
    if (mongoose.isValidObjectId(GENERIC_DEFAULT_PASS_TEMPLATE_ID)) {
      const upd = await WhatsappTemplate.updateOne(
        { _id: new mongoose.Types.ObjectId(GENERIC_DEFAULT_PASS_TEMPLATE_ID) },
        { $set: { type: 'pass_delivery', isActive: true } }
      );
      restoredDefault = upd.matchedCount > 0;
    }

    // 7. Post-mutation verification
    const afterMeta = await fetchAllMetaTemplates();
    const afterDb = await WhatsappTemplate.find({}, { name: 1, language: 1, category: 1, isActive: 1, type: 1 }).lean();

    console.log('\n================================================================');
    console.log('CLEANUP SUMMARY');
    console.log(`Meta Deleted: ${metaDeleted} | Already Absent: ${metaSkipped} | Failed: ${metaFailed}`);
    console.log(`DB Deleted (Meta sync rows): ${dbDeleteNamesResult.deletedCount} | Legacy rows: ${dbDeleteLegacyResult.deletedCount}`);
    console.log(`Generic Default Pass Delivery restored: ${restoredDefault}`);
    console.log(`After Counts -> Meta WABA: ${afterMeta.length} | DB whatsapp_template: ${afterDb.length}`);
    console.log('Remaining Meta Templates:');
    afterMeta.forEach((t) => console.log(`  - ${t.name} (${t.id}, ${t.language}, ${t.category}, ${t.status})`));
    console.log('================================================================');
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
