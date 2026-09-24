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

const { getOct25Database } = await import('../../src/db/megaEventDb.js');
await mongoose.connect(process.env.PROD_MONGO_URI || process.env.MONGO_URI, { family: 4 });

const octRegModel = getOct25Database().Registration;
const count = await octRegModel.countDocuments({ isDeleted: { $ne: true } });
console.log('octRegModel count:', count);

const sample = await octRegModel.find({ isDeleted: { $ne: true } }).limit(5).lean();
console.log('octRegModel sample:', sample.map(s => ({ id: s.inquiryId, status: s.status, phone: s.phoneNumber, programId: s.programId, programDate: s.programDate })));

await mongoose.disconnect();
