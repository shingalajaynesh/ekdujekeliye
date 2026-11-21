/**
 * PURPOSE:
 * Add upcoming seminar links for Mehsana (25 Dec 2026) and Anand (27 Dec 2026)
 * to the bio links (/links) page in the bio_links collection:
 * 1. 25 Dec 2026: Pandit Deendayal Upadhyaya Town Hall, Mehsana (https://ekaaevent.com/events/ek-duje-ke-liye-ekaa-event)
 * 2. 27 Dec 2026: Anand (2:00 PM - 6:00 PM) (https://www.instagram.com/p/Ded1RtVxYmA/)
 *
 * COLLECTIONS / PROVIDERS:
 * - MongoDB: bio_links (slug: 'default')
 *
 * SAFETY & GUARDS:
 * - Default: Dry-run mode on test database.
 * - Execute on test: --apply
 * - Execute on production: --apply --allow-production
 * - Prints resolved database and masked connection target.
 * - Saves a timestamped JSON backup before performing any mutation.
 * - Idempotent: checks for existing links by ID and URL to prevent duplicate entries.
 *
 * ROLLBACK:
 * - Rollback JSON backup is saved in backend/scripts/migrate/backups/bio_links_backup_<db>_<timestamp>.json.
 * - To restore: db.bio_links.replaceOne({ slug: 'default' }, <backup_json>)
 */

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
console.log(`Operational Script: Add Mehsana & Anand Links to Bio Links`);
console.log(`Target Environment : ${isProductionDb ? 'PRODUCTION' : 'TEST/DEV'}`);
console.log(`Database Name      : ${dbName}`);
console.log(`Target URI         : ${maskedUri}`);
console.log(`Execution Mode     : ${isApply ? 'APPLY (MUTATING)' : 'DRY-RUN (READ-ONLY)'}`);
console.log('='.repeat(70));

const NEW_LINKS = [
  {
    id: 'link_mehsana_25dec_event',
    title: 'Ek Duje Ke Liye - 25 December - Mehsana',
    subtitle: 'Pandit Deendayal Upadhyaya Town Hall, Mehsana • 25 December (8:30 PM - 11:45 PM)',
    url: 'https://ekaaevent.com/events/ek-duje-ke-liye-ekaa-event',
    badge: 'Mehsana • 25 Dec',
    icon: 'Calendar',
    thumbnailUrl: '/logo.png',
    group: 'Mehsana Event',
    city: 'Mehsana',
    isActive: true,
    isHighlighted: true,
    clickCount: 0
  },
  {
    id: 'link_anand_27dec_event',
    title: 'Ek Duje Ke Liye - 27 December - Anand',
    subtitle: 'Anand • 27 December (2:00 PM - 6:00 PM)',
    url: 'https://www.instagram.com/p/Ded1RtVxYmA/',
    badge: 'Anand • 27 Dec',
    icon: 'Calendar',
    thumbnailUrl: '/logo.png',
    group: 'Anand Event',
    city: 'Anand',
    isActive: true,
    isHighlighted: true,
    clickCount: 0
  }
];

async function run() {
  const conn = await mongoose.createConnection(targetUri).asPromise();
  const col = conn.collection('bio_links');

  const doc = await col.findOne({ slug: 'default' });
  if (!doc) {
    console.error(`[ERROR] No bio_links document with slug "default" found in ${dbName}.`);
    await conn.close();
    process.exit(1);
  }

  const existingLinks = doc.links || [];
  console.log(`\nCurrent total links in bio_links: ${existingLinks.length}`);

  // Map existing to avoid duplicates
  const existingMap = new Map();
  for (const link of existingLinks) {
    if (link.id) existingMap.set(link.id, link);
    if (link.url) existingMap.set(link.url.toLowerCase(), link);
  }

  const linksToAdd = [];
  for (const nLink of NEW_LINKS) {
    const byId = existingMap.get(nLink.id);
    const byUrl = existingMap.get(nLink.url.toLowerCase());
    if (!byId && !byUrl) {
      linksToAdd.push(nLink);
    } else {
      console.log(`[INFO] Link already exists: "${nLink.title}" (ID: ${nLink.id})`);
    }
  }

  console.log(`\nNew links to ADD (${linksToAdd.length}):`);
  linksToAdd.forEach((l, i) => {
    console.log(`  [${i + 1}] ID: "${l.id}" | Title: "${l.title}" | Group: "${l.group}" | URL: ${l.url}`);
  });

  if (linksToAdd.length === 0) {
    console.log('\n[INFO] Both Mehsana and Anand links are already present. Idempotent check passed.');
    await conn.close();
    return;
  }

  // Chronological ordering helper
  const eventOrderPriority = (link) => {
    const id = (link.id || '').toLowerCase();
    const url = (link.url || '').toLowerCase();
    const title = (link.title || '').toLowerCase();

    if (id.includes('28_29nov') || url.includes('3748') || title.includes('28/29 nov')) return 1;
    if (id.includes('04dec') || url.includes('3601') || title.includes('04 december - jamnagar')) return 2;
    if (id.includes('surat_06dec') || url.includes('surat-6-december-2026') || title.includes('06 december - surat')) return 3;
    if (id.includes('surat_13dec') || url.includes('surat-13-december-2026') || title.includes('13 december - surat')) return 4;
    if (id.includes('19dec') || url.includes('3780') || title.includes('19 dec')) return 5;
    if (id.includes('mehsana') || url.includes('ekaaevent') || title.includes('mehsana')) return 6;
    if (id.includes('anand') || url.includes('ded1rtvxyma') || title.includes('anand')) return 7;
    if (id.includes('whatsapp') || url.includes('wa.me')) return 10;
    if (id.includes('website') || url.includes('ekdujekeliye.in')) return 11;
    return 8;
  };

  const combinedLinks = [...existingLinks, ...linksToAdd];

  const sortedLinks = combinedLinks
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

  const verifiedMehsana = (verifiedDoc.links || []).find(l => l.id === 'link_mehsana_25dec_event');
  const verifiedAnand = (verifiedDoc.links || []).find(l => l.id === 'link_anand_27dec_event');

  if (verifiedMehsana && verifiedAnand) {
    console.log('\n[SUCCESS] Both Mehsana and Anand links added and verified successfully!');
  } else {
    console.error('\n[ERROR] Verification failed: Mehsana or Anand links missing!');
  }

  await conn.close();
}

run().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
