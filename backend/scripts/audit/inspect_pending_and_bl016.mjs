import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

const candidatePaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), 'backend', '.env')
];
for (const envPath of candidatePaths) {
  if (fs.existsSync(envPath)) {
    fs.readFileSync(envPath, 'utf-8').split('\n').forEach((line) => {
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

const mongoUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
const conn = await mongoose.createConnection(mongoUri, { family: 4 }).asPromise();
const octDb = conn.useDb('ekdujekeliye_oct25');

// 1. Check EKDL-BL-016
const bl016 = await octDb.collection('submission').findOne({ inquiryId: 'EKDL-BL-016' });
console.log('=== EKDL-BL-016 DETAILS ===');
console.log(JSON.stringify(bl016, null, 2));

// 2. Load statements.json
const statementsPath = path.resolve('C:\\Users\\jayne\\.gemini\\antigravity-ide\\brain\\58d4ac0c-fe72-4e1b-8520-71be6430cf86\\scratch\\statements.json');
const statementsData = JSON.parse(fs.readFileSync(statementsPath, 'utf-8'));
const statementCredits = statementsData.transactions.filter((t) => t.is_credit && [999, 1499, 1500, 2999, 3000, 3499, 3500, 4999].includes(Math.round(t.amount)));

console.log(`\nFiltered Statement Credits matching seminar tier prices: ${statementCredits.length}`);

// 3. Load all pending registrations
const pendingSubs = await octDb.collection('submission').find({ status: 'pending' }).toArray();
console.log(`Total Pending Submissions in oct25: ${pendingSubs.length}`);

// Check all pending registrations against all seminar statement credits
const matches = [];

for (const sub of pendingSubs) {
  const hName = (sub.husbandName || '').toLowerCase();
  const wName = (sub.wifeName || '').toLowerCase();
  const surname = (sub.surname || '').toLowerCase();
  const phone = (sub.phoneNumber || '').slice(-10);
  const price = sub.zonePrice || sub.payment?.amount || 0;

  for (const sc of statementCredits) {
    const pName = (sc.payer_name || '').toLowerCase();
    const narration = (sc.particulars || sc.full_narration || '').toLowerCase();
    const scAmt = Math.round(sc.amount);

    let isMatch = false;
    let reasons = [];

    // Amount match
    const amtMatches = Math.abs(scAmt - price) <= 1 || (price === 0 && scAmt > 0);

    // Name match
    if (surname && surname.length > 2 && narration.includes(surname)) {
      isMatch = true;
      reasons.push(`Surname '${surname}' in narration`);
    }
    if (hName && hName.length > 3 && (narration.includes(hName) || pName.includes(hName))) {
      isMatch = true;
      reasons.push(`Husband name '${hName}' in narration`);
    }
    if (wName && wName.length > 3 && (narration.includes(wName) || pName.includes(wName))) {
      isMatch = true;
      reasons.push(`Wife name '${wName}' in narration`);
    }
    if (phone && phone.length === 10 && narration.includes(phone)) {
      isMatch = true;
      reasons.push(`Phone '${phone}' in narration`);
    }

    if (isMatch && amtMatches) {
      matches.push({
        inquiryId: sub.inquiryId,
        names: `${sub.husbandName} & ${sub.wifeName} ${sub.surname || ''}`,
        phone: sub.phoneNumber,
        zoneName: sub.zoneName,
        expectedPrice: price,
        matchedCredit: {
          source: sc.source,
          date: sc.date,
          amount: sc.amount,
          utr: sc.utr,
          payer: sc.payer_name,
          narration: sc.particulars || sc.full_narration
        },
        reasons
      });
    }
  }
}

console.log(`\n=== POTENTIAL MATCHES FOUND FOR PENDING REGISTRATIONS: ${matches.length} ===`);
for (const m of matches) {
  console.log(`👉 ${m.inquiryId} | ${m.names} (${m.phone}) | Expected: ₹${m.expectedPrice}`);
  console.log(`   Matched Statement Credit: ₹${m.matchedCredit.amount} on ${m.matchedCredit.date} | UTR: ${m.matchedCredit.utr} | Payer: ${m.matchedCredit.payer}`);
  console.log(`   Reasons: ${m.reasons.join(', ')}`);
  console.log(`   Narration: ${m.matchedCredit.narration}\n`);
}

// Also check all unclaimed credits
console.log('=== ALL UNCLAIMED SEMINAR-TIER STATEMENT CREDITS (₹999, ₹1499, ₹2999, ₹3499, ₹4999) ===');
const claimedUtrs = new Set(
  (await octDb.collection('submission').find({ 'payment.utr': { $exists: true, $ne: null } }).toArray())
    .map(s => s.payment.utr)
);

const unclaimed = statementCredits.filter(sc => sc.utr && !claimedUtrs.has(sc.utr));
console.log(`Total unclaimed: ${unclaimed.length}`);
for (const u of unclaimed) {
  console.log(`- Date: ${u.date} | ₹${u.amount} | UTR: ${u.utr} | Payer: ${u.payer_name} | Source: ${u.source}`);
  console.log(`  Narration: ${u.particulars || u.full_narration}`);
}

await conn.close();
