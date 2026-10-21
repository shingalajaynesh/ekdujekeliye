import fs from 'fs';
import mongoose from 'mongoose';

const TEAM100_EXCLUDED_INQUIRY_IDS = new Set([
  'EKDL-HB-0512', 'EKDL-HB-0515', 'EKDL-HB-0517', 'EKDL-HB-0518',
  'EKDL-HB-0519', 'EKDL-HB-0524', 'EKDL-HB-0525', 'EKDL-HB-0528',
  'EKDL-HB-0530', 'EKDL-HB-0531', 'EKDL-HB-0532', 'EKDL-HB-0533',
  'EKDL-HB-0534', 'EKDL-HB-0535', 'EKDL-HB-0539', 'EKDL-HB-0576',
  'EKDL-HB-0786', 'EKDL-HB-0804', 'EKDL-HB-0821', 'EKDL-HB-0824',
  'EKDL-HB-0825'
]);

async function checkAll() {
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

  // Find all approved, non-Team100 records
  const subs = await octDb.collection('submission').find({
    status: 'approved',
    inquiryId: { $nin: Array.from(TEAM100_EXCLUDED_INQUIRY_IDS) }
  }).toArray();

  console.log(`Total approved online submissions: ${subs.length}`);

  const mismatched = [];

  for (const s of subs) {
    const paidAmount = s.payment?.amount;
    const tierPrice = s.zonePrice;
    const invoiceGross = s.invoice?.grossAmount;
    const hasUpgrade = (s.upgradeHistory && s.upgradeHistory.length > 0) || s.previousInquiryId;

    if (paidAmount !== tierPrice || (invoiceGross && invoiceGross !== tierPrice) || hasUpgrade) {
      mismatched.push({
        inquiryId: s.inquiryId,
        couple: `${s.husbandName || ''} & ${s.wifeName || ''}`.trim(),
        phone: s.phoneNumber,
        tier: s.zoneName,
        tierPrice: tierPrice,
        paidAmount: paidAmount,
        invoiceGross: invoiceGross,
        hasUpgrade: Boolean(hasUpgrade),
        prevInquiryId: s.previousInquiryId,
        upgradeHistory: s.upgradeHistory
      });
    }
  }

  console.log(`Total records where paidAmount !== tierPrice OR has upgrade: ${mismatched.length}`);
  console.log('\n--- ALL MISMATCHED / UPGRADED RECORDS ---');
  mismatched.forEach((m, idx) => {
    console.log(`${idx + 1}. ${m.inquiryId} | Tier: ${m.tier} (Price: ₹${m.tierPrice}) | Sub Paid: ₹${m.paidAmount} | Invoice Gross: ₹${m.invoiceGross} | Prev: ${m.prevInquiryId || 'None'} | Upgrades: ${m.upgradeHistory?.length || 0}`);
  });

  await mongoose.disconnect();
}

checkAll().catch(console.error);
