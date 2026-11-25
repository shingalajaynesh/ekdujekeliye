/**
 * Purpose: Clear placeholder gate labels ("Main Entry", "VIP Priority Gate") for
 *          upcoming single-entry seminars (6 Dec & 13 Dec) where no separate physical gates exist.
 * Target collections: program, programs, submission
 * Environment: Defaults to test (.env) and DRY RUN. Requires --prod --execute to mutate production (.env.production).
 * Rollback: Re-populate zones[].gate via Super Admin Event Mode Panel or restore from pre-change snapshot.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendDir = path.resolve(__dirname, '..');

const args = process.argv.slice(2);
const isProd = args.includes('--prod');
const isExecute = args.includes('--execute');

const TARGET_EVENT_IDS = ['prog-2026-12-06', 'prog-2026-12-13'];
const PLACEHOLDER_GATES = ['Main Entry', 'VIP Priority Gate'];

function loadEnvFile(envFilePath) {
  if (!fs.existsSync(envFilePath)) {
    throw new Error(`Environment file not found: ${path.basename(envFilePath)}`);
  }
  const raw = fs.readFileSync(envFilePath, 'utf8');
  const parsed = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    parsed[key] = val;
  }
  return parsed;
}

function maskUri(uri) {
  return String(uri || '').replace(/\/\/([^:]+):([^@]+)@/, '//***:***@');
}

async function main() {
  const envFile = isProd ? '.env.production' : '.env';
  const envCfg = loadEnvFile(path.join(backendDir, envFile));
  const mongoUri = envCfg.MONGO_URI;

  if (!mongoUri) {
    throw new Error(`MONGO_URI missing in ${envFile}`);
  }

  // Fail closed if running test mode against a production DB name
  const isProdDbUri = mongoUri.includes('ekdujekeliye?') || /\/ekdujekeliye(?:$|[/?])/.test(mongoUri);
  if (!isProd && isProdDbUri && !mongoUri.includes('ekdujekeliye_test')) {
    throw new Error('Safety guard triggered: --prod flag is required when targeting production database.');
  }

  console.log(`Environment : ${isProd ? 'PRODUCTION' : 'TEST'}`);
  console.log(`Mode        : ${isExecute ? 'EXECUTE' : 'DRY-RUN'}`);
  console.log(`Target URI  : ${maskUri(mongoUri)}`);
  console.log(`Events      : ${TARGET_EVENT_IDS.join(', ')}\n`);

  await mongoose.connect(mongoUri);
  const db = mongoose.connection.db;

  try {
    for (const collName of ['program', 'programs']) {
      const colExists = await db.listCollections({ name: collName }).hasNext();
      if (!colExists) continue;

      const docs = await db.collection(collName)
        .find({ id: { $in: TARGET_EVENT_IDS } }, { projection: { id: 1, name: 1, zones: 1 } })
        .toArray();

      console.log(`[${collName}] Found ${docs.length} target event docs:`);
      for (const doc of docs) {
        const dirtyZones = (doc.zones || []).filter((z) => String(z.gate || '').trim() !== '');
        console.log(`  - ${doc.id} (${doc.name}): ${dirtyZones.length} zone(s) with non-empty gate:`,
          dirtyZones.map((z) => `${z.id}="${z.gate}"`).join(', ') || 'none');
      }

      if (isExecute && docs.length > 0) {
        const res = await db.collection(collName).updateMany(
          { id: { $in: TARGET_EVENT_IDS }, 'zones.gate': { $ne: '' } },
          { $set: { 'zones.$[].gate': '' } }
        );
        console.log(`  -> Updated ${collName}: matched=${res.matchedCount}, modified=${res.modifiedCount}`);
      }
    }

    const subFilter = {
      programId: { $in: TARGET_EVENT_IDS },
      gate: { $in: PLACEHOLDER_GATES }
    };
    const subCount = await db.collection('submission').countDocuments(subFilter);
    const subSamples = await db.collection('submission')
      .find(subFilter, { projection: { inquiryId: 1, programId: 1, zoneName: 1, gate: 1, status: 1 } })
      .limit(5)
      .toArray();

    console.log(`\n[submission] Placeholder gate cohort count: ${subCount}`);
    console.log('Sample docs:', JSON.stringify(subSamples));

    if (isExecute && subCount > 0) {
      const subRes = await db.collection('submission').updateMany(
        subFilter,
        { $set: { gate: null } }
      );
      console.log(`  -> Updated submission: matched=${subRes.matchedCount}, modified=${subRes.modifiedCount}`);
    }

    // Verification after query
    const afterDirtyPrograms = await db.collection('program').countDocuments({
      id: { $in: TARGET_EVENT_IDS },
      'zones.gate': { $nin: ['', null] }
    });
    const afterPlaceholderSubs = await db.collection('submission').countDocuments(subFilter);
    console.log('\n=== Post-Check ===');
    console.log(`program docs still having non-empty zones.gate : ${afterDirtyPrograms}`);
    console.log(`submission docs still having placeholder gate  : ${afterPlaceholderSubs}`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error('[migrate_clear_dec_placeholder_gates] Failed:', err.message);
  process.exit(1);
});
