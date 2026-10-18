import mongoose from 'mongoose';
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

async function run() {
  const uri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
  await mongoose.connect(uri);

  const { resolveModelsForEvent } = await import('../../src/db/megaEventDb.js');
  const { Registration } = resolveModelsForEvent('prog-25oct-mega-seminar-2026');

  const regs = await Registration.find({
    isDeleted: { $ne: true },
    $or: [{ team100ReferralCode: 'JAYDEEP' }, { trackingLinkCode: 'JAYDEEP' }]
  }).lean();

  console.log('Found registrations:', regs.length);
  for (const r of regs) {
    console.log(r.inquiryId, r.husbandName, r.phoneNumber, r.status, r.testRunId);
    if (r.testRunId || r.husbandName?.includes('Test')) {
      await Registration.deleteOne({ _id: r._id });
      console.log(`Deleted test registration ${r.inquiryId}`);
    }
  }

  await mongoose.disconnect();
}

run().catch(console.error);
