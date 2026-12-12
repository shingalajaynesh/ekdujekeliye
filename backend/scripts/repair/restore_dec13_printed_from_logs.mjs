/**
 * PURPOSE: Restore accurate frameExportStatus ('EXPORTED'), frameExportedAt, and
 * frameExportBatch on prog-2026-12-13 after a mistaken Mark Printed (12:40:05 PM IST)
 * followed by Batch Reset to Unprinted (12:40:27 PM IST) on 12 Dec 2026 wiped 382
 * previously printed registrations back to NOT_EXPORTED.
 *
 * USAGE:
 *   Dry-run: node scripts/repair/restore_dec13_printed_from_logs.mjs
 *   Execute: node scripts/repair/restore_dec13_printed_from_logs.mjs --execute
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadEnv(file) {
  if (!fs.existsSync(file)) return {};
  const content = fs.readFileSync(file, 'utf-8');
  const env = {};
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      let val = trimmed.slice(idx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      env[trimmed.slice(0, idx).trim()] = val;
    }
  }
  return env;
}

async function run() {
  const isExecute = process.argv.includes('--execute');
  const snapshotArg = process.argv.find((a) => a.startsWith('--snapshot='));
  const snapshotPath = snapshotArg ? snapshotArg.slice('--snapshot='.length) : null;

  const prodEnv = loadEnv(path.resolve(__dirname, '../../.env.production'));
  const uri = prodEnv.MONGO_URI || prodEnv.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGO_URI missing from .env.production');
  }

  const conn = await mongoose.createConnection(uri, { family: 4 }).asPromise();
  try {
    const db = conn.useDb('ekdujekeliye', { useCache: true }).db;
    const auditColl = db.collection('audit_logs');
    const subColl = db.collection('submission');

    const mistakeStartUtc = new Date('2026-12-12T07:05:00.000Z'); // 12:35 PM IST (before 12:40:05 PM mistake)
    const mistakeEndUtc = new Date('2026-12-12T07:15:00.000Z'); // 12:45 PM IST (after 12:40:27 PM reset)

    const logs = await auditColl
      .find({
        entityType: 'FrameExportBatch',
        $or: [{ eventId: 'prog-2026-12-13' }, { 'metadata.inquiryIds': { $regex: /^EK10-/i } }]
      })
      .sort({ createdAt: 1 })
      .toArray();

    // Recompute authoritative printed map strictly from logs before 12:35 PM IST
    const printedMap = new Map();
    for (const l of logs) {
      const ts = new Date(l.createdAt);
      if (ts >= mistakeStartUtc && ts <= mistakeEndUtc) {
        continue; // skip the 12:40pm accidental mark+reset pair
      }
      const ids = Array.isArray(l.metadata?.inquiryIds) ? l.metadata.inquiryIds : [];
      const batchNum = Number(l.metadata?.batchNumber || l.entityId) || null;
      if (l.action === 'FRAME_BATCH_EXPORT') {
        for (const id of ids) {
          printedMap.set(id, {
            exportedAt: l.createdAt,
            batchNumber: batchNum,
            filename: l.metadata?.filename || null
          });
        }
      } else if (l.action === 'FRAME_BATCH_RESET') {
        for (const id of ids) {
          printedMap.delete(id);
        }
      }
    }

    const targetIds = Array.from(printedMap.keys());
    const currentDocs = await subColl
      .find({
        inquiryId: { $in: targetIds },
        programId: 'prog-2026-12-13',
        isDeleted: { $ne: true }
      })
      .project({
        inquiryId: 1,
        status: 1,
        'payment.status': 1,
        frameExportStatus: 1,
        frameExportedAt: 1,
        frameExportBatch: 1
      })
      .toArray();

    const toRestore = currentDocs.filter(
      (d) =>
        (d.status === 'approved' || d.payment?.status === 'captured') &&
        d.frameExportStatus !== 'EXPORTED'
    );

    console.log('====================================================');
    console.log(`MODE: ${isExecute ? 'EXECUTE (Production Write)' : 'DRY-RUN'}`);
    console.log(`Reconstructed printed IDs from logs: ${targetIds.length}`);
    console.log(`Active paid/approved needing restore to EXPORTED: ${toRestore.length}`);
    console.log('====================================================');

    if (snapshotPath && isExecute) {
      fs.mkdirSync(path.dirname(snapshotPath), { recursive: true });
      fs.writeFileSync(
        snapshotPath,
        JSON.stringify(
          {
            createdAt: new Date().toISOString(),
            programId: 'prog-2026-12-13',
            count: toRestore.length,
            before: currentDocs
          },
          null,
          2
        )
      );
      console.log(`Saved pre-repair snapshot to ${snapshotPath}`);
    }

    if (!isExecute || toRestore.length === 0) {
      console.log(isExecute ? 'Nothing to restore.' : '[DRY-RUN COMPLETE] Pass --execute to apply.');
      return;
    }

    const ops = toRestore.map((doc) => {
      const info = printedMap.get(doc.inquiryId);
      return {
        updateOne: {
          filter: { _id: doc._id, frameExportStatus: { $ne: 'EXPORTED' } },
          update: {
            $set: {
              frameExportStatus: 'EXPORTED',
              frameExportedAt: info?.exportedAt || new Date(),
              frameExportBatch: info?.batchNumber || 0
            }
          }
        }
      };
    });

    const bulkRes = await subColl.bulkWrite(ops, { ordered: false });
    console.log(`Restored ${bulkRes.modifiedCount} records to frameExportStatus='EXPORTED'.`);

    await auditColl.insertOne({
      userId: 'system_repair',
      actorUserId: null,
      actorName: 'System Recovery Script',
      actorPhone: '',
      actorEmail: '',
      role: 'SUPER_ADMIN',
      category: 'EXPORT',
      eventId: 'prog-2026-12-13',
      action: 'FRAME_PRINT_STATUS_RESTORED',
      entityType: 'SystemRecovery',
      entityId: 'prog-2026-12-13',
      summary: `Restored ${bulkRes.modifiedCount} genuinely printed records wiped by 12:40 PM reset mistake`,
      method: 'SCRIPT',
      path: 'scripts/repair/restore_dec13_printed_from_logs.mjs',
      status: 'SUCCESS',
      metadata: {
        restoredCount: bulkRes.modifiedCount,
        reconstructedIdsCount: targetIds.length
      },
      createdAt: new Date()
    });

    const afterAgg = await subColl
      .aggregate([
        { $match: { programId: 'prog-2026-12-13', isDeleted: { $ne: true } } },
        { $group: { _id: '$frameExportStatus', count: { $sum: 1 } } }
      ])
      .toArray();
    console.log('Post-repair prog-2026-12-13 counts:', afterAgg);
  } finally {
    await conn.close();
  }
}

run().catch((err) => {
  console.error('Recovery failed:', err);
  process.exit(1);
});
