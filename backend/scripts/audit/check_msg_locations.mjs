import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

const candidatePaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), 'backend', '.env')
];
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    fs.readFileSync(envPath, 'utf-8').split('\n').forEach((line) => {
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

const mongoUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
const conn = await mongoose.createConnection(mongoUri, { family: 4 }).asPromise();
const octDb = conn.useDb('ekdujekeliye_oct25');
const priDb = conn.useDb('ekdujekeliye');

console.log('octDb passes count:', await octDb.collection('passes').countDocuments().catch(() => 0));
console.log('priDb passes count:', await priDb.collection('passes').countDocuments().catch(() => 0));

console.log('octDb whatsapp_messages count:', await octDb.collection('whatsapp_messages').countDocuments().catch(() => 0));
console.log('priDb whatsapp_messages count:', await priDb.collection('whatsapp_messages').countDocuments().catch(() => 0));

const eventIds = await priDb.collection('whatsapp_messages').distinct('eventId', {
  $or: [{ inquiryId: { $regex: /^EKDL-/ } }, { eventDate: '2026-10-25' }, { eventId: { $regex: /25/ } }]
});
console.log('Distinct eventIds in whatsapp_messages for oct25:', eventIds);

const countByEventId = {};
for (const eid of eventIds) {
  countByEventId[eid] = await priDb.collection('whatsapp_messages').countDocuments({ eventId: eid });
}
console.log('Counts:', countByEventId);

await conn.close();
