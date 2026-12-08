/**
 * PURPOSE:
 * Remove outdated (past / already-started) event links from bio_links (slug: 'default')
 * based on Asia/Kolkata (IST) calendar date while keeping upcoming events and utility links
 * (WhatsApp, Website, etc.) untouched and re-indexing remaining links cleanly.
 *
 * COLLECTIONS / PROVIDERS:
 * - MongoDB: bio_links (slug: 'default')
 *
 * SAFETY & GUARDS:
 * - Default: Dry-run mode on test database (backend/.env).
 * - Execute on test: --apply
 * - Production dry-run: --prod
 * - Execute on production: --apply --allow-production
 * - Optional cutoff override: --cutoff=YYYY-MM-DD (defaults to current IST date; removes eventDate <= cutoff when --include-today is set, else eventDate < cutoff).
 * - Prints resolved database, masked target URI, cohort preview before mutation, and verification query after mutation.
 * - Saves timestamped JSON backup in backend/scripts/migrate/backups/ prior to mutating.
 * - Idempotent: re-running when no outdated links remain exits cleanly without writing.
 *
 * ROLLBACK:
 * - Restore from backend/scripts/migrate/backups/bio_links_backup_<db>_<timestamp>.json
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
const includeToday = process.argv.includes('--include-today');

function getCurrentIstDateIso() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
}

const cutoffArg = process.argv.find((a) => a.startsWith('--cutoff='));
const cutoffIso = cutoffArg ? cutoffArg.split('=')[1].trim() : getCurrentIstDateIso();
if (!/^\d{4}-\d{2}-\d{2}$/.test(cutoffIso)) {
  console.error(`[ERROR] Invalid --cutoff date format "${cutoffIso}". Expected YYYY-MM-DD.`);
  process.exit(1);
}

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

const MONTHS = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12
};

function parseEventDateIso(link) {
  const text = `${link.title || ''} | ${link.subtitle || ''} | ${link.badge || ''} | ${link.url || ''}`;
  // Never mark support/utility links as dated events
  const groupLower = (link.group || '').toLowerCase();
  const idLower = (link.id || '').toLowerCase();
  if (
    groupLower.includes('support') ||
    groupLower.includes('contact') ||
    groupLower.includes('official') ||
    idLower.includes('whatsapp') ||
    idLower.includes('website')
  ) {
    return null;
  }

  // Match patterns like "28/29 Nov", "04 December", "06 Feb 2027", "6-december-2026"
  const match = text.match(/\b(?:\d{1,2}\/)?(\d{1,2})[\s-]+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:[\s,-]+(20\d{2}))?\b/i);
  if (!match) return null;

  const day = Number(match[1]);
  const month = MONTHS[match[2].toLowerCase()];
  if (!month || day < 1 || day > 31) return null;

  let year = match[3] ? Number(match[3]) : null;
  if (!year) {
    // Infer season year relative to cutoff year (Jan-Mar following Oct-Dec rolls into next year)
    const cutoffYear = Number(cutoffIso.slice(0, 4));
    const cutoffMonth = Number(cutoffIso.slice(5, 7));
    year = (cutoffMonth >= 9 && month <= 4) ? cutoffYear + 1 : cutoffYear;
  }

  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function isOutdatedLink(link) {
  const isoDate = parseEventDateIso(link);
  if (!isoDate) return { outdated: false, isoDate: null };
  const outdated = includeToday ? isoDate <= cutoffIso : isoDate < cutoffIso;
  return { outdated, isoDate };
}

console.log('='.repeat(70));
console.log('Operational Script: Remove Outdated Bio Links');
console.log(`Target Environment : ${isProductionDb ? 'PRODUCTION' : 'TEST/DEV'}`);
console.log(`Database Name      : ${dbName}`);
console.log(`Target URI         : ${maskedUri}`);
console.log(`Cutoff (IST)       : ${cutoffIso} (${includeToday ? 'remove <= cutoff' : 'remove < cutoff'})`);
console.log(`Execution Mode     : ${isApply ? 'APPLY (MUTATING)' : 'DRY-RUN (READ-ONLY)'}`);
console.log('='.repeat(70));

async function run() {
  const conn = await mongoose.createConnection(targetUri, {
    family: 4,
    serverSelectionTimeoutMS: 20000,
    socketTimeoutMS: 45000
  }).asPromise();

  const col = conn.collection('bio_links');
  const doc = await col.findOne({ slug: 'default' });
  if (!doc) {
    console.error(`[ERROR] No bio_links document with slug "default" found in ${dbName}.`);
    await conn.close();
    process.exit(1);
  }

  const existingLinks = Array.isArray(doc.links) ? doc.links : [];
  const toRemove = [];
  const toKeep = [];

  for (const link of existingLinks) {
    const check = isOutdatedLink(link);
    if (check.outdated) {
      toRemove.push({ ...link, _parsedDate: check.isoDate });
    } else {
      toKeep.push({ ...link, _parsedDate: check.isoDate });
    }
  }

  console.log(`\nBefore count in [${dbName}]: ${existingLinks.length}`);
  console.log(`Links flagged for REMOVAL (${toRemove.length}):`);
  toRemove.forEach((l, i) => {
    console.log(`  [${i + 1}] (${l._parsedDate}) ${l.id} | ${l.title}`);
  });

  const reindexedKeep = toKeep
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map(({ _parsedDate, ...cleanLink }, idx) => ({
      ...cleanLink,
      order: idx
    }));

  console.log(`\nLinks to KEEP (${reindexedKeep.length}):`);
  reindexedKeep.forEach((l) => {
    console.log(`  [${l.order}] ${l.id} | ${l.title}`);
  });

  if (toRemove.length === 0) {
    console.log('\n[INFO] Zero outdated links detected. Nothing to modify.');
    await conn.close();
    return;
  }

  if (!isApply) {
    console.log('\n[DRY-RUN COMPLETE] No mutations executed. Pass --apply (and --allow-production for prod) to apply.');
    await conn.close();
    return;
  }

  const backupDir = fs.existsSync('backend/scripts/migrate')
    ? path.resolve('backend/scripts/migrate/backups')
    : path.resolve('scripts/migrate/backups');
  fs.mkdirSync(backupDir, { recursive: true });
  const backupFile = path.join(
    backupDir,
    `bio_links_backup_${dbName}_${new Date().toISOString().replace(/[:.]/g, '-')}.json`
  );
  fs.writeFileSync(backupFile, JSON.stringify(doc, null, 2), 'utf8');
  console.log(`\n[BACKUP] Saved snapshot: ${backupFile}`);

  const result = await col.updateOne(
    { slug: 'default' },
    { $set: { links: reindexedKeep } }
  );
  console.log(`[UPDATE] matched=${result.matchedCount}, modified=${result.modifiedCount}`);

  const verifiedDoc = await col.findOne({ slug: 'default' });
  console.log(`[VERIFY] Post-update links count in [${dbName}]: ${verifiedDoc?.links?.length || 0}`);

  await conn.close();
}

run().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
