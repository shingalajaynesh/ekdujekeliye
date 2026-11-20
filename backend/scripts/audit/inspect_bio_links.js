/**
 * PURPOSE:
 * Audit/inspect bio_links documents and their embedded links in MongoDB.
 * Read-only script.
 *
 * SAFETY & GUARDS:
 * - Read-only (no mutations)
 * - Default: test database
 * - Pass --prod to inspect production database
 */

import fs from 'fs';
import mongoose from 'mongoose';

const isProdTarget = process.argv.includes('--prod');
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

const qIdx = targetUri.indexOf('?');
const cleanUri = qIdx !== -1 ? targetUri.substring(0, qIdx) : targetUri;
const dbName = cleanUri.substring(cleanUri.lastIndexOf('/') + 1);

const maskedUri = targetUri.replace(/mongodb(\+srv)?:\/\/([^:]+):([^@]+)@/, 'mongodb$1://$2:***@');

console.log('='.repeat(70));
console.log(`Audit: Inspect Bio Links`);
console.log(`Environment : ${isProdTarget ? 'PRODUCTION' : 'TEST'}`);
console.log(`Database    : ${dbName}`);
console.log(`Target URI  : ${maskedUri}`);
console.log('='.repeat(70));

async function run() {
  const conn = await mongoose.createConnection(targetUri).asPromise();
  const col = conn.collection('bio_links');

  const doc = await col.findOne({ slug: 'default' });
  if (!doc) {
    console.log(`No bio_links document found with slug "default" in ${dbName}`);
  } else {
    console.log(`\nDocument found: profileTitle="${doc.profileTitle}", linksCount=${doc.links?.length || 0}`);
    console.log('\nLinks list:');
    (doc.links || []).forEach((link, idx) => {
      console.log(`[${idx}] id: "${link.id}"`);
      console.log(`     title: "${link.title}"`);
      console.log(`     subtitle: "${link.subtitle}"`);
      console.log(`     url: "${link.url}"`);
      console.log(`     group: "${link.group}"`);
      console.log(`     badge: "${link.badge}"`);
      console.log(`     isActive: ${link.isActive}`);
      console.log(`     order: ${link.order}`);
    });
  }

  await conn.close();
}

run().catch(err => {
  console.error('[FATAL]', err);
  process.exit(1);
});
