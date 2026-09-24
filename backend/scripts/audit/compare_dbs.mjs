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

for (const dbName of ['ekdujekeliye_oct25', 'ekdujekeliye_test_oct25', 'ekdujekeliye', 'ekdujekeliye_test']) {
  const db = conn.useDb(dbName);
  const colls = await db.listCollections();
  const subCount = colls.some(c => c.name === 'submission') ? await db.collection('submission').countDocuments() : 0;
  const regCount = colls.some(c => c.name === 'registrations') ? await db.collection('registrations').countDocuments() : 0;
  const progCount = colls.some(c => c.name === 'programs') ? await db.collection('programs').countDocuments() : 0;
  const msgCount = colls.some(c => c.name === 'whatsapp_messages') ? await db.collection('whatsapp_messages').countDocuments() : 0;
  console.log(dbName + ': submission=' + subCount + ', registrations=' + regCount + ', programs=' + progCount + ', whatsapp_messages=' + msgCount);
}

await conn.close();
