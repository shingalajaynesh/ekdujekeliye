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

const stmtsData = JSON.parse(fs.readFileSync('C:/Users/jayne/.gemini/antigravity-ide/brain/58d4ac0c-fe72-4e1b-8520-71be6430cf86/scratch/statements.json', 'utf-8'));
const credits = stmtsData.transactions.filter(t => t.is_credit);

const pendingRegs = await octDb.collection('submission').find({ status: 'pending' }).toArray();
console.log(`Total Pending Registrations in oct25: ${pendingRegs.length}`);

const matchesFound = [];

for (const reg of pendingRegs) {
  const regPhones = [reg.phoneNumber, reg.husband?.phone, reg.wife?.phone].filter(Boolean);
  const husbandName = (reg.husbandName || '').toLowerCase().trim();
  const wifeName = (reg.wifeName || '').toLowerCase().trim();
  const surname = (reg.surname || '').toLowerCase().trim();
  const amount = Number(reg.zonePrice || 0);

  // Check in statements
  for (const c of credits) {
    const part = (c.particulars || '').toLowerCase();
    const raw = (c.raw_line || '').toLowerCase();
    const cAmount = Number(c.amount || 0);

    let matchScore = 0;
    const matchReasons = [];

    // Check phone
    for (const ph of regPhones) {
      const clean = ph.replace(/\D/g, '').slice(-10);
      if (clean && (part.includes(clean) || raw.includes(clean))) {
        matchScore += 5;
        matchReasons.push(`Phone match: ${clean}`);
      }
    }

    // Check names
    if (husbandName && husbandName.length > 3 && (part.includes(husbandName) || raw.includes(husbandName))) {
      matchScore += 2;
      matchReasons.push(`Husband name: ${husbandName}`);
    }
    if (wifeName && wifeName.length > 3 && (part.includes(wifeName) || raw.includes(wifeName))) {
      matchScore += 2;
      matchReasons.push(`Wife name: ${wifeName}`);
    }
    if (surname && surname.length > 3 && (part.includes(surname) || raw.includes(surname))) {
      matchScore += 2;
      matchReasons.push(`Surname: ${surname}`);
    }

    // Check amount
    if (Math.abs(cAmount - amount) <= 1) {
      if (matchScore > 0) {
        matchScore += 3;
        matchReasons.push(`Amount match: ₹${cAmount}`);
      }
    }

    if (matchScore >= 4) {
      matchesFound.push({
        inquiryId: reg.inquiryId,
        couple: `${reg.husbandName} & ${reg.wifeName} ${reg.surname}`,
        phones: regPhones,
        tier: reg.zoneName,
        expectedAmount: amount,
        statementCredit: {
          source: c.source,
          date: c.date,
          amount: c.amount,
          utr: c.utr,
          particulars: c.particulars,
          raw_line: c.raw_line
        },
        reasons: matchReasons
      });
    }
  }
}

console.log('--- HIGH CONFIDENCE MATCHES FOR PENDING REGISTRATIONS ---');
console.log(JSON.stringify(matchesFound, null, 2));

await conn.close();
