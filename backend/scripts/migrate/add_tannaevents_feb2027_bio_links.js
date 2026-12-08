/**
 * PURPOSE:
 * Add upcoming Valentine Week Special Edition seminar links (Tanna Events, Feb 2027)
 * in chronological date-wise & city-wise order to bio_links (/links):
 * 1. Sat, 06 Feb 2027 (8:30 PM) — Rajkot (Pramukh Swami Auditorium)
 * 2. Thu, 11 Feb 2027 (8:30 PM) — Ahmedabad (Pandit Deendayal Upadhyay Auditorium)
 * 3. Fri, 12 Feb 2027 (8:30 PM) — Gandhinagar (Town Hall Sector 17)
 * 4. Sat, 13 Feb 2027 (8:30 PM) — Vapi-Valsad (Kanu Desai VIA Auditorium, GIDC Vapi)
 * 5. Sun, 14 Feb 2027 (8:30 PM) — Vadodara (Pandit Deendayal Upadhyay Nagargruh)
 *
 * COLLECTIONS / PROVIDERS:
 * - MongoDB: bio_links (slug: 'default')
 * - Cloudflare R2 / Local: https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev/linktree/valentine_week_feb2027.jpg
 *
 * SAFETY & GUARDS:
 * - Default: Dry-run mode on test database (backend/.env).
 * - Execute on test: --apply
 * - Production dry-run: --prod
 * - Execute on production: --apply --allow-production
 * - Prints resolved database and masked connection target.
 * - Saves a timestamped JSON backup in backend/scripts/migrate/backups/ before mutating.
 * - Idempotent: checks existing links by id or normalized URL and updates in-place without duplicating.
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

console.log('='.repeat(70));
console.log('Operational Script: Add Tanna Events Feb 2027 Bio Links');
console.log(`Target Environment : ${isProductionDb ? 'PRODUCTION' : 'TEST/DEV'}`);
console.log(`Database Name      : ${dbName}`);
console.log(`Target URI         : ${maskedUri}`);
console.log(`Execution Mode     : ${isApply ? 'APPLY (MUTATING)' : 'DRY-RUN (READ-ONLY)'}`);
console.log('='.repeat(70));

const BANNER_URL = 'https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev/linktree/valentine_week_feb2027.jpg';

const VALENTINE_WEEK_LINKS = [
  {
    id: 'link_rajkot_06feb_valentine',
    title: 'Ek Duje Ke Liye (Valentine Week) - 06 Feb - Rajkot',
    subtitle: 'Pramukh Swami Auditorium, Rajkot • 06 Feb 2027 (8:30 PM)',
    url: 'https://www.tannaevents.com/events/ek-duje-ke-liye-valentine-week-special-edition-rajkot',
    badge: 'Rajkot • 06 Feb',
    icon: 'Calendar',
    thumbnailUrl: BANNER_URL,
    group: 'Valentine Week Special • Feb 2027',
    city: 'Rajkot',
    isActive: true,
    isHighlighted: true,
    clickCount: 0
  },
  {
    id: 'link_ahmedabad_11feb_valentine',
    title: 'Ek Duje Ke Liye (Valentine Week) - 11 Feb - Ahmedabad',
    subtitle: 'Pandit Deendayal Upadhyay Auditorium, Bodakdev • 11 Feb 2027 (8:30 PM)',
    url: 'https://www.tannaevents.com/events/ek-duje-ke-liye-valentine-week-special-edition-ahmedabad',
    badge: 'Ahmedabad • 11 Feb',
    icon: 'Calendar',
    thumbnailUrl: BANNER_URL,
    group: 'Valentine Week Special • Feb 2027',
    city: 'Ahmedabad',
    isActive: true,
    isHighlighted: true,
    clickCount: 0
  },
  {
    id: 'link_gandhinagar_12feb_valentine',
    title: 'Ek Duje Ke Liye (Valentine Week) - 12 Feb - Gandhinagar',
    subtitle: 'Town Hall Sector 17, Gandhinagar • 12 Feb 2027 (8:30 PM)',
    url: 'https://www.tannaevents.com/events/ek-duje-ke-liye-valentine-week-special-edition-gandhinagar',
    badge: 'Gandhinagar • 12 Feb',
    icon: 'Calendar',
    thumbnailUrl: BANNER_URL,
    group: 'Valentine Week Special • Feb 2027',
    city: 'Gandhinagar',
    isActive: true,
    isHighlighted: true,
    clickCount: 0
  },
  {
    id: 'link_vapi_valsad_13feb_valentine',
    title: 'Ek Duje Ke Liye (Valentine Week) - 13 Feb - Vapi-Valsad',
    subtitle: 'Kanu Desai VIA Auditorium, GIDC Vapi • 13 Feb 2027 (8:30 PM)',
    url: 'https://www.tannaevents.com/events/ek-duje-ke-liye-valentine-week-special-edition-vapi-valsad',
    badge: 'Vapi-Valsad • 13 Feb',
    icon: 'Calendar',
    thumbnailUrl: BANNER_URL,
    group: 'Valentine Week Special • Feb 2027',
    city: 'Vapi-Valsad',
    isActive: true,
    isHighlighted: true,
    clickCount: 0
  },
  {
    id: 'link_vadodara_14feb_valentine',
    title: 'Ek Duje Ke Liye (Valentine Week) - 14 Feb - Vadodara',
    subtitle: 'Pandit Deendayal Upadhyay Nagargruh, Vadodara • 14 Feb 2027 (8:30 PM)',
    url: 'https://www.tannaevents.com/events/ek-duje-ke-liye-valentine-week-special-edition-vadodara',
    badge: 'Vadodara • 14 Feb',
    icon: 'Calendar',
    thumbnailUrl: BANNER_URL,
    group: 'Valentine Week Special • Feb 2027',
    city: 'Vadodara',
    isActive: true,
    isHighlighted: true,
    clickCount: 0
  }
];

function normalizeUrl(raw = '') {
  return String(raw).trim().toLowerCase().replace(/\/+$/, '');
}

function eventOrderPriority(link) {
  const id = (link.id || '').toLowerCase();
  const url = normalizeUrl(link.url || '');
  const title = (link.title || '').toLowerCase();

  if (id.includes('28_29nov') || url.includes('3748') || title.includes('28/29 nov')) return 1;
  if (id.includes('04dec') || url.includes('3601') || title.includes('04 december - jamnagar')) return 2;
  if (id.includes('surat_06dec') || url.includes('surat-6-december-2026')) return 3;
  if (id.includes('rajkot_08dec') || url.includes('thanganat')) return 4;
  if (id.includes('surat_13dec') || url.includes('surat-13-december-2026')) return 5;
  if (id.includes('19dec') || url.includes('3780')) return 6;
  if (id.includes('mehsana') || url.includes('ekaaevent')) return 7;
  if (id.includes('anand') || url.includes('ded1rtvxyma')) return 8;
  if (id === 'link_rajkot_06feb_valentine' || url.includes('valentine-week-special-edition-rajkot')) return 20;
  if (id === 'link_ahmedabad_11feb_valentine' || url.includes('valentine-week-special-edition-ahmedabad')) return 21;
  if (id === 'link_gandhinagar_12feb_valentine' || url.includes('valentine-week-special-edition-gandhinagar')) return 22;
  if (id === 'link_vapi_valsad_13feb_valentine' || url.includes('valentine-week-special-edition-vapi-valsad')) return 23;
  if (id === 'link_vadodara_14feb_valentine' || url.includes('valentine-week-special-edition-vadodara')) return 24;
  if (id.includes('whatsapp') || url.includes('wa.me')) return 90;
  if (id.includes('website') || url === 'https://www.ekdujekeliye.in') return 91;
  return 50;
}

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

  let updatedList = [...existingLinks];
  let added = 0;
  let updated = 0;

  for (const targetLink of VALENTINE_WEEK_LINKS) {
    const targetNormUrl = normalizeUrl(targetLink.url);
    const idx = updatedList.findIndex(
      (l) => l.id === targetLink.id || normalizeUrl(l.url) === targetNormUrl
    );
    if (idx !== -1) {
      updatedList[idx] = {
        ...updatedList[idx],
        ...targetLink,
        clickCount: updatedList[idx].clickCount || 0
      };
      updated += 1;
    } else {
      updatedList.push(targetLink);
      added += 1;
    }
  }

  const sortedLinks = updatedList
    .sort((a, b) => eventOrderPriority(a) - eventOrderPriority(b))
    .map((link, idx) => ({
      ...link,
      order: idx
    }));

  console.log(`Cohort change: added=${added}, updated=${updated}, finalTotal=${sortedLinks.length}`);
  console.log('\nFinal Ordered Preview:');
  sortedLinks.forEach((l, i) => {
    console.log(`  [${i}] order=${l.order} | ${l.group} | ${l.city || '-'} | ${l.title}`);
  });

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
    { $set: { links: sortedLinks } }
  );
  console.log(`[UPDATE] matched=${result.matchedCount}, modified=${result.modifiedCount}`);

  const verifiedDoc = await col.findOne({ slug: 'default' });
  const verifiedFeb = (verifiedDoc?.links || []).filter((l) =>
    VALENTINE_WEEK_LINKS.some((v) => v.id === l.id)
  );
  console.log(`[VERIFY] Found ${verifiedFeb.length}/${VALENTINE_WEEK_LINKS.length} Valentine Week links in [${dbName}] (total=${verifiedDoc?.links?.length || 0}).`);

  await conn.close();
}

run().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
