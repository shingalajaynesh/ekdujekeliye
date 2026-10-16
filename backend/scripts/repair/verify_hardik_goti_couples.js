import mongoose from 'mongoose';
import fs from 'fs';
import { Team100Member } from '../../src/models/Team100Member.js';
import { resolveModelsForEvent } from '../../src/db/megaEventDb.js';

const envPath = fs.existsSync('backend/.env') ? 'backend/.env' : (fs.existsSync('.env') ? '.env' : '../backend/.env');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf-8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      const key = trimmed.slice(0, idx).trim();
      const val = trimmed.slice(idx + 1).trim();
      process.env[key] = val;
    }
  }
}

async function run() {
  const uri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
  await mongoose.connect(uri);

  const member = await Team100Member.findOne({ referralCode: 'HARDIK' }).lean();
  console.log('Ambassador:', member.name, '| Referral Code:', member.referralCode);

  const { Registration: TargetReg } = resolveModelsForEvent(member.programId);
  const codeList = (member.promoCodes || []).map(p => p.code).filter(Boolean);

  const memberOr = [
    { team100MemberId: member._id },
    { team100ReferralCode: member.referralCode },
    ...(codeList.length > 0 ? [{ 'promoCode.code': { $in: codeList } }] : [])
  ];

  const regs = await TargetReg.find({
    isDeleted: { $ne: true },
    $or: memberOr
  }).sort({ createdAt: -1 }).lean();

  console.log(`\nFound ${regs.length} registrations linked to Hardik Goti:`);
  let totalRevenue = 0;
  for (const [i, r] of regs.entries()) {
    const amount = r.payment?.amount || r.zonePrice || 0;
    totalRevenue += amount;
    console.log(`  #${i + 1} | ${r.inquiryId} | ${r.husbandName} & ${r.wifeName} ${r.surname} | ${r.phoneNumber} | ₹${amount} | ${r.zoneName} | ${r.status}`);
  }

  console.log(`\nTotal Revenue: ₹${totalRevenue}`);
  console.log(`Quota: 50 | Confirmed: ${regs.length} | Remaining: ${50 - regs.length} | Progress: ${(regs.length / 50) * 100}%`);

  await mongoose.disconnect();
}

run().catch(console.error);
