/**
 * PURPOSE:
 * Remove past events (Surat Grand Finale 25 Oct, Vadodara 23 Oct, and Rajkot 27 Oct)
 * from the bio links page (/links) in the bio_links collection.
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
console.log(`Operational Script: Remove Past Events from Bio Links`);
console.log(`Target Environment : ${isProductionDb ? 'PRODUCTION' : 'TEST/DEV'}`);
console.log(`Database Name      : ${dbName}`);
console.log(`Target URI         : ${maskedUri}`);
console.log(`Execution Mode     : ${isApply ? 'APPLY (MUTATING)' : 'DRY-RUN (READ-ONLY)'}`);
console.log('='.repeat(70));

function isPastEventLink(link) {
  const id = (link.id || '').toLowerCase();
  const url = (link.url || '').toLowerCase();
  const title = (link.title || '').toLowerCase();
  const group = (link.group || '').toLowerCase();
  const badge = (link.badge || '').toLowerCase();

  // 1. Grand Finale (Surat - 25 Oct)
  const isGrandFinale =
    id === 'link_grand_finale_2026' ||
    id === 'link_surat_world_record' ||
    group.includes('grand finale') ||
    badge.includes('grand finale') ||
    url.includes('25-october') ||
    title.includes('grand finale') ||
    title.includes('world record');

  // 2. Vadodara Event (23 Oct - Ekaa Event)
  const isVadodara =
    id === 'link_seminar_vadodara' ||
    id === 'link_vadodara_event' ||
    group.includes('vadodara') ||
    badge.includes('vadodara') ||
    url.includes('ekaaevent') ||
    title.includes('vadodara') ||
    title.includes('ekaa event');

  // 3. Rajkot Event (27 Oct - Sapphire / Shree Akshar)
  const isRajkot =
    id === 'link_rajkot_27oct_event' ||
    id === 'link_rajkot_sapphire_event' ||
    id === 'link_rajkot_event' ||
    id === 'link_seminar_rajkot' ||
    group.includes('rajkot') ||
    badge.includes('rajkot') ||
    url.includes('3568') ||
    url.includes('3546') ||
    url.includes('3399') ||
    title.includes('rajkot') ||
    title.includes('sapphire events') ||
    title.includes('shree akshar');

  return isGrandFinale || isVadodara || isRajkot;
}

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

  const toRemove = [];
  const toKeep = [];

  for (const link of existingLinks) {
    if (isPastEventLink(link)) {
      toRemove.push(link);
    } else {
      toKeep.push(link);
    }
  }

  console.log(`\nLinks flagged for REMOVAL (${toRemove.length}):`);
  toRemove.forEach((l, i) => {
    console.log(`  [${i + 1}] ID: "${l.id}" | Title: "${l.title}" | Group: "${l.group}" | URL: ${l.url}`);
  });

  console.log(`\nLinks to KEEP (${toKeep.length}):`);
  toKeep.forEach((l, i) => {
    console.log(`  [${i + 1}] ID: "${l.id}" | Title: "${l.title}" | Group: "${l.group}" | URL: ${l.url}`);
  });

  if (toRemove.length === 0) {
    console.log('\n[INFO] No matching past events found. Already in desired state (idempotent).');
    await conn.close();
    return;
  }

  // Re-index order sequentially for kept links
  const updatedLinks = toKeep.map((link, idx) => ({
    ...link,
    order: idx
  }));

  if (!isApply) {
    console.log('\n[DRY RUN COMPLETE] No changes were written. Pass --apply to execute.');
    await conn.close();
    return;
  }

  // Create backup directory and file
  const backupDir = path.resolve('backend/scripts/migrate/backups');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupFile = path.join(backupDir, `bio_links_backup_${dbName}_${timestamp}.json`);
  fs.writeFileSync(backupFile, JSON.stringify(doc, null, 2), 'utf8');
  console.log(`\n[BACKUP] Full document backup saved to: ${backupFile}`);

  // Apply update
  const result = await col.updateOne(
    { slug: 'default' },
    {
      $set: {
        links: updatedLinks,
        updatedAt: new Date()
      }
    }
  );

  console.log(`\n[UPDATE] Modified count: ${result.modifiedCount}`);

  // Verification read
  const verifiedDoc = await col.findOne({ slug: 'default' });
  const verifiedLinks = (verifiedDoc.links || []).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  console.log(`\n[VERIFICATION] Current active links in ${dbName} (${verifiedLinks.length}):`);
  verifiedLinks.forEach((l, i) => {
    console.log(`  [${i}] Order: ${l.order} | ID: "${l.id}" | Title: "${l.title}" | Group: "${l.group}"`);
  });

  const stillHasPastEvents = verifiedLinks.some(isPastEventLink);
  if (stillHasPastEvents) {
    console.error('\n[FAIL] Some past events still remain in document!');
    process.exit(1);
  }

  console.log('\n[SUCCESS] Successfully removed past events from bio links.');
  await conn.close();
}

run().catch(err => {
  console.error('\n[FATAL ERROR]', err);
  process.exit(1);
});

