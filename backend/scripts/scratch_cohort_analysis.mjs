import mongoose from 'mongoose';

const uri = process.env.PROD_MONGO_URI || process.env.MONGO_URI || 'mongodb+srv://programekdujekeliye_db_user:xSBKESML3bxquG7e@cluster0.dsixmq0.mongodb.net/ekdujekeliye?retryWrites=true&w=majority';

async function run() {
  const conn = await mongoose.createConnection(uri, { family: 4 }).asPromise();
  const octDb = conn.useDb('ekdujekeliye_oct25');

  const allApproved = await octDb.collection('submission').find({
    status: 'approved',
    isDeleted: { $ne: true }
  }).toArray();

  function extractNumericToken(inquiryId) {
    if (!inquiryId) return 0;
    const match = String(inquiryId).match(/(\d+)$/);
    return match ? parseInt(match[1], 10) : 0;
  }

  const tiers = [
    { id: 'vvip', code: 'VVIP', filter: (s) => (s.inquiryId && s.inquiryId.includes('VVIP')) || s.zoneId === 'zone-vvip-guest' || s.freeSeatType === 'VVIP' },
    { id: 'pure-love', code: 'PL', filter: (s) => (s.inquiryId && s.inquiryId.includes('-PL-')) || s.zoneId === 'zone-pure-love' || s.selectedZoneId === 'zone-pure-love' },
    { id: 'forever-love', code: 'FL', filter: (s) => (s.inquiryId && s.inquiryId.includes('-FL-')) || s.zoneId === 'zone-forever-love' || s.selectedZoneId === 'zone-forever-love' },
    { id: 'beloved', code: 'BL', filter: (s) => (s.inquiryId && s.inquiryId.includes('-BL-')) || s.zoneId === 'zone-beloved' || s.selectedZoneId === 'zone-beloved' },
    { id: 'heartbeat', code: 'HB', filter: (s) => (s.inquiryId && s.inquiryId.includes('-HB-')) || s.zoneId === 'zone-heartbeat' || s.selectedZoneId === 'zone-heartbeat' },
    { id: 'warm-hug', code: 'WH', filter: (s) => (s.inquiryId && s.inquiryId.includes('-WH-')) || s.zoneId === 'zone-warm-hug' || s.selectedZoneId === 'zone-warm-hug' }
  ];

  const assignedSet = new Set();
  const tierMap = {};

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
    tierMap[tier.code] = matched;
  }

  console.log('--- COHORT MAPPING PREVIEW ---');
  
  // Cohort 1: PL 1-150
  const pl1 = tierMap['PL'].slice(0, 150);
  // Cohort 2: PL 151-360 (or end)
  const pl2_strict = tierMap['PL'].slice(150, 360);
  const pl2_all = tierMap['PL'].slice(150);

  console.log(`PL Total: ${tierMap['PL'].length}`);
  console.log(`  Cohort 1 (PL 1-150): ${pl1.length} attendees (Sr 1 token: ${pl1[0]?.inquiryId} to Sr 150 token: ${pl1[pl1.length-1]?.inquiryId})`);
  console.log(`  Cohort 2 (PL 151-360): ${pl2_strict.length} attendees (Sr 151 token: ${pl2_strict[0]?.inquiryId} to Sr 360 token: ${pl2_strict[pl2_strict.length-1]?.inquiryId})`);
  console.log(`  Cohort 2 remaining beyond 360: ${pl2_all.length - pl2_strict.length} attendees (from Sr 361 to Sr ${tierMap['PL'].length})`);

  // Cohort 3: FL 1-218
  const fl = tierMap['FL'];
  console.log(`\nFL Total: ${fl.length}`);
  console.log(`  Cohort 3 (FL 1-218): ${fl.length} attendees (Sr 1 token: ${fl[0]?.inquiryId} to Sr ${fl.length} token: ${fl[fl.length-1]?.inquiryId})`);

  // Cohort 4: BL 1-229
  const bl = tierMap['BL'];
  console.log(`\nBL Total: ${bl.length}`);
  console.log(`  Cohort 4 (BL 1-229): ${bl.length} attendees (Sr 1 token: ${bl[0]?.inquiryId} to Sr ${bl.length} token: ${bl[bl.length-1]?.inquiryId})`);

  // Cohort 5 & 6: HB
  const hb1 = tierMap['HB'].slice(0, 380);
  const hb2_strict = tierMap['HB'].slice(380, 765);
  const hb2_all = tierMap['HB'].slice(380);
  console.log(`\nHB Total: ${tierMap['HB'].length}`);
  console.log(`  Cohort 5 (HB 1-380): ${hb1.length} attendees (Sr 1 token: ${hb1[0]?.inquiryId} to Sr 380 token: ${hb1[hb1.length-1]?.inquiryId})`);
  console.log(`  Cohort 6 (HB 381-765): ${hb2_strict.length} attendees (Sr 381 token: ${hb2_strict[0]?.inquiryId} to Sr 765 token: ${hb2_strict[hb2_strict.length-1]?.inquiryId})`);
  console.log(`  Cohort 6 remaining beyond 765: ${hb2_all.length - hb2_strict.length} attendees (from Sr 766 to Sr ${tierMap['HB'].length})`);

  // Cohort 7 & 8: WH
  const wh1 = tierMap['WH'].slice(0, 460);
  const wh2_strict = tierMap['WH'].slice(460, 924);
  const wh2_all = tierMap['WH'].slice(460);
  console.log(`\nWH Total: ${tierMap['WH'].length}`);
  console.log(`  Cohort 7 (WH 1-460): ${wh1.length} attendees (Sr 1 token: ${wh1[0]?.inquiryId} to Sr 460 token: ${wh1[wh1.length-1]?.inquiryId})`);
  console.log(`  Cohort 8 (WH 461-924): ${wh2_strict.length} attendees (Sr 461 token: ${wh2_strict[0]?.inquiryId} to Sr 924 token: ${wh2_strict[wh2_strict.length-1]?.inquiryId})`);
  console.log(`  Cohort 8 remaining beyond 924: ${wh2_all.length - wh2_strict.length} attendees (from Sr 925 to Sr ${tierMap['WH'].length})`);

  // VVIP
  const vvip = tierMap['VVIP'];
  console.log(`\nVVIP Total: ${vvip.length} attendees (Tokens: ${vvip[0]?.inquiryId} to ${vvip[vvip.length-1]?.inquiryId})`);

  await conn.close();
}

run().catch(console.error);
