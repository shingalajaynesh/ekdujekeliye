import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');
import fs from 'fs';
import path from 'path';
import { getRazorpayInstance } from '../../src/integrations/razorpay/razorpay.service.js';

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

const rzp = getRazorpayInstance('prog-25oct-mega-seminar-2026');
const recentPayments = await rzp.payments.all({ count: 50 });

console.log(`Fetched ${recentPayments.items?.length || 0} recent payments from Razorpay:`);
const matches824 = recentPayments.items?.filter(p =>
  p.contact?.includes('9081192800') ||
  p.notes?.inquiryId === 'EKDL-HB-0824' ||
  JSON.stringify(p.notes || {}).includes('EKDL-HB-0824')
);

console.log('Matches for 824 in Razorpay API:');
console.log(matches824);

if (recentPayments.items && recentPayments.items.length > 0) {
  console.log('\nTop 5 most recent Razorpay payments:');
  recentPayments.items.slice(0, 5).forEach(p => {
    console.log(`ID: ${p.id} | Amt: ${p.amount / 100} | Status: ${p.status} | Contact: ${p.contact} | Created: ${new Date(p.created_at * 1000).toISOString()} | Notes:`, p.notes);
  });
}
