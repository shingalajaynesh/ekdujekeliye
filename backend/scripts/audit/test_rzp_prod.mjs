import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');
import fs from 'fs';
import path from 'path';
import Razorpay from 'razorpay';

const envProdPath = path.resolve('backend', '.env.production');
const envContent = fs.readFileSync(envProdPath, 'utf-8');
const envMap = {};
envContent.split('\n').forEach(line => {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
    const idx = trimmed.indexOf('=');
    const key = trimmed.substring(0, idx).trim();
    const val = trimmed.substring(idx + 1).trim();
    envMap[key] = val;
  }
});

const keyId = envMap['OCT25_RAZORPAY_KEY_ID'] || envMap['RAZORPAY_KEY_ID'];
const keySecret = envMap['OCT25_RAZORPAY_KEY_SECRET'] || envMap['RAZORPAY_KEY_SECRET'];

console.log('Connecting to Razorpay with keyId prefix:', keyId ? keyId.substring(0, 8) : 'NONE');
const rzp = new Razorpay({ key_id: keyId, key_secret: keySecret });

try {
  const recent = await rzp.payments.all({ count: 50 });
  console.log(`Successfully fetched ${recent.items.length} payments from Razorpay API!`);

  // Check 824
  const found824 = recent.items.filter(p =>
    p.contact?.includes('9081192800') ||
    JSON.stringify(p.notes || {}).includes('EKDL-HB-0824')
  );
  console.log('Found 824 in Razorpay payments:', found824.length > 0 ? found824[0] : 'Not found');

  // Also check 825
  const found825 = recent.items.filter(p =>
    p.contact?.includes('9737460210') ||
    JSON.stringify(p.notes || {}).includes('EKDL-HB-0825')
  );
  console.log('Found 825 in Razorpay payments:', found825.length > 0 ? found825[0] : 'Not found');

  // Print top 3 payments
  recent.items.slice(0, 3).forEach(p => {
    console.log(`ID: ${p.id} | Amount: ₹${p.amount / 100} | Status: ${p.status} | Contact: ${p.contact} | Date: ${new Date(p.created_at * 1000).toISOString()}`);
  });
} catch (err) {
  console.error('Razorpay API error:', err.message);
}
