/**
 * Operational Migration Script:
 * Add Ahmedabad 28 & 29 Nov Event ("Apno Ke Liye" / "Ek Duje Ke Liye") to Dynamic Bio Links (slug: 'default')
 *
 * EVENT DETAILS:
 * - Event: Apno Ke Liye / Ek Duje Ke Liye (Ahmedabad)
 * - URL: https://wowsly.com/events/apno-ke-liye/3748
 * - Dates: 28 & 29 November 2026 (Afternoon & Night Seminars)
 * - Venue: Shri Sardar Vallabhbhai Patel Auditorium Hall, Nikol, Ahmedabad
 * - Poster CDN: https://res.cloudinary.com/rh3wmfta/image/upload/v1793655984/linktree/ahmedabad_apno_ke_liye_28_29.jpg
 * - Local Fallback: /images/linktree/ahmedabad_apno_ke_liye_28_29.jpg
 *
 * COLLECTIONS MUTATED:
 * - MongoDB: bio_links (slug: 'default') in ekdujekeliye (Prod) & ekdujekeliye_test (Test)
 *
 * SAFETY GUARDS:
 * - Automatic timestamped JSON backup saved to backend/scripts/migrate/backups/
 * - Dry-run by default. Requires --apply to execute.
 * - Requires --prod --allow-production to mutate production database.
 * - Fully idempotent: re-running updates in-place without duplicating.
 */

import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

const isApply = process.argv.includes('--apply');
const isAllowProduction = process.argv.includes('--allow-production');
const isProdTarget = process.argv.includes('--prod') || isAllowProduction;

const mongoUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
if (!mongoUri) {
  console.error('[ERROR] MongoDB URI not found in environment.');
  process.exit(1);
}

const targetDbs = isProdTarget ? ['ekdujekeliye', 'ekdujekeliye_test'] : ['ekdujekeliye_test'];

console.log('='.repeat(70));
console.log('Migration: Add Ahmedabad 28 & 29 Nov Event to Dynamic Bio Links');
console.log(`Execution Mode     : ${isApply ? 'APPLY (MUTATING)' : 'DRY-RUN (READ-ONLY)'}`);
console.log(`Target Databases   : ${targetDbs.join(', ')}`);
console.log('='.repeat(70));

const AHMEDABAD_LINK = {
  id: 'link_ahmedabad_28_29nov_event',
  title: 'Ek Duje Ke Liye - Apno Ke Liye - Ahmedabad',
  subtitle: 'Sardar Patel Auditorium, Nikol • 28 & 29 Nov (Afternoon & Night Seminars)',
  url: 'https://wowsly.com/events/apno-ke-liye/3748',
  badge: 'Ahmedabad • 28-29 Nov',
  icon: 'Calendar',
  thumbnailUrl: 'https://res.cloudinary.com/rh3wmfta/image/upload/v1793655984/linktree/ahmedabad_apno_ke_liye_28_29.jpg',
  group: 'Ahmedabad Event',
  isActive: true,
  isHighlighted: true,
  order: 0,
  clickCount: 0
};

async function processDb(dbName) {
  console.log(`\nSwitching to database [${dbName}]...`);
  const db = mongoose.connection.useDb(dbName).db;
  const col = db.collection('bio_links');

  const doc = await col.findOne({ slug: 'default' });
  if (!doc) {
    console.error(`[ERROR] No bio_links document found with slug "default" in [${dbName}].`);
    return;
  }

  // Backup current document
  const backupDir = path.resolve('backend/scripts/migrate/backups');
  fs.mkdirSync(backupDir, { recursive: true });
  const backupPath = path.join(
    backupDir,
    `bio_links_backup_${dbName}_${new Date().toISOString().replace(/[:.]/g, '-')}.json`
  );
  fs.writeFileSync(backupPath, JSON.stringify(doc, null, 2), 'utf8');
  console.log(`[BACKUP] Saved snapshot to ${backupPath}`);

  let links = doc.links || [];
  console.log(`Current links count in [${dbName}]: ${links.length}`);

  // Check if link already exists by id or url containing 3748
  const existingIdx = links.findIndex(
    l => l.id === AHMEDABAD_LINK.id || (l.url && l.url.includes('3748'))
  );

  let newLinks = [];
  if (existingIdx !== -1) {
    console.log(`Ahmedabad link already exists at index ${existingIdx}. Updating in-place.`);
    const existing = links[existingIdx];
    const updated = {
      ...existing,
      ...AHMEDABAD_LINK,
      clickCount: existing.clickCount || 0
    };
    newLinks = [
      updated,
      ...links.filter((_, i) => i !== existingIdx)
    ];
  } else {
    console.log('Adding new Ahmedabad event link at top (order: 0).');
    newLinks = [AHMEDABAD_LINK, ...links];
  }

  // Ensure sequential ordering
  newLinks = newLinks.map((l, idx) => ({
    ...l,
    order: idx
  }));

  console.log(`\nPlanned links for [${dbName}] (${newLinks.length}):`);
  newLinks.forEach((l, i) => {
    console.log(`  [${i}] Order: ${l.order} | "${l.title}" | Badge: "${l.badge}" | Group: "${l.group}"`);
    console.log(`      URL: ${l.url}`);
    console.log(`      Thumb: ${l.thumbnailUrl}`);
  });

  if (!isApply) {
    console.log(`[DRY RUN] [${dbName}] No changes written. Pass --apply to execute.`);
    return;
  }

  if (dbName === 'ekdujekeliye' && !isAllowProduction) {
    console.error('[SAFETY HALT] Target is production. Pass --allow-production to mutate production.');
    return;
  }

  const result = await col.updateOne(
    { slug: 'default' },
    { $set: { links: newLinks, updatedAt: new Date() } }
  );

  console.log(`[APPLIED] [${dbName}] Matched: ${result.matchedCount}, Modified: ${result.modifiedCount}`);

  // Verify
  const verified = await col.findOne({ slug: 'default' });
  console.log(`[VERIFIED] [${dbName}] Active links:`);
  verified.links.filter(l => l.isActive).forEach((l, i) => {
    console.log(`  -> [${i}] ${l.title} (${l.badge}) -> ${l.url}`);
  });
}

async function main() {
  await mongoose.connect(mongoUri);
  try {
    for (const dbName of targetDbs) {
      await processDb(dbName);
    }
  } finally {
    await mongoose.disconnect();
  }
}

main().then(() => {
  console.log('\nMigration complete.');
  process.exit(0);
}).catch(err => {
  console.error('\nFatal error:', err);
  process.exit(1);
});
