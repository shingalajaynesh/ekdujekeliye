import fs from 'fs';
import mongoose from 'mongoose';

async function checkTeam100() {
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
  const count = await octDb.collection('team100_members').countDocuments();
  console.log('team100_members count in oct25:', count);

  const sample = await octDb.collection('team100_members').find().limit(5).toArray();
  console.log('team100_members sample:', JSON.stringify(sample, null, 2));

  // Also check if there are 21 registrations in cash or something related to team100
  // Let's search in scripts for 'team100' or 'cash'
  await mongoose.disconnect();
}

checkTeam100().catch(console.error);
