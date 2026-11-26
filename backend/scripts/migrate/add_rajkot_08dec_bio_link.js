/**
 * PURPOSE:
 * Add Rajkot upcoming seminar link (Tue, 08 Dec 2026 at Hemu Gadhvi Hall, Tagore Marg, Rajkot)
 * to the bio links (/links) page in the bio_links collection:
 * - Event: EK DUJE K LIYE | MANISH VAGHASIYA
 * - Date: 08 Dec 2026 (Tue)
 * - Venue: Hemu Gadhvi Hall, Tagore Marg, Rajkot
 * - URL: https://thanganat.co.in/events/ek-duje-k-liye-manish-vaghasiya?utm_source=whatsapp&utm_medium=social_share
 * - Thumbnail: https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev/linktree/rajkot_08dec.jpg
 *
 * COLLECTIONS / PROVIDERS:
 * - MongoDB: bio_links (slug: 'default')
 * - Cloudflare R2 / Local: /images/linktree/rajkot_08dec.jpg
 *
 * SAFETY & GUARDS:
 * - Default: Dry-run mode on test database.
 * - Execute on test: --apply
 * - Execute on production: --apply --allow-production
 * - Prints resolved database and masked connection target.
 * - Saves a timestamped JSON backup before performing any mutation.
 * - Idempotent: checks for existing links by ID or URL and updates in-place or inserts cleanly.
 *
 * ROLLBACK:
 * - Rollback JSON backup is saved in backend/scripts/migrate/backups/bio_links_backup_<db>_<timestamp>.json.
 * - To restore: db.bio_links.replaceOne({ slug: 'default' }, <backup_json>)
 */

