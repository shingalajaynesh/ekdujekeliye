import mongoose from 'mongoose';

const uri = process.env.PROD_MONGO_URI || process.env.MONGO_URI || 'mongodb+srv://programekdujekeliye_db_user:xSBKESML3bxquG7e@cluster0.dsixmq0.mongodb.net/ekdujekeliye?retryWrites=true&w=majority';

async function run() {
  const conn = await mongoose.createConnection(uri, { family: 4 }).asPromise();
  const octDb = conn.useDb('ekdujekeliye_oct25');
  const allApproved = await octDb.collection('submission').find({ status: 'approved', isDeleted: { $ne: true } }).toArray();

  function extractNumericToken(inquiryId) {
    if (!inquiryId) return 0;
    const match = String(inquiryId).match(/(\d+)$/);
    return match ? parseInt(match[1], 10) : 0;
  }

  const tiers = [
    { id: 'vvip', prefix: 'VVIP', filter: (s) => (s.inquiryId && s.inquiryId.includes('VVIP')) || s.zoneId === 'zone-vvip-guest' || s.freeSeatType === 'VVIP' },
    { id: 'pure-love', prefix: 'PL', filter: (s) => (s.inquiryId && s.inquiryId.includes('-PL-')) || s.zoneId === 'zone-pure-love' || s.selectedZoneId === 'zone-pure-love' },
    { id: 'forever-love', prefix: 'FL', filter: (s) => (s.inquiryId && s.inquiryId.includes('-FL-')) || s.zoneId === 'zone-forever-love' || s.selectedZoneId === 'zone-forever-love' },
    { id: 'beloved', prefix: 'BL', filter: (s) => (s.inquiryId && s.inquiryId.includes('-BL-')) || s.zoneId === 'zone-beloved' || s.selectedZoneId === 'zone-beloved' },
    { id: 'heartbeat', prefix: 'HB', filter: (s) => (s.inquiryId && s.inquiryId.includes('-HB-')) || s.zoneId === 'zone-heartbeat' || s.selectedZoneId === 'zone-heartbeat' },
    { id: 'warm-hug', prefix: 'WH', filter: (s) => (s.inquiryId && s.inquiryId.includes('-WH-')) || s.zoneId === 'zone-warm-hug' || s.selectedZoneId === 'zone-warm-hug' }
  ];

  const assignedSet = new Set();
  for (const tier of tiers) {
    const matched = allApproved.filter(s => {
      if (assignedSet.has(s._id.toString())) return false;
      if (tier.filter(s)) {
        assignedSet.add(s._id.toString());
        return true;
      }
      return false;
    });
    matched.sort((a, b) => extractNumericToken(a.inquiryId) - extractNumericToken(b.inquiryId));
    console.log(tier.prefix, ': current count =', matched.length, 'tokens from', matched[0]?.inquiryId, 'to', matched[matched.length - 1]?.inquiryId);
  }
  const leftovers = allApproved.filter(s => !assignedSet.has(s._id.toString()));
  console.log('Leftovers:', leftovers.length);
  await conn.close();
}

run().catch(console.error);
