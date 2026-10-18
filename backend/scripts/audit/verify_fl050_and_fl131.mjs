import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import Razorpay from 'razorpay';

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

// Also get OCT25 Razorpay keys from backend/.env.production
const envProdPath = path.resolve('backend', '.env.production');
if (fs.existsSync(envProdPath)) {
  fs.readFileSync(envProdPath, 'utf-8').split('\n').forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      const key = trimmed.substring(0, idx).trim();
      const val = trimmed.substring(idx + 1).trim();
      if (key.includes('RAZORPAY')) process.env[key] = val;
    }
  });
}

const baseUri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
const conn = await mongoose.createConnection(baseUri, { family: 4 }).asPromise();
const octDb = conn.useDb('ekdujekeliye_oct25');
const priDb = conn.useDb('ekdujekeliye');

// Check payment record with ADMIN-COMPLIMENTARY-1792005103396
const compPmt = await octDb.collection('payments').findOne({ paymentId: 'ADMIN-COMPLIMENTARY-1792005103396' });
console.log('compPmt:', compPmt);

if (compPmt && compPmt.inquiryId) {
  const sub = await octDb.collection('submission').findOne({ inquiryId: compPmt.inquiryId });
  console.log('Sub for compPmt:', sub ? {
    inquiryId: sub.inquiryId,
    status: sub.status,
    zoneName: sub.zoneName,
    zonePrice: sub.zonePrice,
    payment: sub.payment,
    upgradeHistory: sub.upgradeHistory
  } : 'Not found');
}

// Verify pay_Tp27ZssHIdohtd in Razorpay
const keyId = process.env.OCT25_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID;
const keySecret = process.env.OCT25_RAZORPAY_KEY_SECRET || process.env.RAZORPAY_KEY_SECRET;
const rzp = new Razorpay({ key_id: keyId, key_secret: keySecret });

try {
  const rzpPayment = await rzp.payments.fetch('pay_Tp27ZssHIdohtd');
  console.log('\nRazorpay fetch pay_Tp27ZssHIdohtd:');
  console.log({
    id: rzpPayment.id,
    amount: rzpPayment.amount / 100,
    status: rzpPayment.status,
    contact: rzpPayment.contact,
    email: rzpPayment.email,
    notes: rzpPayment.notes,
    acquirer_data: rzpPayment.acquirer_data
  });
} catch (err) {
  console.log('Razorpay fetch pay_Tp27ZssHIdohtd error:', err.message);
}

await conn.close();
