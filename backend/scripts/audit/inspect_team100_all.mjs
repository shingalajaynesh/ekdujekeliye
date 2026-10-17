import fs from 'fs';
import path from 'path';

const scratchDir = 'C:/Users/jayne/.gemini/antigravity-ide/brain/fae68bfd-41fc-47bb-acc2-5077d92e773e/scratch';
const rawDb = JSON.parse(fs.readFileSync(path.join(scratchDir, 'raw_db_dump.json'), 'utf-8'));
const subs = rawDb.submissions;
const payments = rawDb.payments;

const pMap = new Map();
payments.forEach(p => {
  if (p.inquiryId) pMap.set(p.inquiryId, p);
  if (p.paymentId) pMap.set(p.paymentId, p);
});

console.log('=== ALL 25 SUBMISSIONS WITH TEAM100 FIELDS ===');
const team100Subs = subs.filter(s => s.team100MemberId || s.team100MemberName || s.team100ReferralCode);
team100Subs.forEach((s, idx) => {
  const p = pMap.get(s.inquiryId);
  console.log(`[#${idx+1}] Inq: ${s.inquiryId} | Pass: ${s.passId || s.ticketNumber || 'NONE'} | Status: ${s.status}`);
  console.log(`     Couple: ${s.husband?.name} & ${s.wife?.name} | Phone: ${s.phoneNumber}`);
  console.log(`     RefCode: ${s.team100ReferralCode} | MemberName: ${s.team100MemberName} | MemberId: ${s.team100MemberId}`);
  console.log(`     PayMode: ${s.paymentMode} | Provider: ${s.payment?.provider} | InDB Payment: ${p ? p.provider + ' / ' + p.paymentId + ' / amt: ' + p.amount : 'NONE'}`);
  console.log('---');
});
