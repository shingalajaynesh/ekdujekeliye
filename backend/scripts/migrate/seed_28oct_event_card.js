/**
 * PURPOSE:
 * Upsert event card configs for the 28 & 29 November 2026 Ahmedabad event
 * (Nikol Auditorium, Manish Vaghasiya) into the eventcards collection.
 * Specifically seeds:
 *  - slug: "28oct" (as requested by user)
 *  - slug: "28nov" (alias / exact date)
 *  - slug: "28no"  (updates existing legacy prod card to use new frame and geometry)
 *
 * COLLECTIONS / PROVIDERS:
 * - MongoDB: eventcards
 * - Assets: /images/frames/couple_invite_28oct.png (and Cloudflare R2 backup)
 *
 * SAFETY & GUARDS:
 * - Default: Dry-run mode on test database (ekdujekeliye_test).
 * - Execute on test: --apply
 * - Execute on production: --apply --allow-production
 * - Prints resolved database and masked connection target.
 * - Saves a timestamped JSON backup of all existing cards before mutation.
 * - Idempotent: uses findOneAndUpdate with upsert: true keyed on slug.
 *
 * ROLLBACK:
 * - Rollback JSON backup is saved in backend/scripts/migrate/backups/eventcards_backup_<db>_<timestamp>.json.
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
import { EventCardSchema } from '../../src/models/EventCard.js';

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
console.log(`Operational Script: Seed / Update 28oct Event Card Config`);
console.log(`Target Environment : ${isProductionDb ? 'PRODUCTION' : 'TEST/DEV'}`);
console.log(`Database Name      : ${dbName}`);
console.log(`Target URI         : ${maskedUri}`);
console.log(`Execution Mode     : ${isApply ? 'APPLY (MUTATING)' : 'DRY-RUN (READ-ONLY)'}`);
console.log('='.repeat(70));

const CARD_DATA_28OCT = {
  slug: '28oct',
  title: 'Ek Duje Ke Liye - Apno Ke Liye',
  subtitle: 'શ્રી સરદાર વલ્લભભાઈ પટેલ ઓડિટોરિયમ હોલ, નિકોલ, અમદાવાદ • 28 & 29 November',
  eventDate: '28 & 29 November 2026',
  city: 'Ahmedabad',
  venue: 'Shree Sardar Vallabhbhai Patel Auditorium Hall, Nikol, Ahmedabad',
  coachName: 'Manish Vaghasiya',
  frameImageUrl: '/images/frames/couple_invite_28oct.png',
  frameWidth: 2520,
  frameHeight: 4480,
  archGeometry: {
    shape: 'rectangle',
    centerX: 1259.5,
    centerY: 2070.0,
    radius: 0,
    radiusX: 0,
    radiusY: 0,
    leftX: 568,
    rightX: 1951,
    bottomY: 2945,
    contentCenterY: 2070.0,
    width: 1384,
    height: 1751
  },
  namingConfig: {
    enabled: false,
    label: 'તમારું / કપલનું નામ (Couple Name)',
    placeholder: 'દા.ત. શૈલેષ & રેશ્મા (Shailesh & Reshma)',
    x: 1260,
    y: 3000,
    fontSize: 34,
    color: '#FFFFFF',
    align: 'center'
  },
  shareMessage: 'અમે એક દૂજે કે લિએ - આપનો કે લિએ સેમિનાર (28 & 29 નવેમ્બર 2026, શ્રી સરદાર વલ્લભભાઈ પટેલ ઓડિટોરિયમ હોલ, નિકોલ, અમદાવાદ) માં જોડાઈ રહ્યા છીએ! તમે પણ તમારું પર્સનલાઇઝ્ડ કાર્ડ ફ્રીમાં બનાવો:\nhttps://www.ekdujekeliye.in/event-card/28oct',
  badgeText: 'Ahmedabad • 28-29 Nov',
  isActive: true,
  isDefault: true,
  order: 3
};

const CARD_DATA_28NOV = {
  ...CARD_DATA_28OCT,
  slug: '28nov',
  shareMessage: 'અમે એક દૂજે કે લિએ - આપનો કે લિએ સેમિનાર (28 & 29 નવેમ્બર 2026, શ્રી સરદાર વલ્લભભાઈ પટેલ ઓડિટોરિયમ હોલ, નિકોલ, અમદાવાદ) માં જોડાઈ રહ્યા છીએ! તમે પણ તમારું પર્સનલાઇઝ્ડ કાર્ડ ફ્રીમાં બનાવો:\nhttps://www.ekdujekeliye.in/event-card/28nov',
  isDefault: false,
  order: 4
};

const CARD_DATA_28NO = {
  ...CARD_DATA_28OCT,
  slug: '28no',
  shareMessage: 'અમે એક દૂજે કે લિએ - આપનો કે લિએ સેમિનાર (28 & 29 નવેમ્બર 2026, શ્રી સરદાર વલ્લભભાઈ પટેલ ઓડિટોરિયમ હોલ, નિકોલ, અમદાવાદ) માં જોડાઈ રહ્યા છીએ! તમે પણ તમારું પર્સનલાઇઝ્ડ કાર્ડ ફ્રીમાં બનાવો:\nhttps://www.ekdujekeliye.in/event-card/28no',
  isDefault: false,
  order: 5
};

async function run() {
  const conn = await mongoose.createConnection(targetUri, {
    family: 4,
    serverSelectionTimeoutMS: 20000,
    socketTimeoutMS: 45000
  }).asPromise();
  const EventCardModel = conn.model('EventCard', EventCardSchema);

  // Read existing cards
  const existingCards = await EventCardModel.find({}).lean();
  console.log(`[INFO] Current cards in ${dbName}: ${existingCards.length}`);
  existingCards.forEach((c) => {
    console.log(` - slug: "${c.slug}" | title: "${c.title}" | isDefault: ${c.isDefault} | active: ${c.isActive}`);
  });

  if (!isApply) {
    console.log('\n[DRY-RUN] Planned upserts:');
    console.log(' 1. Upsert slug "28oct":', JSON.stringify({ slug: CARD_DATA_28OCT.slug, title: CARD_DATA_28OCT.title, frameWidth: CARD_DATA_28OCT.frameWidth, frameHeight: CARD_DATA_28OCT.frameHeight, archGeometry: CARD_DATA_28OCT.archGeometry }, null, 2));
    console.log(' 2. Upsert slug "28nov":', JSON.stringify({ slug: CARD_DATA_28NOV.slug, title: CARD_DATA_28NOV.title }, null, 2));
    console.log(' 3. Upsert / update slug "28no":', JSON.stringify({ slug: CARD_DATA_28NO.slug, title: CARD_DATA_28NO.title }, null, 2));
    console.log('\n[DRY-RUN] No changes made. Pass --apply to execute.');
    await conn.close();
    return;
  }

  // Backup snapshot
  const backupDir = path.resolve('backend/scripts/migrate/backups');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupFile = path.join(backupDir, `eventcards_backup_${dbName}_${timestamp}.json`);
  fs.writeFileSync(backupFile, JSON.stringify(existingCards, null, 2), 'utf8');
  console.log(`[BACKUP] Saved snapshot to: ${backupFile}`);

  // Ensure older cards unset isDefault if 28oct becomes default
  await EventCardModel.updateMany({ slug: { $nin: ['28oct'] } }, { $set: { isDefault: false } });

  // Upsert 28oct
  const res28oct = await EventCardModel.findOneAndUpdate(
    { slug: '28oct' },
    { $set: CARD_DATA_28OCT },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  console.log(`[SUCCESS] Upserted slug "28oct": _id = ${res28oct._id}`);

  // Upsert 28nov
  const res28nov = await EventCardModel.findOneAndUpdate(
    { slug: '28nov' },
    { $set: CARD_DATA_28NOV },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  console.log(`[SUCCESS] Upserted slug "28nov": _id = ${res28nov._id}`);

  // Upsert 28no
  const res28no = await EventCardModel.findOneAndUpdate(
    { slug: '28no' },
    { $set: CARD_DATA_28NO },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  console.log(`[SUCCESS] Upserted slug "28no": _id = ${res28no._id}`);

  // Verification count
  const afterCards = await EventCardModel.find({}).lean();
  console.log(`\n[VERIFICATION] Total cards in ${dbName} after migration: ${afterCards.length}`);
  afterCards.forEach((c) => {
    console.log(` - slug: "${c.slug}" | title: "${c.title}" | isDefault: ${c.isDefault} | frame: "${c.frameImageUrl}"`);
  });

  await conn.close();
  console.log('\n[DONE] Migration completed successfully.');
}

run().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
