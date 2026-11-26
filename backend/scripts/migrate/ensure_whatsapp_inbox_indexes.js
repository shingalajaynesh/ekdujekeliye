/**
 * PURPOSE:
 * Ensure production and test MongoDB collections for WhatsApp Support Inbox have
 * the compound indexes required for fast recent-time sorting (`lastMessageAt: -1`)
 * and status/event/unread filtering without COLLSCANs (`autoIndex` is off in prod).
 *
 * COLLECTIONS:
 * - MongoDB: whatsapp_conversations (`WhatsappConversation`)
 *
 * SAFETY & GUARDS:
 * - Default: Dry-run on test database (`backend/.env`), prints existing indexes and query explain stats.
 * - Apply test: node backend/scripts/migrate/ensure_whatsapp_inbox_indexes.js --apply
 * - Inspect prod: node backend/scripts/migrate/ensure_whatsapp_inbox_indexes.js --prod
 * - Apply prod: node backend/scripts/migrate/ensure_whatsapp_inbox_indexes.js --prod --apply --allow-production
 */

import fs from 'fs';
import dns from 'dns';
import mongoose from 'mongoose';

if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');
try {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch (_) {}

const isApply = process.argv.includes('--apply');
const isAllowProduction = process.argv.includes('--allow-production');
const isProdTarget = process.argv.includes('--prod') || isAllowProduction;

if (isApply && isProdTarget && !isAllowProduction) {
  console.error('[ERROR] Production index creation requires --prod --apply --allow-production');
  process.exit(1);
}

const envFile = isProdTarget ? 'backend/.env.production' : 'backend/.env';
if (!fs.existsSync(envFile)) {
  console.error(`[ERROR] Env file not found: ${envFile}`);
  process.exit(1);
}

for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
  const idx = trimmed.indexOf('=');
  const key = trimmed.substring(0, idx).trim();
  const val = trimmed.substring(idx + 1).trim().replace(/^["']|["']$/g, '');
  if (val) process.env[key] = val;
}
if (!isProdTarget && !process.env.APP_ENV) process.env.APP_ENV = 'development';

const mongoUri = (process.env.MONGO_URI || '').trim();
if (!mongoUri) {
  console.error(`[ERROR] MONGO_URI missing in ${envFile}`);
  process.exit(1);
}

const { WhatsappConversation } = await import('../../src/models/WhatsappConversation.js');

const TARGET_INDEXES = [
  { key: { lastMessageAt: -1, _id: -1 }, name: 'lastMessageAt_-1__id_-1' },
  { key: { status: 1, lastMessageAt: -1 }, name: 'status_1_lastMessageAt_-1' },
  { key: { unreadCount: 1, lastMessageAt: -1 }, name: 'unreadCount_1_lastMessageAt_-1' },
  { key: { eventId: 1, lastMessageAt: -1 }, name: 'eventId_1_lastMessageAt_-1' },
  { key: { assignedAdminId: 1, lastMessageAt: -1 }, name: 'assignedAdminId_1_lastMessageAt_-1' },
  { key: { customerServiceWindowExpiresAt: 1 }, name: 'customerServiceWindowExpiresAt_1' },
  { key: { phone: 1 }, name: 'phone_1' }
];

async function run() {
  console.log(`[Mode] ${isApply ? 'APPLY' : 'DRY-RUN'} | Target: ${isProdTarget ? 'PRODUCTION' : 'TEST'}`);
  await mongoose.connect(mongoUri, { family: 4, serverSelectionTimeoutMS: 20000 });
  const dbName = mongoose.connection.db.databaseName;
  console.log(`[Connected] Database: ${dbName}`);

  if (isProdTarget && dbName.includes('test')) {
    throw new Error(`[SAFETY] Expected production DB, got test DB (${dbName})`);
  }
  if (!isProdTarget && !dbName.includes('test')) {
    throw new Error(`[SAFETY] Expected test DB, got non-test DB (${dbName})`);
  }

  const col = WhatsappConversation.collection;
  const beforeIndexes = await col.indexes();
  console.log('Before indexes:', beforeIndexes.map((i) => ({ name: i.name, key: i.key })));

  if (isApply) {
    for (const spec of TARGET_INDEXES) {
      const exists = beforeIndexes.some(
        (existing) => JSON.stringify(existing.key) === JSON.stringify(spec.key)
      );
      if (exists) {
        console.log(`[Skip] Already exists: ${spec.name}`);
        continue;
      }
      const createdName = await col.createIndex(spec.key, { name: spec.name, background: true });
      console.log(`[Created] ${createdName}`);
    }
  } else {
    console.log('[Dry-Run] Indexes to create:', TARGET_INDEXES.map((i) => i.name));
  }

  const afterIndexes = await col.indexes();
  const explainRecent = await WhatsappConversation.find({})
    .sort({ lastMessageAt: -1, _id: -1 })
    .limit(50)
    .explain('executionStats');

  console.log('After indexes:', afterIndexes.map((i) => ({ name: i.name, key: i.key })));
  console.log('Explain recent-time query:', {
    stage: explainRecent.queryPlanner?.winningPlan?.stage,
    inputStage: explainRecent.queryPlanner?.winningPlan?.inputStage?.stage,
    totalDocsExamined: explainRecent.executionStats?.totalDocsExamined,
    totalKeysExamined: explainRecent.executionStats?.totalKeysExamined,
    executionTimeMillis: explainRecent.executionStats?.executionTimeMillis
  });

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('[Index Script Failed]:', err);
  process.exit(1);
});
