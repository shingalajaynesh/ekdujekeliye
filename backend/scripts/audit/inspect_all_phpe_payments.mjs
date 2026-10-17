import fs from 'fs';
import path from 'path';

const auditDir = path.resolve('..', 'audit-output', '25-oct-2026');
const rawDb = JSON.parse(fs.readFileSync(path.join(auditDir, 'raw_db_snapshot.json'), 'utf-8'));
const payments = rawDb.payments;
const subs = rawDb.submissions;

const phpe = payments.filter(p => (p.provider === 'phonepe' || p.provider === 'equitas_phonepe_merchant') && p.status === 'captured');
console.log('Total captured PhonePe payments in dump:', phpe.length);

let totalAmt = 0;
phpe.forEach((p, idx) => {
  totalAmt += Number(p.amount || 0);
  const sub = subs.find(s => s.inquiryId === p.inquiryId || s.payment?.paymentId === p.paymentId || s.paymentId === p.paymentId || (p.utr && (s.payment?.utr === p.utr || s.utr === p.utr)));
  console.log(`${idx+1}. Inq: ${p.inquiryId} | PayId: ${p.paymentId} | Amt: ₹${p.amount} | UTR: ${p.utr} | Sub: ${sub ? sub.inquiryId + ' (' + (sub.husband?.name || sub.husbandName) + ')' : 'UNLINKED'}`);
});
console.log('Total PhonePe captured amount: ₹' + totalAmt.toLocaleString('en-IN'));
