/**
 * PURPOSE:
 * Remove special invites / personalized couple event cards (link_event_cards) and
 * 60-second relationship quiz (link_relationship_quiz) from the bio links page (/links)
 * in the bio_links collection.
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
console.log(`Operational Script: Remove Special Invites & Quiz from Bio Links`);
console.log(`Target Environment : ${isProductionDb ? 'PRODUCTION' : 'TEST/DEV'}`);
console.log(`Database Name      : ${dbName}`);
console.log(`Target URI         : ${maskedUri}`);
console.log(`Execution Mode     : ${isApply ? 'APPLY (MUTATING)' : 'DRY-RUN (READ-ONLY)'}`);
console.log('='.repeat(70));

function isSpecialInviteOrQuizLink(link) {
  const id = (link.id || '').toLowerCase();
  const url = (link.url || '').toLowerCase();
  const title = (link.title || '').toLowerCase();
  const group = (link.group || '').toLowerCase();

  // 1. Special Invites / Event Cards
  const isSpecialInvite =
    id === 'link_event_cards' ||
    id.includes('event_card') ||
    url.includes('/event-card') ||
    group.includes('special initiatives') ||
    title.includes('event cards');

  // 2. 60-Second Quiz
  const isQuiz =
    id === 'link_relationship_quiz' ||
    id.includes('quiz') ||
    url.includes('#quiz') ||
    group.includes('couple assessment') ||
    title.includes('quiz');

  return isSpecialInvite || isQuiz;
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
    if (isSpecialInviteOrQuizLink(link)) {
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
    console.log('\n[INFO] No matching links found. Already in desired state (idempotent).');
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
  console.log(`\n[BACKUP] Saved snapshot to: ${backupFile}`);

  // Perform update
  const result = await col.updateOne(
    { slug: 'default' },
    { $set: { links: updatedLinks } }
  );

  console.log(`[UPDATE] Matched: ${result.matchedCount}, Modified: ${result.modifiedCount}`);

  // Verification query
  const verifiedDoc = await col.findOne({ slug: 'default' });
  console.log(`\n[VERIFICATION] Post-update links in ${dbName} (${verifiedDoc.links?.length || 0}):`);
  (verifiedDoc.links || []).forEach((l, i) => {
    console.log(`  [${i + 1}] ID: "${l.id}" | Title: "${l.title}" | Group: "${l.group}" | Order: ${l.order}`);
  });

  const remainingFlagged = (verifiedDoc.links || []).filter(isSpecialInviteOrQuizLink);
  if (remainingFlagged.length === 0) {
    console.log('\n[SUCCESS] All special invites and quiz links verified removed successfully.');
  } else {
    console.error(`\n[ERROR] Verification failed: ${remainingFlagged.length} links still present!`);
  }

  await conn.close();
}

run().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
