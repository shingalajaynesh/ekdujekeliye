import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

const candidatePaths = [path.resolve('.env'), path.resolve('backend', '.env')];
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    fs.readFileSync(envPath, 'utf-8').split('\n').forEach(line => {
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
const octDb = conn.useDb('ekdujekeliye_oct25');
const priDb = conn.useDb('ekdujekeliye');

const logs = await priDb.collection('audit_logs').find({
  $or: [
    { entityId: 'EKDL-HB-0824' },
    { entityId: 'EKDL-HB-0825' },
    { 'metadata.inquiryId': 'EKDL-HB-0824' },
    { 'metadata.inquiryId': 'EKDL-HB-0825' }
  ]
}).toArray();

console.log('priDb audit logs for 824 and 825:', logs.length);
logs.forEach(l => {
  console.log(`Action: ${l.action} | User: ${l.userId} (${l.role}) | Entity: ${l.entityId} | Meta:`, JSON.stringify(l.metadata));
});

const octLogs = await octDb.collection('audit_logs').find({
  $or: [
    { entityId: 'EKDL-HB-0824' },
    { entityId: 'EKDL-HB-0825' },
    { 'metadata.inquiryId': 'EKDL-HB-0824' },
    { 'metadata.inquiryId': 'EKDL-HB-0825' }
  ]
}).toArray();

console.log('octDb audit logs for 824 and 825:', octLogs.length);
octLogs.forEach(l => {
  console.log(`Action: ${l.action} | User: ${l.userId} (${l.role}) | Entity: ${l.entityId} | Meta:`, JSON.stringify(l.metadata));
});

await conn.close();