import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
try {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch (_) {}

import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

// CLI flags
const isApply = process.argv.includes('--apply');
const isAllowProduction = process.argv.includes('--allow-production');
const isProdTarget = process.argv.includes('--prod') || isAllowProduction;

// Resolve target environment & config
const envFile = isProdTarget ? 'backend/.env.production' : 'backend/.env';
if (!fs.existsSync(envFile)) {
  console.error(`[ERROR] Target env file not found: ${envFile}`);
  process.exit(1);
}

const envContent = fs.readFileSync(envFile, 'utf8');
let targetUri = '';
for (const line of envContent.split('\n')) {
  const trimmed = line.trim();
  if (trimmed.startsWith('MONGO_URI=')) {
    targetUri = trimmed.substring('MONGO_URI='.length).replace(/^["']|["']$/g, '');
    break;
  }
}

if (!targetUri) {
  console.error(`[ERROR] MONGO_URI not found in ${envFile}`);
  process.exit(1);
}

// Extract DB name
const qIdx = targetUri.indexOf('?');
const cleanUri = qIdx !== -1 ? targetUri.substring(0, qIdx) : targetUri;
const dbName = cleanUri.substring(cleanUri.lastIndexOf('/') + 1);
const isProductionDb = dbName === 'ekdujekeliye';

// Production safety guard
if (isProductionDb && !isAllowProduction) {
  console.error('\n[SAFETY HALT] Target is PRODUCTION database ("ekdujekeliye").');
  console.error('You must explicitly pass --allow-production to run on production.\n');
  process.exit(1);
}

// Masked URI for safe logging
const maskedUri = targetUri.replace(/mongodb(\+srv)?:\/\/([^:]+):([^@]+)@/, 'mongodb$1://$2:***@');

console.log('='.repeat(70));
console.log(`Operational Script: Add Rajkot (08 Dec) Link to Bio Links`);
console.log(`Target Environment : ${isProductionDb ? 'PRODUCTION' : 'TEST/DEV'}`);
console.log(`Database Name      : ${dbName}`);
console.log(`Target URI         : ${maskedUri}`);
console.log(`Execution Mode     : ${isApply ? 'APPLY (MUTATING)' : 'DRY-RUN (READ-ONLY)'}`);
console.log('='.repeat(70));

const RAJKOT_LINK = {
  id: 'link_rajkot_08dec_event',
  title: 'Ek Duje Ke Liye - 08 December - Rajkot',
  subtitle: 'Hemu Gadhvi Hall, Tagore Marg, Rajkot • 08 December',
  url: 'https://thanganat.co.in/events/ek-duje-k-liye-manish-vaghasiya?utm_source=whatsapp&utm_medium=social_share',
  badge: 'Rajkot • 08 Dec',
  icon: 'Calendar',
  thumbnailUrl: 'https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev/linktree/rajkot_08dec.jpg',
  group: 'Rajkot Event',
  city: 'Rajkot',
  isActive: true,
  isHighlighted: true,
  clickCount: 0
};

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

  const existingLinks = doc.links || [];
  console.log(`\nCurrent total links in bio_links: ${existingLinks.length}`);

  // Check if already exists
  const existingIdx = existingLinks.findIndex(
    l => l.id === RAJKOT_LINK.id || (l.url && l.url.includes('thanganat.co.in'))
  );

  let updatedList = [];
  if (existingIdx !== -1) {
    console.log(`[INFO] Rajkot link already exists at index ${existingIdx}. Updating details in-place.`);
    updatedList = existingLinks.map((l, i) => {
      if (i === existingIdx) {
        return {
          ...l,
          ...RAJKOT_LINK,
          clickCount: l.clickCount || 0
        };
      }
      return l;
    });
  } else {
    console.log(`[INFO] Rajkot link is new. Adding to link list.`);
    updatedList = [...existingLinks, RAJKOT_LINK];
  }

  // Chronological ordering helper
  const eventOrderPriority = (link) => {
    const id = (link.id || '').toLowerCase();
    const url = (link.url || '').toLowerCase();
    const title = (link.title || '').toLowerCase();

    if (id.includes('28_29nov') || url.includes('3748') || title.includes('28/29 nov')) return 1;
    if (id.includes('04dec') || url.includes('3601') || title.includes('04 december - jamnagar')) return 2;
    if (id.includes('surat_06dec') || url.includes('surat-6-december-2026') || title.includes('06 december - surat')) return 3;
    if (id.includes('rajkot_08dec') || url.includes('thanganat') || title.includes('08 december - rajkot')) return 4;
    if (id.includes('surat_13dec') || url.includes('surat-13-december-2026') || title.includes('13 december - surat')) return 5;
    if (id.includes('19dec') || url.includes('3780') || title.includes('19 dec')) return 6;
    if (id.includes('mehsana') || url.includes('ekaaevent') || title.includes('mehsana')) return 7;
    if (id.includes('anand') || url.includes('ded1rtvxyma') || title.includes('anand')) return 8;
    if (id.includes('whatsapp') || url.includes('wa.me')) return 11;
    if (id.includes('website') || url.includes('ekdujekeliye.in')) return 12;
    return 9;
  };

  const sortedLinks = updatedList
    .sort((a, b) => eventOrderPriority(a) - eventOrderPriority(b))
    .map((link, idx) => ({
      ...link,
      order: idx
    }));

  console.log(`\nFinal Links Preview (${sortedLinks.length}):`);
  sortedLinks.forEach((l, i) => {
    console.log(`  [${i + 1}] Order: ${l.order} | ID: "${l.id}" | Title: "${l.title}" | Group: "${l.group}" | URL: ${l.url}`);
  });

  if (!isApply) {
    console.log('\n[DRY RUN COMPLETE] No changes were written. Pass --apply to execute.');
    await conn.close();
    return;
  }

  // Backup before mutation
  const backupDir = path.resolve('backend/scripts/migrate/backups');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupFile = path.join(backupDir, `bio_links_backup_${dbName}_${timestamp}.json`);
  fs.writeFileSync(backupFile, JSON.stringify(doc, null, 2), 'utf8');
  console.log(`\n[BACKUP] Saved snapshot to: ${backupFile}`);

  // Update MongoDB
  const result = await col.updateOne(
    { slug: 'default' },
    { $set: { links: sortedLinks } }
  );

  console.log(`[UPDATE] Matched: ${result.matchedCount}, Modified: ${result.modifiedCount}`);

  // Verify
  const verifiedDoc = await col.findOne({ slug: 'default' });
  console.log(`\n[VERIFICATION] Post-update links in ${dbName} (${verifiedDoc.links?.length || 0}):`);
  (verifiedDoc.links || []).forEach((l, i) => {
    console.log(`  [${i + 1}] Order: ${l.order} | ID: "${l.id}" | Title: "${l.title}" | Group: "${l.group}"`);
  });

  const verifiedRajkot = (verifiedDoc.links || []).find(l => l.id === 'link_rajkot_08dec_event');

  if (verifiedRajkot) {
    console.log('\n[SUCCESS] Rajkot (08 Dec) link added and verified successfully!');
  } else {
    console.error('\n[ERROR] Verification failed: Rajkot link missing!');
  }

  await conn.close();
}

run().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
