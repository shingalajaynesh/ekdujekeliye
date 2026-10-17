import fs from 'fs';
import path from 'path';

const scratchDir = 'C:/Users/jayne/.gemini/antigravity-ide/brain/fae68bfd-41fc-47bb-acc2-5077d92e773e/scratch';
const rawDb = JSON.parse(fs.readFileSync(path.join(scratchDir, 'raw_db_dump.json'), 'utf-8'));
const subs = rawDb.submissions;
const payments = rawDb.payments;

console.log('Total submissions loaded:', subs.length);
console.log('Total payments loaded:', payments.length);

// Check all fields related to cash or team100 or tracking
let team100Count = 0;
let explicitCashCount = 0;
let referralCodes = new Set();
let trackingLinks = new Set();

subs.forEach(s => {
  if (s.team100MemberId || s.team100MemberName || s.team100ReferralCode) {
    team100Count++;
  }
  if (s.paymentMode === 'cash' || s.paymentMethod === 'cash' || s.payment?.provider === 'cash') {
    explicitCashCount++;
  }
  if (s.team100ReferralCode) referralCodes.add(s.team100ReferralCode);
  if (s.trackingCode || s.trackingLink) trackingLinks.add(s.trackingCode || s.trackingLink);
});

console.log('Submissions with team100 fields:', team100Count);
console.log('Submissions with explicit cash fields:', explicitCashCount);
console.log('Unique team100ReferralCodes:', Array.from(referralCodes));

// Let's inspect tracking links or tracking codes in submissions
console.log('Unique tracking links count:', trackingLinks.size);

// Let's check status breakdown of all submissions
const statusCount = {};
subs.forEach(s => {
  const st = s.status || 'NO_STATUS';
  statusCount[st] = (statusCount[st] || 0) + 1;
});
console.log('Submission status breakdown:', statusCount);

// Let's check payments provider breakdown
const paymentProviderCount = {};
payments.forEach(p => {
  const pr = p.provider || p.gateway || 'NO_PROVIDER';
  paymentProviderCount[pr] = (paymentProviderCount[pr] || 0) + 1;
});
console.log('Payment provider breakdown:', paymentProviderCount);
