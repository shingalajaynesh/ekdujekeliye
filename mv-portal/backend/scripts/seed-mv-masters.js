/**
 * Idempotent Master & Owner Bootstrap Script for mv-portal
 * Usage:
 *   node scripts/seed-mv-masters.js --config ./masters.local.json
 * Or via environment variables:
 *   MV_SEED_OWNER_USERNAME, MV_SEED_OWNER_PASSWORD, MV_SEED_OWNER_NAME, MV_SEED_OWNER_PHONE
 */
import fs from 'fs';
import path from 'path';
import { connectMvDatabase, disconnectMvDatabase } from '../src/config/db.js';
import { MvUser } from '../src/models/MvUser.js';
import { MvSettings } from '../src/models/MvSettings.js';
import { hashSecret } from '../src/utils/crypto.js';
import { syncAllMvIndexes } from './sync-indexes.js';

function getArg(flag) {
  const idx = process.argv.indexOf(flag);
  return idx !== -1 ? process.argv[idx + 1] : null;
}

async function run() {
  await connectMvDatabase();
  await syncAllMvIndexes();

  const configArg = getArg('--config');
  let fileConfig = {};
  if (configArg) {
    const resolved = path.resolve(process.cwd(), configArg);
    if (!fs.existsSync(resolved)) {
      throw new Error(`Config file not found: ${resolved}`);
    }
    fileConfig = JSON.parse(fs.readFileSync(resolved, 'utf-8'));
  }

  const ownerUsername = String(
    fileConfig.owner?.username || process.env.MV_SEED_OWNER_USERNAME || ''
  ).trim().toLowerCase();
  const ownerPassword = String(
    fileConfig.owner?.password || process.env.MV_SEED_OWNER_PASSWORD || ''
  );
  const ownerName = String(
    fileConfig.owner?.fullName || process.env.MV_SEED_OWNER_NAME || 'Portal Owner'
  ).trim();
  const ownerPhone = String(
    fileConfig.owner?.phone || process.env.MV_SEED_OWNER_PHONE || ''
  ).trim();

  if (ownerUsername && ownerPassword.length >= 8) {
    const existing = await MvUser.findOne({ username: ownerUsername });
    if (!existing) {
      const { hash, salt } = hashSecret(ownerPassword);
      await MvUser.create({
        username: ownerUsername,
        fullName: ownerName,
        phone: ownerPhone,
        role: 'OWNER',
        passwordHash: hash,
        passwordSalt: salt,
        isActive: true
      });
      console.log(`[Seed] Created OWNER user "${ownerUsername}".`);
    } else {
      console.log(`[Seed] OWNER user "${ownerUsername}" already exists (skipped).`);
    }
  } else {
    console.log('[Seed] Skipped OWNER user creation (provide MV_SEED_OWNER_USERNAME and >=8 char MV_SEED_OWNER_PASSWORD or --config).');
  }

  const defaultProgramTypes = [
    { code: 'EKDL', name: 'Ek Duje Ke Liye (EKDL)', defaultDurationMinutes: 210, defaultColor: 'rose', isActive: true },
    { code: 'PARIVAROTSAV', name: 'Parivarotsav', defaultDurationMinutes: 180, defaultColor: 'amber', isActive: true },
    { code: 'VANDAN', name: 'Vandan', defaultDurationMinutes: 150, defaultColor: 'emerald', isActive: true },
    { code: 'SPARSH', name: 'Sparsh', defaultDurationMinutes: 150, defaultColor: 'sky', isActive: true },
    { code: 'VIJAY_BHAVA', name: 'Vijay Bhava', defaultDurationMinutes: 150, defaultColor: 'purple', isActive: true },
    { code: 'OTHER', name: 'Other / Corporate / School', defaultDurationMinutes: 150, defaultColor: 'slate', isActive: true }
  ];

  const existingSettings = await MvSettings.findOne({ key: 'global' });
  const settingsPayload = {
    ...(fileConfig.settings || {}),
    ...(existingSettings ? {} : { programTypes: fileConfig.settings?.programTypes || defaultProgramTypes })
  };

  await MvSettings.findOneAndUpdate(
    { key: 'global' },
    { $set: settingsPayload },
    { upsert: true, new: true }
  );

  console.log('[Seed] Settings initialized/updated cleanly.');
  await disconnectMvDatabase();
}

run().catch(err => {
  console.error('[Seed Error]:', err.message);
  process.exit(1);
});
