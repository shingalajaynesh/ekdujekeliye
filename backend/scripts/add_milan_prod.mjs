import dns from 'dns';
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv4first');
}
import mongoose from 'mongoose';

const prodUri = 'mongodb+srv://programekdujekeliye_db_user:xSBKESML3bxquG7e@cluster0.dsixmq0.mongodb.net/ekdujekeliye?retryWrites=true&w=majority';

async function addMilanToProd() {
  const conn = await mongoose.connect(prodUri, { family: 4 });
  console.log('[Prod] Connected to:', conn.connection.name);

  const TrackingLinkSchema = new mongoose.Schema({
    name: { type: String, required: true },
    code: { type: String, required: true, uppercase: true },
    phone: { type: String, default: '' },
    programId: { type: String, default: 'prog-25oct-mega-seminar-2026' },
    programName: { type: String, default: 'Ek Duje Ke Liye - World Record Couple Seminar' },
    targetZoneId: { type: String, default: 'zone-warm-hug' },
    targetZoneName: { type: String, default: 'Warm Hug (વોર્મ હગ પાસ)' },
    targetPrice: { type: Number, default: 1499 },
    allowedTiers: { type: [String], default: [] },
    paymentMode: { type: String, default: 'ONLINE_ONLY' },
    status: { type: String, default: 'ACTIVE' },
    clickCount: { type: Number, default: 0 },
    notes: { type: String, default: '' },
    createdBy: { type: String, default: 'superadmin' }
  }, { collection: 'tracking_links', timestamps: true });

  const ProdTrackingLink = conn.model('TrackingLink', TrackingLinkSchema);

  const linkData = {
    name: 'Milan Ghadiya (Jigraa Event)',
    code: 'MILAN',
    phone: '',
    programId: 'prog-25oct-mega-seminar-2026',
    programName: 'Ek Duje Ke Liye - World Record Couple Seminar',
    targetZoneId: 'zone-warm-hug',
    targetZoneName: 'Warm Hug (વોર્મ હગ પાસ)',
    targetPrice: 1499,
    allowedTiers: [
      'zone-forever-love',
      'zone-beloved',
      'zone-pure-love',
      'zone-warm-hug'
    ],
    paymentMode: 'ONLINE_ONLY',
    status: 'ACTIVE',
    notes: 'Jigraa Event Campaign Link - ₹1,499 to ₹4,999 allowed (₹999 Heartbeat blocked)',
    createdBy: 'superadmin'
  };

  const primaryDoc = await ProdTrackingLink.findOneAndUpdate(
    { code: 'MILAN' },
    { $set: linkData },
    { upsert: true, returnDocument: 'after' }
  );
  console.log('[Prod Primary] Upserted MILAN:\n', JSON.stringify(primaryDoc, null, 2));

  // Sync to ekdujekeliye_oct25
  const octDb = conn.connection.useDb('ekdujekeliye_oct25');
  const OctTrackingLink = octDb.model('TrackingLink', TrackingLinkSchema, 'tracking_links');
  const octDoc = await OctTrackingLink.findOneAndUpdate(
    { code: 'MILAN' },
    { $set: linkData },
    { upsert: true, returnDocument: 'after' }
  );
  console.log('[Prod Oct25] Upserted MILAN:\n', JSON.stringify(octDoc, null, 2));

  await conn.disconnect();
  process.exit(0);
}

addMilanToProd().catch(err => {
  console.error('[Prod Error]:', err);
  process.exit(1);
});
