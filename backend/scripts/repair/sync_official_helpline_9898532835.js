/**
 * PURPOSE:
 * Synchronize all public helpline & WhatsApp fields across MongoDB (`setting`, `bio_links`, `program`)
 * to the single official website helpline: +91 98985 32835 / 9898532835 / 919898532835.
 * Replaces any stale numbers (82003 02328, 99049 36995, 88666 32835, 92135 32835) cleanly.
 *
 * COLLECTIONS / PROVIDERS:
 * - MongoDB: setting, bio_links, program (and isolated oct25 db `program` when present)
 *
 * SAFETY & GUARDS:
 * - Default: Dry-run mode on test database (backend/.env).
 * - Execute on test: --apply
 * - Production dry-run: --prod
 * - Execute on production: --apply --allow-production
 * - Saves pre-mutation JSON backup to backend/backups/ before any write.
 * - Idempotent: safe to re-run repeatedly.
 *
 * ROLLBACK:
 * - Restore affected documents from backend/backups/helpline_sync_backup_<db>_<timestamp>.json
 */

import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}

import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

const isApply = process.argv.includes('--apply');
const isAllowProduction = process.argv.includes('--allow-production');
const isProdTarget = process.argv.includes('--prod') || isAllowProduction;

const envFile = isProdTarget
  ? (fs.existsSync('backend/.env.production') ? 'backend/.env.production' : '.env.production')
  : (fs.existsSync('backend/.env') ? 'backend/.env' : '.env');

if (!fs.existsSync(envFile)) {
  console.error(`[ERROR] Target env file not found: ${envFile}`);
  process.exit(1);
}

