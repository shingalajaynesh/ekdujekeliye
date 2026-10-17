import fs from 'fs';
import path from 'path';

const auditDir = path.resolve('..', 'audit-output', '25-oct-2026');
const rawDb = JSON.parse(fs.readFileSync(path.join(auditDir, 'raw_db_snapshot.json'), 'utf-8'));
const payments = rawDb.payments;
const subs = rawDb.submissions;

const unmatched = payments.filter(p => (p.provider === 'phonepe' || p.provider === 'equitas_phonepe_merchant') && (p.inquiryId === 'UNMATCHED' || !p.inquiryId));
console.log('Total unmatched PhonePe docs:', unmatched.length);

unmatched.forEach(p => {
  const pId = p.paymentId;
  const utr = p.utr;
  const subByPId = subs.find(s => s.payment?.paymentId === pId || s.paymentId === pId || s.payment?.utr === utr || s.utr === utr);
  console.log(`Payment: ${pId} | Amt: ₹${p.amount} | Raw Inq: ${p.inquiryId} | Sub found by ID/UTR: ${subByPId ? subByPId.inquiryId + ' (' + subByPId.husband?.name + ')' : 'NONE'}`);
});
