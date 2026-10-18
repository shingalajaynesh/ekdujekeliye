import fs from 'fs';
import mongoose from 'mongoose';

async function fetchTeam100ScoreboardCouples() {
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

  const members = await octDb.collection('team100_members').find({ status: 'ACTIVE' }).toArray();
  console.log('Active Team 100 members:', members.map(m => ({ id: m._id, name: m.name, referralCode: m.referralCode })));

  const memberByIdMap = new Map();
  const memberByRefCodeMap = new Map();
  const memberByPromoCodeMap = new Map();

  for (const m of members) {
    const mId = String(m._id);
    memberByIdMap.set(mId, m);
    if (m.referralCode) memberByRefCodeMap.set(String(m.referralCode).toUpperCase(), mId);
    if (Array.isArray(m.promoCodes)) {
      for (const p of m.promoCodes) {
        if (p.code) memberByPromoCodeMap.set(String(p.code).toUpperCase(), mId);
      }
    }
  }

  // Also check promo_codes collection
  const promoDocs = await octDb.collection('promo_codes').find().toArray();
  for (const p of promoDocs) {
    if (p.code && p.allocatedTo) {
      const matchedM = members.find(m => m.name && p.allocatedTo.includes(m.name));
      if (matchedM) {
        memberByPromoCodeMap.set(String(p.code).toUpperCase(), String(matchedM._id));
      }
    }
  }

  console.log('Member Promo Codes mapped:', Array.from(memberByPromoCodeMap.entries()));

  const query = {
    isDeleted: { $ne: true },
    $or: [
      { team100MemberId: { $in: Array.from(memberByIdMap.keys()) } },
      { team100ReferralCode: { $in: Array.from(memberByRefCodeMap.keys()) } },
      { 'promoCode.code': { $in: Array.from(memberByPromoCodeMap.keys()) } }
    ]
  };

  const regDocs = await octDb.collection('submission').find(query).toArray();
  console.log(`\n=== TOTAL REGISTRATIONS MATCHING SCOREBOARD QUERY: ${regDocs.length} ===`);

  let hardikCount = 0;
  let yarituCount = 0;

  regDocs.forEach((r, idx) => {
    const mId = (r.team100MemberId && memberByIdMap.has(String(r.team100MemberId)))
      ? String(r.team100MemberId)
      : (r.team100ReferralCode && memberByRefCodeMap.has(String(r.team100ReferralCode).toUpperCase()))
        ? memberByRefCodeMap.get(String(r.team100ReferralCode).toUpperCase())
        : (r.promoCode?.code && memberByPromoCodeMap.has(String(r.promoCode.code).toUpperCase()))
          ? memberByPromoCodeMap.get(String(r.promoCode.code).toUpperCase())
          : null;

    const m = memberByIdMap.get(mId);
    if (m?.name?.includes('Hardik')) hardikCount++;
    if (m?.name?.includes('YARITU')) yarituCount++;

    console.log(`[#${idx + 1}] Inquiry: ${r.inquiryId} | Ambassador: ${m?.name} | Tier: ${r.zoneName} (${r.zonePrice}) | Paid: ${r.payment?.amount} | Status: ${r.status} | PayStatus: ${r.payment?.status} | Promo: ${r.promoCode?.code} | Ref: ${r.team100ReferralCode} | Couple: ${r.husbandName} & ${r.wifeName}`);
  });

  console.log(`\nSummary: Hardik Goti = ${hardikCount} | YARITU = ${yarituCount} | Total = ${hardikCount + yarituCount}`);

  await mongoose.disconnect();
}

fetchTeam100ScoreboardCouples().catch(console.error);
