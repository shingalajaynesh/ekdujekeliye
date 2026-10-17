import fs from 'fs';
import path from 'path';

const scratchDir = 'C:/Users/jayne/.gemini/antigravity-ide/brain/fae68bfd-41fc-47bb-acc2-5077d92e773e/scratch';
const rawDb = JSON.parse(fs.readFileSync(path.join(scratchDir, 'raw_db_dump.json'), 'utf-8'));
const subs = rawDb.submissions;
const payments = rawDb.payments;

const pInqs = new Set();
payments.forEach(p => {
  if (p.inquiryId) pInqs.add(p.inquiryId);
  if (p.paymentId) pInqs.add(p.paymentId);
});

const withoutPayment = subs.filter(s => !pInqs.has(s.inquiryId) && (!s.payment?.paymentId || !pInqs.has(s.payment.paymentId)));
console.log('Submissions without a matching doc in payments collection:', withoutPayment.length);

const byStatus = {};
withoutPayment.forEach(s => {
  byStatus[s.status] = (byStatus[s.status] || 0) + 1;
});
console.log('Breakdown by status:', byStatus);

console.log('\nList of the withoutPayment submissions:');
withoutPayment.forEach((s, idx) => {
  const isTeam100 = Boolean(s.team100MemberId || s.team100MemberName || s.team100ReferralCode === 'HARDIK');
  console.log(`${idx+1}. Inq: ${s.inquiryId} | Status: ${s.status} | Name: ${s.husband?.name} & ${s.wife?.name} | Phone: ${s.phoneNumber} | Prov: ${s.payment?.provider} | Mode: ${s.paymentMode} | Team100: ${isTeam100 ? s.team100MemberName : 'No'} | Amt: ${s.amount || s.payment?.amount}`);
});
