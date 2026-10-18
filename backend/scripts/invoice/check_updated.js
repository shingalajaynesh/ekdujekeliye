import fs from 'fs';
import mongoose from 'mongoose';

async function check5() {
  const envContent = fs.readFileSync('.env', 'utf-8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      process.env[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
    }
  }

  await mongoose.connect(process.env.PROD_MONGO_URI || process.env.MONGO_URI);
  const octDb = mongoose.connection.useDb('ekdujekeliye_oct25');

  const sample = await octDb.collection('submission').find({ 'invoice.url': { $exists: true } }).limit(5).toArray();
  console.log('Sample updated records:');
  sample.forEach(s => {
    console.log({
      inquiryId: s.inquiryId,
      couple: s.husbandName + ' & ' + s.wifeName,
      tier: s.zoneName,
      invoice: s.invoice
    });
  });

  await mongoose.disconnect();
}

check5().catch(console.error);
