import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// Parse env
const candidatePaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), 'backend', '.env')
];
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf-8');
    envContent.split('\n').forEach(line => {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
        const idx = trimmed.indexOf('=');
        const key = trimmed.substring(0, idx).trim();
        const val = trimmed.substring(idx + 1).trim();
        if (!process.env[key]) process.env[key] = val;
      }
    });
    break;
  }
}

const baseUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
const conn = await mongoose.createConnection(baseUri, { family: 4 }).asPromise();
const priDb = conn.useDb('ekdujekeliye');

export function parseCoupleNames(rawName, defaultPhone = '') {
  let husbandName = 'Respected Guest';
  let wifeName = 'Spouse';
  let surname = '';

  if (rawName && typeof rawName === 'string') {
    const cleaned = rawName.trim();
    if (cleaned.includes('&')) {
      const parts = cleaned.split('&').map(p => p.trim());
      husbandName = parts[0] || 'Respected Guest';
      wifeName = parts[1] || 'Spouse';
    } else if (cleaned.includes(' and ')) {
      const parts = cleaned.split(' and ').map(p => p.trim());
      husbandName = parts[0] || 'Respected Guest';
      wifeName = parts[1] || 'Spouse';
    } else {
      husbandName = cleaned;
      wifeName = 'Spouse';
    }
  }

  // Extract surname if possible
  const wParts = wifeName.split(/\s+/).filter(Boolean);
  if (wParts.length > 1) {
    surname = wParts[wParts.length - 1];
  } else {
    const hParts = husbandName.split(/\s+/).filter(Boolean);
    if (hParts.length > 1) {
      surname = hParts[hParts.length - 1];
    }
  }

  return { husbandName, wifeName, surname };
}

const convs = await priDb.collection('whatsapp_conversations').find({
  $or: [
    { eventId: 'prog-25oct-mega-seminar-2026' },
    { eventId: 'couple-seminar-25-october-2026' }
  ]
}).toArray();

console.log(`Auditing name parser across ${convs.length} conversations...`);
let parsedCount = 0;
for (const c of convs) {
  const { husbandName, wifeName, surname } = parseCoupleNames(c.customerName, c.phone);
  if (!husbandName || !wifeName) {
    console.log('Failed parse:', c.customerName);
  } else {
    parsedCount++;
  }
}
console.log(`Successfully parsed ${parsedCount} / ${convs.length} conversations.`);

await conn.close();
