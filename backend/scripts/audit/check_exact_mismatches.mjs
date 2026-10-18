import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// Load .env
const candidatePaths = [path.resolve('.env'), path.resolve('backend', '.env')];
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    fs.readFileSync(envPath, 'utf-8').split('\n').forEach(line => {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
        const idx = trimmed.indexOf('=');
        const key = trimmed.substring(0, idx).trim();
        const val = trimmed.substring(idx + 1).trim();
        if (!process.env[key]) process.env[key] = val;
      }
    });
    break;
  }
}

const baseUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
const conn = await mongoose.createConnection(baseUri, { family: 4 }).asPromise();
const octDb = conn.useDb('ekdujekeliye_oct25');

// 1. Upgrades
const upgradedSubs = await octDb.collection('submission').find({
  status: 'approved',
  upgradeHistory: { $exists: true, $ne: [] }
}).toArray();

console.log('=== ALL 12 UPGRADES ===');
for (const s of upgradedSubs) {
  console.log(`\nInquiry: ${s.inquiryId} | ${s.husbandName} & ${s.wifeName} | Phone: ${s.phoneNumber}`);
  console.log(`Current Zone: ${s.zoneName} (Price: ${s.zonePrice}) | Paid Amount: ${s.payment?.amount} | Provider: ${s.payment?.provider}`);
  for (const u of s.upgradeHistory) {
    console.log(`  Upgrade: ${u.fromZoneName} (${u.previousAmount}) -> ${u.toZoneName} (${u.newAmount}) | Delta: ${u.deltaAmount}`);
    console.log(`  Upgrade Pmt: provider=${u.provider}, paymentId=${u.paymentId}, orderId=${u.orderId}, adminId=${u.adminId}, notes=${u.adminNotes}`);
  }
}

// 2. Amount Mismatches (Zone Price != Payment Amount)
const allApproved = await octDb.collection('submission').find({ status: 'approved' }).toArray();
const amountMismatches = [];
const nonTeam100Cash = [];
const missingUtrOrPayId = [];
const zeroOrFree = [];

allApproved.forEach(s => {
  const zonePrice = s.zonePrice;
  const paidAmount = s.payment?.amount;
  const promoDiscount = s.promoCode?.discountAmount || 0;
  const expectedAmount = zonePrice ? (zonePrice - promoDiscount) : 999;

  if (paidAmount !== expectedAmount) {
    amountMismatches.push({
      inquiryId: s.inquiryId,
      couple: `${s.husbandName} & ${s.wifeName}`,
      phone: s.phoneNumber,
      zoneName: s.zoneName,
      zonePrice,
      promoDiscount,
      expectedAmount,
      paidAmount,
      provider: s.payment?.provider,
      utr: s.payment?.utr || s.payment?.paymentId,
      upgradeCount: s.upgradeHistory?.length || 0
    });
  }

  if (s.payment?.provider === 'cash') {
    if (!s.team100MemberId && !s.team100ReferralCode && !s.team100MemberName) {
      nonTeam100Cash.push({
        inquiryId: s.inquiryId,
        couple: `${s.husbandName} & ${s.wifeName}`,
        phone: s.phoneNumber,
        zoneName: s.zoneName,
        paidAmount,
        provider: 'cash'
      });
    }
  }

  if (!s.payment?.utr && !s.payment?.paymentId && !s.payment?.razorpayPaymentId) {
    missingUtrOrPayId.push({
      inquiryId: s.inquiryId,
      couple: `${s.husbandName} & ${s.wifeName}`,
      phone: s.phoneNumber,
      provider: s.payment?.provider,
      paidAmount
    });
  }

  if (paidAmount === 0 || s.isVip || s.payment?.provider === 'free') {
    zeroOrFree.push({
      inquiryId: s.inquiryId,
      couple: `${s.husbandName} & ${s.wifeName}`,
      phone: s.phoneNumber,
      isVip: s.isVip,
      provider: s.payment?.provider,
      paidAmount
    });
  }
});

console.log(`\n=== AMOUNT MISMATCHES (Total: ${amountMismatches.length}) ===`);
amountMismatches.forEach(m => {
  console.log(`Inquiry: ${m.inquiryId} | Zone: ${m.zoneName} (${m.zonePrice}) | Expected: ${m.expectedAmount} | Paid: ${m.paidAmount} | Provider: ${m.provider} | Upgrades: ${m.upgradeCount} | UTR: ${m.utr} | Phone: ${m.phone} | Couple: ${m.couple}`);
});

console.log(`\n=== CASH WITHOUT TEAM100 (Total: ${nonTeam100Cash.length}) ===`);
nonTeam100Cash.forEach(c => {
  console.log(`Inquiry: ${c.inquiryId} | Paid: ${c.paidAmount} | Phone: ${c.phone} | Couple: ${c.couple}`);
});

console.log(`\n=== MISSING UTR / PAYMENT ID (Total: ${missingUtrOrPayId.length}) ===`);
missingUtrOrPayId.forEach(m => {
  console.log(`Inquiry: ${m.inquiryId} | Provider: ${m.provider} | Paid: ${m.paidAmount} | Phone: ${m.phone} | Couple: ${m.couple}`);
});

console.log(`\n=== ZERO AMOUNT / FREE / VIP (Total: ${zeroOrFree.length}) ===`);
zeroOrFree.forEach(z => {
  console.log(`Inquiry: ${z.inquiryId} | VIP: ${z.isVip} | Provider: ${z.provider} | Paid: ${z.paidAmount} | Phone: ${z.phone} | Couple: ${z.couple}`);
});

await conn.close();
