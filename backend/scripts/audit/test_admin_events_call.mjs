import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import fs from 'fs';
import path from 'path';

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

import mongoose from 'mongoose';
const baseUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
await mongoose.connect(baseUri, { family: 4 });

const { eventService } = await import('../../src/modules/events/event.service.js');
const events = await eventService.getAdminEvents();

console.log(`getAdminEvents returned ${events.length} events:`);
events.forEach(e => {
  console.log({
    id: e.id,
    name: e.name,
    date: e.date,
    status: e.status,
    visibleToAdmin: e.visibleToAdmin,
    visibleToStaff: e.visibleToStaff,
    visibleToPublic: e.visibleToPublic
  });
});

await mongoose.disconnect();
