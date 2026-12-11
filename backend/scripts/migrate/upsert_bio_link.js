/**
 * PURPOSE:
 * Idempotently upsert one or more curated bio-link entries into MongoDB `bio_links`
 * (slug: 'default') from an external JSON payload file, preserving click counts and
 * dynamically sorting dated event links in chronological order before utility links.
 *
 * COLLECTIONS / PROVIDERS:
 * - MongoDB: bio_links (slug: 'default')
 *
 * USAGE:
 *   Dry-run on Test DB:
 *     node scripts/migrate/upsert_bio_link.js --file=<path-to-json>
 *   Apply on Test DB:
 *     node scripts/migrate/upsert_bio_link.js --file=<path-to-json> --apply
 *   Dry-run on Production DB:
 *     node scripts/migrate/upsert_bio_link.js --file=<path-to-json> --prod
 *   Apply on Production DB:
 *     node scripts/migrate/upsert_bio_link.js --file=<path-to-json> --prod --apply --allow-production
 *
 * SAFETY & GUARDS:
 * - Defaults to dry-run on test database (`backend/.env`).
 * - Production target requires `--prod` (and `--allow-production` when `--apply` is passed).
 * - Fails closed if `--file` is missing, unreadable, empty, or fails schema validation.
 * - Prints resolved database, masked target URI, cohort preview before mutation,
 *   saves timestamped JSON backup in `backend/scripts/migrate/backups/`, and verifies post-update state.
 * - Idempotent: matches by `id` or normalized URL and preserves existing `clickCount`.
 *
 * ROLLBACK:
 * - Restore from `backend/scripts/migrate/backups/bio_links_backup_<db>_<timestamp>.json`
 */

import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}

import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

const ALLOWED_ICONS = new Set([
  'Ticket', 'Calendar', 'Sparkles', 'Heart', 'Users', 'MapPin',
  'ExternalLink', 'MessageCircle', 'Video', 'Award', 'Globe', 'BookOpen'
]);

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

function getArg(flag) {
  const prefix = `${flag}=`;
  const direct = process.argv.find((a) => a.startsWith(prefix));
  if (direct) return direct.slice(prefix.length).trim();
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1] && !process.argv[idx + 1].startsWith('--')) {
    return process.argv[idx + 1].trim();
  }
  return '';
}

function getIstNowParts() {
  const ist = new Date(Date.now() + 330 * 60 * 1000);
  return { year: ist.getUTCFullYear(), month: ist.getUTCMonth() + 1 };
}

function normalizeUrl(raw = '') {
  return String(raw)
    .trim()
    .toLowerCase()
    .replace(/^(https?:\/\/)www\./, '$1')
    .replace(/\/+$/, '');
}

function isUtilityLink(link) {
  const groupLower = String(link.group || '').toLowerCase();
  const idLower = String(link.id || '').toLowerCase();
  const urlLower = String(link.url || '').toLowerCase();
  return (
    groupLower.includes('support') ||
    groupLower.includes('contact') ||
    groupLower.includes('official') ||
    idLower.includes('whatsapp') ||
    idLower.includes('website') ||
    urlLower.startsWith('https://wa.me/')
  );
}

function parseEventDateIso(link, istNow) {
  if (isUtilityLink(link)) return null;
  const text = `${link.title || ''} | ${link.subtitle || ''} | ${link.badge || ''}`;
  const regex = /\b(?:\d{1,2}\/)?(\d{1,2})[\s-]+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:[\s,-]+(20\d{2}))?\b/gi;

  let bestMatch = null;
  let match;
  while ((match = regex.exec(text)) !== null) {
    const day = Number(match[1]);
    const month = MONTHS[match[2].toLowerCase()];
    const explicitYear = match[3] ? Number(match[3]) : null;
    if (!month || day < 1 || day > 31) continue;
    if (!bestMatch || (!bestMatch.explicitYear && explicitYear)) {
      bestMatch = { day, month, explicitYear };
    }
    if (explicitYear) break;
  }

  if (!bestMatch) return null;
  const year = bestMatch.explicitYear
    || ((istNow.month >= 9 && bestMatch.month <= 4) ? istNow.year + 1 : istNow.year);

  return `${year}-${String(bestMatch.month).padStart(2, '0')}-${String(bestMatch.day).padStart(2, '0')}`;
}

