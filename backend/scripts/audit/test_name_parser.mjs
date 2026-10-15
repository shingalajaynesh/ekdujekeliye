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

const convs = await priDb.collection('whatsapp_conversations').find({
  $or: [
    { eventId: 'prog-25oct-mega-seminar-2026' },
    { eventId: 'couple-seminar-25-october-2026' }
  ]
}).limit(20).toArray();

function parseNames(customerName, preview) {
  let husband = '';
  let wife = '';
  let surname = '';

  if (customerName && customerName.includes('&')) {
    const parts = customerName.split('&').map(s => s.trim());
    husband = parts[0] || '';
    wife = parts[1] || '';
    
    // Check if surname is at the end of wife's name or repeated
    const wifeParts = wife.split(/\s+/);
    if (wifeParts.length > 1) {
      surname = wifeParts[wifeParts.length - 1];
    } else {
      const husParts = husband.split(/\s+/);
      if (husParts.length > 1) {
        surname = husParts[husParts.length - 1];
      }
    }
  } else if (customerName) {
    husband = customerName;
    wife = 'Spouse';
  }

  return { husband, wife, surname };
}

console.log('Testing name parsing:');
convs.forEach(c => {
  const p = parseNames(c.customerName, c.lastMessagePreview);
  console.log(`Original: "${c.customerName}" -> H: "${p.husband}", W: "${p.wife}", S: "${p.surname}"`);
});

await conn.close();