const envContent = fs.readFileSync(envFile, 'utf8');
let targetUri = '';
for (const line of envContent.split(/\r?\n/)) {
  const trimmed = line.trim();
  if (trimmed.startsWith('MONGO_URI=')) {
    targetUri = trimmed.substring('MONGO_URI='.length).replace(/^["']|["']$/g, '').trim();
    break;
  }
}

if (!targetUri) {
  console.error(`[ERROR] MONGO_URI not found in ${envFile}`);
  process.exit(1);
}

const qIdx = targetUri.indexOf('?');
const cleanUri = qIdx !== -1 ? targetUri.substring(0, qIdx) : targetUri;
const dbName = cleanUri.substring(cleanUri.lastIndexOf('/') + 1);
const isProductionDb = dbName === 'ekdujekeliye';

if (isProductionDb && isApply && !isAllowProduction) {
  console.error('\n[SAFETY HALT] Target is PRODUCTION database ("ekdujekeliye").');
  console.error('Pass --apply --allow-production explicitly to execute mutations on production.\n');
  process.exit(1);
}

const maskedUri = targetUri.replace(/mongodb(\+srv)?:\/\/([^:]+):([^@]+)@/, 'mongodb$1://$2:***@');

const TARGET_DISPLAY = '+91 98985 32835';
const TARGET_RAW10 = '9898532835';
const TARGET_WA = '919898532835';

function last10(v) {
  const d = String(v || '').replace(/\D/g, '');
  return d.length >= 10 ? d.slice(-10) : d;
}

console.log('='.repeat(70));
console.log('Operational Script: Sync Official Helpline (+91 98985 32835)');
console.log(`Target Environment : ${isProductionDb ? 'PRODUCTION' : 'TEST/DEV'}`);
console.log(`Database Name      : ${dbName}`);
console.log(`Target URI         : ${maskedUri}`);
console.log(`Execution Mode     : ${isApply ? 'APPLY (MUTATING)' : 'DRY-RUN (READ-ONLY)'}`);
console.log('='.repeat(70));

async function run() {
  const conn = await mongoose.createConnection(targetUri, {
    family: 4,
    serverSelectionTimeoutMS: 20000,
    socketTimeoutMS: 45000
  }).asPromise();

  const octDbName = isProductionDb ? 'ekdujekeliye_oct25' : 'ekdujekeliye_test_oct25';
  const octConn = conn.useDb(octDbName);

  const settings = await conn.collection('setting').find({}).toArray();
  const bioDoc = await conn.collection('bio_links').findOne({ slug: 'default' });
  const primaryPrograms = await conn.collection('program').find({
    $or: [{ contactPhone: { $nin: ['', null] } }, { contactWhatsapp: { $nin: ['', null] } }]
  }).toArray();
  const octPrograms = await octConn.collection('program').find({
    $or: [{ contactPhone: { $nin: ['', null] } }, { contactWhatsapp: { $nin: ['', null] } }]
  }).toArray().catch(() => []);

  const settingChanges = [];
  for (const s of settings) {
    if (s.key === 'global' || s.supportPhone !== undefined || s.supportWhatsapp !== undefined) {
      const needPhone = s.supportPhone !== TARGET_DISPLAY;
      const needWa = s.supportWhatsapp !== TARGET_DISPLAY;
      if (needPhone || needWa) {
        settingChanges.push({
          _id: s._id,
          key: s.key,
          before: { supportPhone: s.supportPhone, supportWhatsapp: s.supportWhatsapp },
          after: { supportPhone: TARGET_DISPLAY, supportWhatsapp: TARGET_DISPLAY }
        });
      }
    }
  }

  let bioNeedSocial = false;
  let bioNeedLink = false;
  if (bioDoc) {
    if (bioDoc.socialLinks?.whatsapp !== TARGET_WA) {
      bioNeedSocial = true;
    }
    if (Array.isArray(bioDoc.links)) {
      const waLink = bioDoc.links.find((l) => l.id === 'link_whatsapp_inquiry');
      if (waLink && last10(String(waLink.url || '').split('?')[0]) !== TARGET_RAW10) {
        bioNeedLink = true;
      }
    }
  }

  const programChanges = [];
  for (const [scope, list, targetDb] of [
    [dbName, primaryPrograms, 'primary'],
    [octDbName, octPrograms, 'oct25']
  ]) {
    for (const p of list) {
      const phoneBad = p.contactPhone && last10(p.contactPhone) !== TARGET_RAW10;
      const waBad = p.contactWhatsapp && last10(p.contactWhatsapp) !== TARGET_RAW10;
      if (phoneBad || waBad) {
        programChanges.push({
          scope,
          targetDb,
          _id: p._id,
          id: p.id,
          before: { contactPhone: p.contactPhone || '', contactWhatsapp: p.contactWhatsapp || '' },
          after: {
            contactPhone: phoneBad ? TARGET_RAW10 : p.contactPhone,
            contactWhatsapp: waBad ? TARGET_WA : p.contactWhatsapp
          }
        });
      }
    }
  }

  console.log(`\nPlanned updates:`);
  console.log(`  Settings (${settingChanges.length}):`, JSON.stringify(settingChanges));
  console.log(`  BioLink socialLinks.whatsapp (${bioNeedSocial}): "${bioDoc?.socialLinks?.whatsapp || ''}" -> "${TARGET_WA}"`);
  console.log(`  BioLink link_whatsapp_inquiry (${bioNeedLink})`);
  console.log(`  Programs (${programChanges.length}):`, JSON.stringify(programChanges));

  if (settingChanges.length === 0 && !bioNeedSocial && !bioNeedLink && programChanges.length === 0) {
    console.log('\n[INFO] All helpline records already match +91 98985 32835. Nothing to modify.');
    await conn.close();
    return;
  }

  if (!isApply) {
    console.log('\n[DRY-RUN COMPLETE] No mutations executed.');
    await conn.close();
    return;
  }

  const backupDir = fs.existsSync('backend/backups')
    ? path.resolve('backend/backups')
    : path.resolve('backups');
  fs.mkdirSync(backupDir, { recursive: true });
  const backupPath = path.join(backupDir, `helpline_sync_backup_${dbName}_${Date.now()}.json`);
  fs.writeFileSync(
    backupPath,
    JSON.stringify({ settings, bioDoc, primaryPrograms, octPrograms }, null, 2),
    'utf8'
  );
  console.log(`\n[BACKUP] Saved snapshot: ${backupPath}`);

  for (const ch of settingChanges) {
    await conn.collection('setting').updateOne(
      { _id: ch._id },
      { $set: ch.after }
    );
  }

  if (bioNeedSocial || bioNeedLink) {
    const nextLinks = (bioDoc.links || []).map((l) =>
      l.id === 'link_whatsapp_inquiry'
        ? { ...l, url: `https://wa.me/${TARGET_WA}?text=Hello%20Ek%20Duje%20Ke%20Liye%20Team` }
        : l
    );
    await conn.collection('bio_links').updateOne(
      { _id: bioDoc._id },
      {
        $set: {
          'socialLinks.whatsapp': TARGET_WA,
          ...(bioNeedLink ? { links: nextLinks } : {})
        }
      }
    );
  }

  for (const ch of programChanges) {
    const col = ch.targetDb === 'oct25' ? octConn.collection('program') : conn.collection('program');
    await col.updateOne({ _id: ch._id }, { $set: ch.after });
  }

  const verifiedSetting = await conn.collection('setting').findOne({ key: 'global' });
  const verifiedBio = await conn.collection('bio_links').findOne({ slug: 'default' });
  console.log('\nVERIFIED:', JSON.stringify({
    globalSupportPhone: verifiedSetting?.supportPhone,
    globalSupportWhatsapp: verifiedSetting?.supportWhatsapp,
    bioWhatsapp: verifiedBio?.socialLinks?.whatsapp,
    updatedSettings: settingChanges.length,
    updatedPrograms: programChanges.length
  }));

  await conn.close();
}

run().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