function validateLinkPayload(link, idx) {
  if (!link || typeof link !== 'object') {
    throw new Error(`Payload item[${idx}] must be an object.`);
  }
  const requiredFields = ['id', 'title', 'url'];
  for (const field of requiredFields) {
    if (!String(link[field] || '').trim()) {
      throw new Error(`Payload item[${idx}] is missing required field "${field}".`);
    }
  }
  if (String(link.title).trim().length > 150) {
    throw new Error(`Payload item[${idx}] title exceeds 150 chars.`);
  }
  if (String(link.subtitle || '').trim().length > 250) {
    throw new Error(`Payload item[${idx}] subtitle exceeds 250 chars.`);
  }
  if (String(link.badge || '').trim().length > 50) {
    throw new Error(`Payload item[${idx}] badge exceeds 50 chars.`);
  }
  if (link.icon && !ALLOWED_ICONS.has(link.icon)) {
    throw new Error(`Payload item[${idx}] has unsupported icon "${link.icon}".`);
  }
}

const isApply = process.argv.includes('--apply');
const isAllowProduction = process.argv.includes('--allow-production');
const isProdTarget = process.argv.includes('--prod') || isAllowProduction;
const noSort = process.argv.includes('--no-sort');
const fileArg = getArg('--file');

if (!fileArg) {
  console.error('[ERROR] Missing required --file=<path-to-json> argument.');
  process.exit(1);
}

const resolvedPayloadPath = path.resolve(fileArg);
if (!fs.existsSync(resolvedPayloadPath)) {
  console.error(`[ERROR] Payload JSON file not found: ${resolvedPayloadPath}`);
  process.exit(1);
}

let rawPayload;
try {
  rawPayload = JSON.parse(fs.readFileSync(resolvedPayloadPath, 'utf8'));
} catch (err) {
  console.error(`[ERROR] Failed to parse JSON payload (${resolvedPayloadPath}): ${err.message}`);
  process.exit(1);
}

const targetLinks = Array.isArray(rawPayload) ? rawPayload : rawPayload?.links;
if (!Array.isArray(targetLinks) || targetLinks.length === 0) {
  console.error('[ERROR] Payload JSON must be a non-empty array or an object containing a non-empty "links" array.');
  process.exit(1);
}
targetLinks.forEach(validateLinkPayload);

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

if (isProductionDb && !isProdTarget) {
  console.error('\n[SAFETY HALT] Resolved database is PRODUCTION ("ekdujekeliye") without --prod flag.');
  process.exit(1);
}

if (isProductionDb && isApply && !isAllowProduction) {
  console.error('\n[SAFETY HALT] Target is PRODUCTION database ("ekdujekeliye").');
  console.error('Pass --prod --apply --allow-production explicitly to execute mutations on production.\n');
  process.exit(1);
}

const maskedUri = targetUri.replace(/mongodb(\+srv)?:\/\/([^:]+):([^@]+)@/, 'mongodb$1://$2:***@');

