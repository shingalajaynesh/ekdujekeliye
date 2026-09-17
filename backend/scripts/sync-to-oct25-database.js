import mongoose from 'mongoose';
import { Event } from '../src/models/Event.js';
import { PromoCode } from '../src/models/PromoCode.js';

const PROD_MONGO_URI = process.env.PROD_MONGO_URI || 
  'mongodb+srv://programekdujekeliye_db_user:xSBKESML3bxquG7e@cluster0.dsixmq0.mongodb.net/ekdujekeliye?retryWrites=true&w=majority';

async function syncToOct25Database() {
  console.log('====================================================');
  console.log('SYNCING EVENT DATA TO DEDICATED DATABASE: ekdujekeliye_oct25');
  console.log('====================================================');

  await mongoose.connect(PROD_MONGO_URI);
  console.log('Connected to MongoDB cluster.');

  // Fetch the complete 25 Oct event from primary ekdujekeliye database
  const megaEvent = await Event.findOne({ slug: 'couple-seminar-25-october-2026' }).lean();
  if (!megaEvent) {
    console.error('Mega event not found in primary db');
    process.exit(1);
  }

  // Connect to dedicated ekdujekeliye_oct25 database
  const octDb = mongoose.connection.useDb('ekdujekeliye_oct25');
  const octEventCol = octDb.collection('program');
  const octPromoCol = octDb.collection('promo_codes');

  // Clean _id to prevent duplicate key error on upsert
  const { _id, ...eventData } = megaEvent;
  eventData.targetDatabase = 'ekdujekeliye_oct25';

  // Upsert into ekdujekeliye_oct25
  await octEventCol.updateOne(
    { slug: 'couple-seminar-25-october-2026' },
    { $set: eventData },
    { upsert: true }
  );
  console.log('✓ Successfully transferred & synced Mega Event into ekdujekeliye_oct25.program');

  // Also sync promo codes into ekdujekeliye_oct25
  const promos = await PromoCode.find({}).lean();
  for (const p of promos) {
    const { _id: pId, ...promoData } = p;
    await octPromoCol.updateOne(
      { code: promoData.code },
      { $set: promoData },
      { upsert: true }
    );
  }
  console.log(`✓ Successfully synced ${promos.length} promo codes into ekdujekeliye_oct25.promo_codes`);

  // Verify
  const verifiedEvent = await octEventCol.findOne({ slug: 'couple-seminar-25-october-2026' });
  console.log('\nVerified Event in ekdujekeliye_oct25:');
  console.log({
    id: verifiedEvent.id,
    slug: verifiedEvent.slug,
    name: verifiedEvent.name,
    speakerName: verifiedEvent.speakerName,
    contactPhone: verifiedEvent.contactPhone,
    targetDatabase: verifiedEvent.targetDatabase,
    zonesCount: verifiedEvent.zones?.length,
    status: verifiedEvent.status
  });

  await mongoose.disconnect();
  console.log('\nDatabase sync complete. Disconnected.');
}

syncToOct25Database().catch(err => {
  console.error('Sync failed:', err);
  process.exit(1);
});
