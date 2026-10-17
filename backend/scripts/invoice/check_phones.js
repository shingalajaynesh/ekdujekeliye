import fs from 'fs';
import mongoose from 'mongoose';

async function checkPhones() {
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
  
  const sample = await octDb.collection('submission').find({ 'payment.status': 'captured' }).limit(10).project({
    inquiryId: 1,
    phoneNumber: 1,
    'husband.phone': 1,
    'wife.phone': 1,
    'husband.name': 1,
    husbandName: 1,
    wifeName: 1,
    updatedAt: 1
  }).toArray();

  console.log('Sample submissions phone structure:');
  console.log(JSON.stringify(sample, null, 2));

  // Count without phoneNumber
  const missingPhone = await octDb.collection('submission').countDocuments({
    'payment.status': 'captured',
    $and: [
      { $or: [{ phoneNumber: { $exists: false } }, { phoneNumber: null }, { phoneNumber: '' }] },
      { $or: [{ 'husband.phone': { $exists: false } }, { 'husband.phone': null }, { 'husband.phone': '' }] }
    ]
  });
  console.log('Submissions without phone in either phoneNumber or husband.phone:', missingPhone);

  await mongoose.disconnect();
}

checkPhones().catch(console.error);
