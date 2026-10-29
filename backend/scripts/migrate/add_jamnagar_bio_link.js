/**
 * PURPOSE:
 * Add the upcoming Jamnagar seminar link (04 December 2026 at M.P. Shah Municipal Town Hall)
 * to the dynamic bio links collection (slug: 'default').
 *
 * EVENT DETAILS:
 * - URL: https://wowsly.com/events/ek-duje-ke-liye---04-december---jamnagar/3601
 * - Date: 04 December 2026
 * - Venue: M.P. Shah Municipal Town Hall, Jamnagar
 *
 * COLLECTIONS / PROVIDERS:
 * - MongoDB: bio_links (slug: 'default')
 *
 * SAFETY & GUARDS:
 * - Default: Dry-run mode on test database.
 * - Execute on test: --apply
 * - Execute on production: --prod --allow-production --apply
 * - Saves a timestamped JSON backup before mutating.
 * - Fully idempotent: re-running will update or maintain existing record without duplicating.
 *
 * ROLLBACK:
 * - Restore JSON backup from backend/scripts/migrate/backups/bio_links_backup_<db>_<timestamp>.json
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
console.log(`Operational Script: Add Jamnagar 04 Dec Event to Dynamic Bio Links`);
console.log(`Target Environment : ${isProductionDb ? 'PRODUCTION' : 'TEST/DEV'}`);
console.log(`Database Name      : ${dbName}`);
console.log(`Target URI         : ${maskedUri}`);
console.log(`Execution Mode     : ${isApply ? 'APPLY (MUTATING)' : 'DRY-RUN (READ-ONLY)'}`);
console.log('='.repeat(70));

const JAMNAGAR_LINK = {
  id: 'link_jamnagar_04dec_event',
  title: 'Ek Duje Ke Liye - 04 December - Jamnagar',
  subtitle: 'M.P. Shah Municipal Town Hall, Jamnagar • 04 December',
  url: 'https://wowsly.com/events/ek-duje-ke-liye---04-december---jamnagar/3601',
  badge: 'Jamnagar • 04 Dec',
  icon: 'Calendar',
  thumbnailUrl: 'https://res.cloudinary.com/rh3wmfta/image/upload/v1793271844/linktree/jamnagar_04dec_poster.jpg',
  group: 'Jamnagar Event',
  isActive: true,
  isHighlighted: true,
  order: 0,
  clickCount: 0
};

async function run() {
  const conn = await mongoose.createConnection(targetUri).asPromise();
  const col = conn.collection('bio_links');

  const doc = await col.findOne({ slug: 'default' });
  if (!doc) {
    console.error(`[ERROR] No bio_links document with slug "default" found in ${dbName}.`);
    await conn.close();
    process.exit(1);
  }

  let links = doc.links || [];
  console.log(`\nCurrent total links in bio_links: ${links.length}`);
  links.forEach((l, i) => {
    console.log(`  [${i}] (order: ${l.order}) "${l.title}" [${l.url}]`);
  });

  // Check if Jamnagar link already exists (by id or url matching 3601)
  const existingIdx = links.findIndex(
    l => l.id === JAMNAGAR_LINK.id || (l.url && l.url.includes('3601'))
  );

  let newLinks = [];
  if (existingIdx !== -1) {
    console.log(`\nJamnagar link already exists at index ${existingIdx}. Updating it in-place.`);
    const existing = links[existingIdx];
    const updated = {
      ...existing,
      ...JAMNAGAR_LINK,
      clickCount: existing.clickCount || 0
    };
    newLinks = [
      updated,
      ...links.filter((_, idx) => idx !== existingIdx)
    ];
  } else {
    console.log(`\nAdding new Jamnagar event link at the top (order: 0).`);
    newLinks = [JAMNAGAR_LINK, ...links];
  }

  // Re-index all orders sequentially starting at 0
  newLinks = newLinks.map((link, idx) => ({
    ...link,
    order: idx
  }));

  console.log(`\nPlanned links in ${dbName} (${newLinks.length}):`);
  newLinks.forEach((l, i) => {
    console.log(`  [${i}] Order: ${l.order} | "${l.title}" | Group: "${l.group}" | URL: ${l.url}`);
  });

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
        links: newLinks,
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

  const hasJamnagar = verifiedLinks.some(l => l.url && l.url.includes('3601'));
  if (!hasJamnagar) {
    console.error('\n[FAIL] Jamnagar event link not found in verified document!');
    process.exit(1);
  }

  console.log('\n[SUCCESS] Successfully added Jamnagar event link to dynamic bio links.');
  await conn.close();
}

run().catch(err => {
  console.error('\n[FATAL ERROR]', err);
  process.exit(1);
});

