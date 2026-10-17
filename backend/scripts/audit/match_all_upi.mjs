import fs from 'fs';
import path from 'path';

const scratchDir = 'C:/Users/jayne/.gemini/antigravity-ide/brain/fae68bfd-41fc-47bb-acc2-5077d92e773e/scratch';
const rawDb = JSON.parse(fs.readFileSync(path.join(scratchDir, 'raw_db_dump.json'), 'utf-8'));
const stmts = JSON.parse(fs.readFileSync(path.join(scratchDir, 'parsed_statements.json'), 'utf-8'));
const subs = rawDb.submissions;

const upiSubs = subs.filter(s => s.payment?.provider === 'upi' || s.paymentProvider === 'upi' || s.provider === 'upi');
console.log('Total submissions with provider == upi:', upiSubs.length);

const bobCredits = stmts.bob.transactions.filter(t => t.is_credit);
const eqCredits = stmts.equitas.transactions.filter(t => t.is_credit);

let matchedBob = 0;
let matchedEq = 0;
let unmatched = [];

upiSubs.forEach((s, idx) => {
  const utr = String(s.payment?.paymentId || s.payment?.utr || s.utr || '').trim();
  const amt = s.payment?.amount || s.amount;
  const inq = s.inquiryId;
  const name = (s.husband?.name || '') + ' & ' + (s.wife?.name || '');
  
  // Find in BOB
  const inBob = bobCredits.find(t => utr && utr.length >= 8 && t.particulars.includes(utr));
  // Find in Equitas
  const inEq = eqCredits.find(t => utr && utr.length >= 8 && (t.particulars || t.narration || '').includes(utr));
  
  if (inBob) {
    matchedBob++;
    console.log(`[#${idx+1}] Inq: ${inq} | UTR: ${utr} | Amt: ${amt} | Name: ${name} -> MATCHED BOB (${inBob.date})`);
  } else if (inEq) {
    matchedEq++;
    console.log(`[#${idx+1}] Inq: ${inq} | UTR: ${utr} | Amt: ${amt} | Name: ${name} -> MATCHED EQUITAS (${inEq.date})`);
  } else {
    unmatched.push({ inq, utr, amt, name, status: s.status, phone: s.phoneNumber });
    console.log(`[#${idx+1}] Inq: ${inq} | UTR: ${utr} | Amt: ${amt} | Name: ${name} -> NOT IN STATEMENTS! Status: ${s.status}`);
  }
});

console.log(`\nMatched in BOB: ${matchedBob}`);
console.log(`Matched in Equitas: ${matchedEq}`);
console.log(`Unmatched count: ${unmatched.length}`);
console.log('Unmatched items:', JSON.stringify(unmatched, null, 2));
