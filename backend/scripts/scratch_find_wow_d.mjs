import fs from 'fs';
import mongoose from 'mongoose';

async function main() {
  const envContent = fs.readFileSync('backend/.env', 'utf-8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      process.env[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
    }
  }

  const uri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
  await mongoose.connect(uri);
  console.log('Connected to DB:', mongoose.connection.name);

  // Check in primary db
  const team100Primary = await mongoose.connection.collection('team100_members').find({
    $or: [
      { referralCode: { $in: ['WOW', 'D'] } },
      { name: { $regex: /(wow|khushalbhai)/i } },
      { phone: { $in: ['9712940222', '7046008303'] } }
    ]
  }).toArray();
  console.log('Primary DB team100_members:', JSON.stringify(team100Primary, null, 2));

  // Check in oct25 db
  const octDb = mongoose.connection.useDb('ekdujekeliye_oct25');
  const team100Oct = await octDb.collection('team100_members').find({
    $or: [
      { referralCode: { $in: ['WOW', 'D'] } },
      { name: { $regex: /(wow|khushalbhai)/i } },
      { phone: { $in: ['9712940222', '7046008303'] } }
    ]
  }).toArray();
  console.log('Oct25 DB team100_members:', JSON.stringify(team100Oct, null, 2));

  // Also check tracking_links
  const trackingLinks = await octDb.collection('tracking_links').find({
    $or: [
      { code: { $in: ['WOW', 'D'] } },
      { name: { $regex: /(wow|khushalbhai)/i } }
    ]
  }).toArray();
  console.log('Oct25 DB tracking_links:', JSON.stringify(trackingLinks, null, 2));

  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
