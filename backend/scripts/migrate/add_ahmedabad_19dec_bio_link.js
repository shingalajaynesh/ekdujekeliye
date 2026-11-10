/**
 * Operational Migration Script:
 * Add Ahmedabad 19 Dec Event ("Ek Duje Ke Liye by Manish Vaghasiya") to Dynamic Bio Links (slug: 'default')
 *
 * EVENT DETAILS:
 * - Event: Ek Duje Ke Liye by Manish Vaghasiya (Ahmedabad)
 * - URL: https://wowsly.com/events/ak-duje-ke-liye-by-manish-vaghasiya/3780
 * - Date: 19 December 2026
 * - Venue: Pandit Deendayal Upadhyay Auditorium, Bodakdev, Ahmedabad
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

const mongoUri = isProdTarget
  ? (process.env.PROD_MONGO_URI || process.env.MONGO_URI)
  : (process.env.MONGO_URI || process.env.PROD_MONGO_URI);

if (!mongoUri) {
  console.error('[ERROR] MongoDB URI not found in environment.');
  process.exit(1);
}

const targetDbs = isProdTarget ? ['ekdujekeliye', 'ekdujekeliye_test'] : ['ekdujekeliye_test'];

console.log('='.repeat(70));
console.log('Migration: Add Ahmedabad 19 Dec Event to Dynamic Bio Links');
console.log(`Execution Mode     : ${isApply ? 'APPLY (MUTATING)' : 'DRY-RUN (READ-ONLY)'}`);
console.log(`Target Databases   : ${targetDbs.join(', ')}`);
console.log('='.repeat(70));

const AHMEDABAD_19DEC_LINK = {
  id: 'link_ahmedabad_19dec_event',
  title: 'Ek Duje Ke Liye - Fornex - 19 Dec - Ahmedabad - Pandit Deendayal',
  subtitle: 'Pandit Deendayal Auditorium • 19 December',
  url: 'https://wowsly.com/events/ak-duje-ke-liye-by-manish-vaghasiya/3780',
  badge: 'Fornex • 19 Dec',
  icon: 'Calendar',
  thumbnailUrl: 'https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev/linktree/ahmedabad_19dec_pandit_dindayal.jpg',
  group: 'Ahmedabad Event',
  isActive: true,
  isHighlighted: true,
  order: 1,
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
  const backupDir = path.resolve(process.cwd().endsWith('backend') ? 'scripts/migrate/backups' : 'backend/scripts/migrate/backups');
  fs.mkdirSync(backupDir, { recursive: true });
  const backupPath = path.join(
    backupDir,
    `bio_links_backup_${dbName}_${new Date().toISOString().replace(/[:.]/g, '-')}.json`
  );
  fs.writeFileSync(backupPath, JSON.stringify(doc, null, 2), 'utf8');
  console.log(`[BACKUP] Saved snapshot to ${backupPath}`);

  let links = doc.links || [];
  console.log(`Current links count in [${dbName}]: ${links.length}`);

  // Check if link already exists by id or url containing 3780
  const existingIdx = links.findIndex(
    l => l.id === AHMEDABAD_19DEC_LINK.id || (l.url && l.url.includes('3780'))
  );

  let newLinks = [];
  if (existingIdx !== -1) {
    console.log(`Ahmedabad 19 Dec link already exists at index ${existingIdx}. Updating in-place.`);
    const existing = links[existingIdx];
    const updated = {
      ...existing,
      ...AHMEDABAD_19DEC_LINK,
      clickCount: existing.clickCount || 0
    };
    newLinks = links.map((l, i) => (i === existingIdx ? updated : l));
  } else {
    // Insert right after the 28-29 Nov Ahmedabad event if present, or at index 1 / beginning
    const novIdx = links.findIndex(l => l.id === 'link_ahmedabad_28_29nov_event' || (l.url && l.url.includes('3748')));
    if (novIdx !== -1) {
      console.log(`Found Ahmedabad 28-29 Nov event at index ${novIdx}. Inserting 19 Dec event right after.`);
      newLinks = [
        ...links.slice(0, novIdx + 1),
        AHMEDABAD_19DEC_LINK,
        ...links.slice(novIdx + 1)
      ];
    } else {
      console.log('Adding new Ahmedabad 19 Dec event link at top.');
      newLinks = [AHMEDABAD_19DEC_LINK, ...links];
    }
  }

  // Also ensure 28-29 Nov Ahmedabad event title is updated with date
  newLinks = newLinks.map(l => {
    if (l.id === 'link_ahmedabad_28_29nov_event' || (l.url && l.url.includes('3748'))) {
      return {
        ...l,
        title: 'Ek Duje Ke Liye - Apno Ke Liye - 28/29 Nov - Ahmedabad'
      };
    }
    return l;
  });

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
