import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');
import fs from 'fs';
import path from 'path';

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

const baseUrl = envMap['PHONEPE_BASE_URL'] || 'https://prod.trueupi.me';
const apiKey = envMap['PHONEPE_API_KEY'];
const phone = envMap['PHONEPE_PHONE'] || '9924904555';
const merchantId = envMap['PHONEPE_MERCHANT_ID'] || 'M23S03VHZSCXE';

console.log('Testing PhonePe gateway:', baseUrl);
console.log('Phone:', phone, '| Merchant:', merchantId, '| ApiKey prefix:', apiKey ? apiKey.substring(0, 8) : 'NONE');

try {
  const res = await fetch(`${baseUrl}/api/v1/transactions`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      phoneNumber: phone,
      merchantId: merchantId,
      size: 50
    })
  });
  console.log('Response status:', res.status);
  const data = await res.json();
  const txs = Array.isArray(data) ? data : (data?.transactions || []);
  console.log(`Fetched ${txs.length} transactions from PhonePe TrueUPI!`);
  if (txs.length > 0) {
    console.log('Top 3 PhonePe transactions:');
    txs.slice(0, 3).forEach(t => {
      console.log(`TxId: ${t.transactionId} | UTR: ${t.utr} | Amt: ${t.amount ? t.amount / 100 : t.amount} | Status: ${t.paymentState || t.payResponseCode} | Note: ${t.transactionNote} | Date: ${t.transactionDate}`);
    });
  }
} catch (err) {
  console.error('PhonePe error:', err.message);
}
