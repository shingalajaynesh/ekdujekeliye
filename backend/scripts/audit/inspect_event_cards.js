import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';

function getMongoUri(envPath) {
  if (!fs.existsSync(envPath)) return null;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (trimmed.startsWith('MONGO_URI=')) {
      return trimmed.substring('MONGO_URI='.length).replace(/^["']|["']$/g, '');
    }
  }
  return null;
}

const testUri = getMongoUri('backend/.env');
const prodUri = getMongoUri('backend/.env.production');

async function inspect(envName, uri) {
  if (!uri) {
    console.log(`[${envName}] URI not found.`);
    return;
  }
  const cleanUri = uri.split('?')[0];
  const dbName = cleanUri.substring(cleanUri.lastIndexOf('/') + 1);
  console.log('='.repeat(70));
  console.log(`[${envName}] Connecting to ${dbName}...`);
  const conn = await mongoose.createConnection(uri, { family: 4 }).asPromise();
  const db = conn.db;

  const cols = await db.listCollections().toArray();
  const cardColName = cols.find(c => c.name.toLowerCase().includes('card'))?.name || 'eventcards';
  console.log(`[${envName}] Card collection: ${cardColName}`);

  const cards = await db.collection(cardColName).find({}).toArray();
  console.log(`[${envName}] Total cards: ${cards.length}`);
  cards.forEach((c, idx) => {
    console.log(`\nCard [${idx + 1}]:`);
    console.log(`  id: ${c._id}`);
    console.log(`  slug: "${c.slug}"`);
    console.log(`  title: "${c.title}"`);
    console.log(`  eventDate: "${c.eventDate}"`);
    console.log(`  city: "${c.city}"`);
    console.log(`  venue: "${c.venue}"`);
    console.log(`  frameImageUrl: "${c.frameImageUrl}"`);
    console.log(`  frameWidth: ${c.frameWidth}, frameHeight: ${c.frameHeight}`);
    console.log(`  isActive: ${c.isActive}`);
    console.log(`  isDefault: ${c.isDefault}`);
    console.log(`  archGeometry:`, JSON.stringify(c.archGeometry));
    console.log(`  namingConfig:`, JSON.stringify(c.namingConfig));
  });

  await conn.close();
}

async function main() {
  await inspect('TEST', testUri);
  await inspect('PROD', prodUri);
}

main().catch(console.error);