console.log('='.repeat(70));
console.log('Operational Script: Upsert Bio Links');
console.log(`Target Environment : ${isProductionDb ? 'PRODUCTION' : 'TEST/DEV'}`);
console.log(`Database Name      : ${dbName}`);
console.log(`Target URI         : ${maskedUri}`);
console.log(`Payload File       : ${resolvedPayloadPath} (${targetLinks.length} item(s))`);
console.log(`Chronological Sort : ${noSort ? 'DISABLED (--no-sort)' : 'ENABLED (Dynamic Date + Utility Trailing)'}`);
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
  console.log(`\nBefore count in [${dbName}]: ${existingLinks.length}`);

  const updatedList = existingLinks.map((l, idx) => ({ ...l, _origIdx: idx }));
  let added = 0;
  let updated = 0;

  for (const item of targetLinks) {
    const cleanItem = {
      id: String(item.id).trim(),
      title: String(item.title).trim(),
      subtitle: String(item.subtitle || '').trim(),
      url: String(item.url).trim(),
      badge: String(item.badge || '').trim(),
      icon: item.icon || 'Calendar',
      thumbnailUrl: String(item.thumbnailUrl || '/logo.png').trim(),
      group: String(item.group || 'Upcoming Seminars').trim(),
      city: String(item.city || '').trim(),
      isActive: item.isActive !== undefined ? Boolean(item.isActive) : true,
      isHighlighted: item.isHighlighted !== undefined ? Boolean(item.isHighlighted) : true
    };

    const targetNormUrl = normalizeUrl(cleanItem.url);
    const idx = updatedList.findIndex(
      (l) => l.id === cleanItem.id || normalizeUrl(l.url) === targetNormUrl
    );

    if (idx !== -1) {
      updatedList[idx] = {
        ...updatedList[idx],
        ...cleanItem,
        clickCount: Number(updatedList[idx].clickCount || 0)
      };
      updated += 1;
    } else {
      updatedList.push({
        ...cleanItem,
        clickCount: Number(item.clickCount || 0),
        _origIdx: updatedList.length
      });
      added += 1;
    }
  }

  const istNow = getIstNowParts();
  let finalLinks;

  if (noSort) {
    finalLinks = updatedList.map(({ _origIdx, ...clean }, idx) => ({
      ...clean,
      order: idx
    }));
  } else {
    finalLinks = updatedList
      .sort((a, b) => {
        const aUtil = isUtilityLink(a);
        const bUtil = isUtilityLink(b);
        if (aUtil !== bUtil) return aUtil ? 1 : -1;

        const aIso = parseEventDateIso(a, istNow) || '9998-12-31';
        const bIso = parseEventDateIso(b, istNow) || '9998-12-31';
        if (aIso !== bIso) return aIso.localeCompare(bIso);

        const orderDiff = Number(a.order ?? a._origIdx ?? 0) - Number(b.order ?? b._origIdx ?? 0);
        if (orderDiff !== 0) return orderDiff;
        return (a._origIdx ?? 0) - (b._origIdx ?? 0);
      })
      .map(({ _origIdx, ...clean }, idx) => ({
        ...clean,
        order: idx
      }));
  }

  console.log(`Cohort change: added=${added}, updated=${updated}, finalTotal=${finalLinks.length}`);
  console.log('\nFinal Ordered Preview:');
  finalLinks.forEach((l, i) => {
    const parsedIso = parseEventDateIso(l, istNow) || (isUtilityLink(l) ? 'utility' : 'undated');
    console.log(`  [${i}] order=${l.order} | date=${parsedIso} | city=${l.city || '-'} | group=${l.group} | title=${l.title}`);
  });

  if (!isApply) {
    console.log('\n[DRY-RUN COMPLETE] No mutations executed. Pass --apply (and --prod --allow-production for prod) to apply.');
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
    { $set: { links: finalLinks } }
  );
  console.log(`[UPDATE] matched=${result.matchedCount}, modified=${result.modifiedCount}`);

  const verifiedDoc = await col.findOne({ slug: 'default' });
  const verifiedMatches = (verifiedDoc?.links || []).filter((l) =>
    targetLinks.some((t) => t.id === l.id)
  );
  console.log(`[VERIFY] Found ${verifiedMatches.length}/${targetLinks.length} target link(s) in [${dbName}] (total=${verifiedDoc?.links?.length || 0}).`);
  verifiedMatches.forEach((m) => {
    console.log(`  Verified: id=${m.id} order=${m.order} isActive=${m.isActive} url=${m.url}`);
  });

  await conn.close();
}

run().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
