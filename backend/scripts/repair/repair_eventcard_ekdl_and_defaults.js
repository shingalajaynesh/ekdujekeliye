/**
 * PURPOSE:
 * Repair `ekdl` event card frameWidth, frameHeight, and transparent cutout archGeometry
 * using real sharp pixel scanning, ensure `namingConfig.enabled` is false across active
 * photo-only event cards, and guarantee only a single active card (`28oct` if present)
 * carries `isDefault: true`.
 *
 * COLLECTIONS / PROVIDERS:
 * - MongoDB: eventcards
 * - HTTP / R2: fetches existing `ekdl` frameImageUrl image buffer for sharp metadata & cutout scan
 *
 * SAFETY & GUARDS:
 * - Default: Dry-run mode on test database (backend/.env).
 * - Execute on test: node backend/scripts/repair/repair_eventcard_ekdl_and_defaults.js --apply
 * - Inspect prod: node backend/scripts/repair/repair_eventcard_ekdl_and_defaults.js --prod
 * - Execute on prod: node backend/scripts/repair/repair_eventcard_ekdl_and_defaults.js --apply --allow-production
 *
 * ROLLBACK:
 * - Saves full pre-change snapshot of `eventcards` to backend/scripts/migrate/backups/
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
import { EventCard } from '../../src/models/EventCard.js';
import { detectFrameMetricsAndCutout } from '../../src/modules/event-card/eventCard.service.js';

const isApply = process.argv.includes('--apply');
const isAllowProduction = process.argv.includes('--allow-production');
const isProdTarget = process.argv.includes('--prod') || isAllowProduction;

if (isApply && isProdTarget && !isAllowProduction) {
  console.error('[ERROR] Production writes require --allow-production');
  process.exit(1);
}

const envFile = isProdTarget ? 'backend/.env.production' : 'backend/.env';
if (!fs.existsSync(envFile)) {
  console.error(`[ERROR] Env file not found: ${envFile}`);
  process.exit(1);
}

let mongoUri = '';
for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
  const trimmed = line.trim();
  if (trimmed.startsWith('MONGO_URI=')) {
    mongoUri = trimmed.substring('MONGO_URI='.length).replace(/^["']|["']$/g, '').trim();
    break;
  }
}

if (!mongoUri) {
  console.error(`[ERROR] MONGO_URI missing in ${envFile}`);
  process.exit(1);
}

function maskUri(uri) {
  return uri.replace(/(mongodb(?:\+srv)?:\/\/[^:]+:)([^@]+)(@)/, '$1***$3');
}

async function fetchFrameBuffer(url) {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) {
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} fetching ${url}`);
    }
    return Buffer.from(await res.arrayBuffer());
  }
  const rel = url.replace(/^\/+/, '');
  const candidates = [
    path.resolve('frontend/public', rel),
    path.resolve('backend/uploads', rel.replace(/^uploads\//, ''))
  ];
  for (const filePath of candidates) {
    if (fs.existsSync(filePath)) {
      return fs.readFileSync(filePath);
    }
  }
  return null;
}

async function run() {
  console.log(`[Mode] ${isApply ? 'APPLY' : 'DRY-RUN'} | Target: ${isProdTarget ? 'PRODUCTION' : 'TEST'} (${maskUri(mongoUri)})`);
  await mongoose.connect(mongoUri, {
    family: 4,
    serverSelectionTimeoutMS: 20000
  });

  const dbName = mongoose.connection.db.databaseName;
  console.log(`[Connected] Database: ${dbName}`);

  if (isProdTarget && !dbName.includes('ekdujekeliye')) {
    throw new Error(`Unexpected database name: ${dbName}`);
  }

  const cards = await EventCard.find({}).sort({ order: 1, createdAt: 1 }).lean();
  console.log(`[Found] ${cards.length} documents in eventcards`);

  if (isApply) {
    const backupDir = path.resolve('backend/scripts/migrate/backups');
    fs.mkdirSync(backupDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = path.join(backupDir, `eventcards_backup_${dbName}_${stamp}.json`);
    fs.writeFileSync(backupPath, JSON.stringify(cards, null, 2));
    console.log(`[Backup] Saved pre-change snapshot to ${backupPath}`);
  }

  // Decide authoritative default slug: prefer '28oct' if active, else keep existing first default
  const oct28 = cards.find((c) => c.slug === '28oct' && c.isActive !== false);
  const existingDefault = cards.find((c) => c.isDefault && c.isActive !== false);
  const targetDefaultSlug = oct28?.slug || existingDefault?.slug || cards.find((c) => c.isActive !== false)?.slug || null;
  console.log(`[Default Policy] Single authoritative default card slug -> ${targetDefaultSlug || 'none'}`);

  for (const card of cards) {
    const updateSet = {};
    const reasons = [];

    if (card.slug === 'ekdl') {
      try {
        const buf = await fetchFrameBuffer(card.frameImageUrl);
        if (buf) {
          const metrics = await detectFrameMetricsAndCutout(buf);
          updateSet.frameWidth = metrics.frameWidth;
          updateSet.frameHeight = metrics.frameHeight;
          updateSet.archGeometry = metrics.archGeometry;
          reasons.push(`ekdl metrics -> ${metrics.frameWidth}x${metrics.frameHeight} (${metrics.archGeometry.shape})`);
        }
      } catch (err) {
        console.warn(`[Warn] Failed scanning ekdl image (${card.frameImageUrl}):`, err.message);
      }
    }

    if (card.namingConfig?.enabled) {
      updateSet['namingConfig.enabled'] = false;
      reasons.push('namingConfig.enabled -> false (photo-only maker)');
    }

    if (targetDefaultSlug) {
      const shouldBeDefault = card.slug === targetDefaultSlug;
      if (Boolean(card.isDefault) !== shouldBeDefault) {
        updateSet.isDefault = shouldBeDefault;
        reasons.push(`isDefault -> ${shouldBeDefault}`);
      }
    }

    if (Object.keys(updateSet).length > 0) {
      console.log(`[Plan] slug=${card.slug}: ${reasons.join('; ')}`);
      if (isApply) {
        await EventCard.updateOne({ _id: card._id }, { $set: updateSet });
      }
    } else {
      console.log(`[OK] slug=${card.slug}: no changes needed (isDefault=${Boolean(card.isDefault)}, dims=${card.frameWidth}x${card.frameHeight})`);
    }
  }

  if (isApply) {
    const after = await EventCard.find({}).select('slug isDefault isActive frameWidth frameHeight archGeometry.shape namingConfig.enabled').lean();
    console.log('[Verified Post-Apply]', JSON.stringify(after, null, 2));
  }

  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error('[Fatal]', err);
  try {
    await mongoose.disconnect();
  } catch (_) {}
  process.exit(1);
});
