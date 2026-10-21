import Razorpay from 'razorpay';
import fs from 'fs';
import path from 'path';

const envProdPath = path.resolve('.env.production');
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

const keyId = envMap['RAZORPAY_KEY_ID'];
const keySecret = envMap['RAZORPAY_KEY_SECRET'];
const rzp = new Razorpay({ key_id: keyId, key_secret: keySecret });

const payIds = [
  { inq: 'EKDL-WH-0319 (₹500)', payId: 'pay_TmW3U3JaRbjmQn', orderId: 'order_TmW2Q1H5twUC92' },
  { inq: 'EKDL-WH-0280 (₹500)', payId: 'pay_TljQAi7G2vi9ZH', orderId: 'order_TljPlotJ329NJE' },
  { inq: 'EKDL-FL-068 (₹2000)', payId: 'pay_Tj8kid3ENPcIuM', orderId: 'order_Tj8jmOtPBBI8GK' },
  { inq: 'EKDL-FL-107 (₹4000)', payId: 'pay_TlIBIgA6SRrFMz', orderId: 'order_TlIBELaHHUEgD2' },
  { inq: 'EKDL-PL-137 (₹1500)', payId: 'pay_TnRXG4y2sh3Ika', orderId: 'order_TnRXClVRIOHOjy' }
];

async function main() {
  console.log('Querying Razorpay for payment details...');
  for (const item of payIds) {
    console.log('\n============================================================');
    console.log(`Checking ${item.inq} | PayID: ${item.payId}`);
    try {
      const pmt = await rzp.payments.fetch(item.payId);
      console.log('Payment Details:', {
        id: pmt.id,
        amount: pmt.amount / 100,
        currency: pmt.currency,
        status: pmt.status,
        order_id: pmt.order_id,
        method: pmt.method,
        description: pmt.description,
        notes: pmt.notes,
        created_at: new Date(pmt.created_at * 1000).toISOString()
      });

      if (pmt.order_id) {
        const ord = await rzp.orders.fetch(pmt.order_id);
        console.log('Order Details:', {
          id: ord.id,
          amount: ord.amount / 100,
          receipt: ord.receipt,
          notes: ord.notes
        });
      }
    } catch (err) {
      console.error(`Error fetching ${item.payId}:`, err.message);
    }
  }
}

main().catch(console.error);
