/**
 * Prepare activity_responses indexes for verified, event-specific participation.
 * Default: read-only dry run. No response/content records are rewritten or deleted.
 * Apply: --apply; production additionally needs --allow-production and --backup-manifest=<path>.
 * Backup manifest must identify the database, both activity collections and a verified SHA-256 backup file.
 * Rollback: retain new indexes and use a forward fix. Do not restore the old phone-only index
 * after new participants exist; it can reject valid email/registration-scoped records.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { env } from '../../src/config/env.js';

const apply = process.argv.includes('--apply');
const production = env.APP_ENV === 'production' || env.DATABASE_ENV.toLowerCase() === 'production';
if (production && !process.argv.includes('--allow-production')) throw new Error('Production requires explicit --allow-production, including for dry run.');
if (!production && !/test|dev/i.test(env.DATABASE_NAME)) throw new Error('Dry-run/test database must be explicitly separated.');

if (apply && production) {
  const argument = process.argv.find(a => a.startsWith('--backup-manifest='));
  if (!argument) throw new Error('A verified backup manifest is required.');
  const manifestPath = path.resolve(argument.slice('--backup-manifest='.length));
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  if (manifest.databaseName !== env.DATABASE_NAME || manifest.verified !== true ||
      !['activities', 'activity_responses'].every(c => manifest.collections?.includes(c)) ||
      !/^[a-f0-9]{64}$/i.test(manifest.sha256 || '') || !manifest.file) throw new Error('Backup manifest does not match the intended database and collections.');
  const hash = crypto.createHash('sha256');
  for await (const chunk of fs.createReadStream(path.resolve(path.dirname(manifestPath), manifest.file))) hash.update(chunk);
  if (hash.digest('hex') !== manifest.sha256.toLowerCase()) throw new Error('Backup checksum verification failed.');
}

console.log(JSON.stringify({ environment: production ? 'production' : 'test', database: env.DATABASE_NAME, mode: apply ? 'apply-indexes' : 'dry-run' }));
try {
  await mongoose.connect(env.MONGO_URI, { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 10000 });
  const responses = mongoose.connection.collection('activity_responses');
  const activities = mongoose.connection.collection('activities');
  const indexes = await responses.indexes().catch(error => { if (error.code === 26) return []; throw error; });
  const legacyIndex = indexes.find(i => i.unique && i.key.activityId === 1 && i.key.phone === 1 && i.key.partnerRole === 1 && Object.keys(i.key).length === 3);
  const before = await responses.countDocuments({});
  const legacy = await responses.countDocuments({ ownerKey: { $exists: false } });
  const unassigned = await responses.countDocuments({ ownerKey: { $exists: false }, $or: [{ inquiryId: '' }, { inquiryId: null }] });
  const reviewContent = await activities.countDocuments({ $or: [{ eventId: 'all' }, { publicationStatus: { $exists: false } }] });
  console.log(JSON.stringify({ totalResponses: before, preservedLegacyResponses: legacy, ambiguousOwnerOrEvent: unassigned, contentRequiringEditorialReview: reviewContent, legacyIndex: legacyIndex?.name || null }));
  if (apply) {
    await responses.createIndex({ activityId: 1, inquiryId: 1, ownerKey: 1 }, { unique: true, partialFilterExpression: { ownerKey: { $type: 'string' } } });
    await responses.createIndex({ ownerKey: 1, inquiryId: 1, eventId: 1, createdAt: -1 });
    await activities.createIndex({ eventId: 1, publicationStatus: 1, isActive: 1, sortOrder: 1, _id: 1 });
    if (legacyIndex) await responses.dropIndex(legacyIndex.name);
    const after = await responses.countDocuments({});
    if (after !== before) throw new Error('Record counts changed during index preparation. Investigate before rollout.');
    console.log(JSON.stringify({ verifiedResponseCount: after, indexesPrepared: true, dataRewritten: false }));
  } else console.log('Dry run only. Legacy responses remain untouched; ambiguous rows must not be auto-assigned.');
} finally { await mongoose.disconnect(); }
