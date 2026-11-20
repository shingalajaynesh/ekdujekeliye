/**
 * PURPOSE:
 * Add both Surat upcoming seminar links to the bio links (/links) page
 * in the bio_links collection:
 * 1. 06 Dec 2026: Sardar Patel Smruti Bhavan, Varachha, Surat (/event/surat-6-december-2026)
 * 2. 13 Dec 2026: Sanjeev Kumar Auditorium, Adajan, Surat (/event/surat-13-december-2026)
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
console.log(`Operational Script: Add Both Surat Program Links to Bio Links`);
console.log(`Target Environment : ${isProductionDb ? 'PRODUCTION' : 'TEST/DEV'}`);
console.log(`Database Name      : ${dbName}`);
console.log(`Target URI         : ${maskedUri}`);
console.log(`Execution Mode     : ${isApply ? 'APPLY (MUTATING)' : 'DRY-RUN (READ-ONLY)'}`);
console.log('='.repeat(70));

const SURAT_LINKS = [
  {
    id: 'link_surat_06dec_event',
    title: 'Ek Duje Ke Liye - 06 December - Surat',
    subtitle: 'Sardar Patel Smruti Bhavan, Varachha • 06 December',
    url: 'https://www.ekdujekeliye.in/event/surat-6-december-2026',
    badge: 'Surat • 06 Dec',
    icon: 'Calendar',
    thumbnailUrl: '/images/linktree/surat.jpg',
    group: 'Surat Event',
    city: 'Surat',
    isActive: true,
    isHighlighted: true,
    clickCount: 0
  },
  {
    id: 'link_surat_13dec_event',
    title: 'Ek Duje Ke Liye - 13 December - Surat',
    subtitle: 'Sanjeev Kumar Auditorium, Adajan • 13 December',
    url: 'https://www.ekdujekeliye.in/event/surat-13-december-2026',
    badge: 'Surat • 13 Dec',
    icon: 'Calendar',
    thumbnailUrl: '/images/linktree/surat.jpg',
    group: 'Surat Event',
    city: 'Surat',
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

  // Build existing map to avoid duplicates
  const existingMap = new Map();
  for (const link of existingLinks) {
    if (link.id) existingMap.set(link.id, link);
    if (link.url) existingMap.set(link.url.toLowerCase(), link);
  }

  const linksToAdd = [];
  for (const sLink of SURAT_LINKS) {
    const byId = existingMap.get(sLink.id);
    const byUrl = existingMap.get(sLink.url.toLowerCase());
    if (!byId && !byUrl) {
      linksToAdd.push(sLink);
    } else {
      console.log(`[INFO] Surat link already exists: "${sLink.title}" (ID: ${sLink.id})`);
    }
  }

  console.log(`\nNew links to ADD (${linksToAdd.length}):`);
  linksToAdd.forEach((l, i) => {
    console.log(`  [${i + 1}] ID: "${l.id}" | Title: "${l.title}" | Group: "${l.group}" | URL: ${l.url}`);
  });

  if (linksToAdd.length === 0) {
    console.log('\n[INFO] Both Surat links are already present. Idempotent check passed.');
    await conn.close();
    return;
  }

  // Construct updated links array with chronologically ordered event links
  // Desired event ordering:
  // 1. Ahmedabad 28/29 Nov
  // 2. Jamnagar 04 Dec
  // 3. Surat 06 Dec
  // 4. Surat 13 Dec
  // 5. Ahmedabad 19 Dec
  // Followed by non-event links (WhatsApp, Website, etc.)

  const eventOrderPriority = (link) => {
    const id = (link.id || '').toLowerCase();
    const url = (link.url || '').toLowerCase();
    const title = (link.title || '').toLowerCase();

    if (id.includes('28_29nov') || url.includes('3748') || title.includes('28/29 nov')) return 1;
    if (id.includes('04dec') || url.includes('3601') || title.includes('04 december - jamnagar')) return 2;
    if (id.includes('surat_06dec') || url.includes('surat-6-december-2026') || title.includes('06 december - surat')) return 3;
    if (id.includes('surat_13dec') || url.includes('surat-13-december-2026') || title.includes('13 december - surat')) return 4;
    if (id.includes('19dec') || url.includes('3780') || title.includes('19 dec')) return 5;
    if (id.includes('whatsapp') || url.includes('wa.me')) return 10;
    if (id.includes('website') || url.includes('ekdujekeliye.in')) return 11;
    return 6;
  };

  const combinedLinks = [...existingLinks, ...linksToAdd];

  // Sort and re-index sequentially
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

  // Create backup snapshot before mutation
  const backupDir = path.resolve('backend/scripts/migrate/backups');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupFile = path.join(backupDir, `bio_links_backup_${dbName}_${timestamp}.json`);
  fs.writeFileSync(backupFile, JSON.stringify(doc, null, 2), 'utf8');
  console.log(`\n[BACKUP] Saved snapshot to: ${backupFile}`);

  // Apply update
  const result = await col.updateOne(
    { slug: 'default' },
    { $set: { links: sortedLinks } }
  );

  console.log(`[UPDATE] Matched: ${result.matchedCount}, Modified: ${result.modifiedCount}`);

  // Verification query
  const verifiedDoc = await col.findOne({ slug: 'default' });
  console.log(`\n[VERIFICATION] Post-update links in ${dbName} (${verifiedDoc.links?.length || 0}):`);
  (verifiedDoc.links || []).forEach((l, i) => {
    console.log(`  [${i + 1}] Order: ${l.order} | ID: "${l.id}" | Title: "${l.title}" | Group: "${l.group}"`);
  });

  const verified06 = (verifiedDoc.links || []).find(l => l.id === 'link_surat_06dec_event');
  const verified13 = (verifiedDoc.links || []).find(l => l.id === 'link_surat_13dec_event');

  if (verified06 && verified13) {
    console.log('\n[SUCCESS] Both Surat program links added and verified successfully!');
  } else {
    console.error('\n[ERROR] Verification failed: Surat links missing!');
  }

  await conn.close();
}

run().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
