import fs from 'fs';
import mongoose from 'mongoose';

async function find21Cash() {
  const envContent = fs.readFileSync('.env', 'utf-8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      process.env[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
    }
  }

  await mongoose.connect(process.env.PROD_MONGO_URI || process.env.MONGO_URI);
  const octDb = mongoose.connection.useDb('ekdujekeliye_oct25');

  // Let's inspect submissions where payment is not razorpay
  const nonRazorpay = await octDb.collection('submission').find({
    status: 'approved',
    $or: [
      { 'payment.paymentId': { $not: /^pay_/ } },
      { 'payment.paymentId': { $exists: false } },
      { 'payment.paymentId': null },
      { 'payment.orderId': { $not: /^order_/ } },
      { 'payment.gateway': { $ne: 'razorpay' } }
    ]
  }).toArray();
  console.log(`Approved submissions without pay_ prefix (${nonRazorpay.length}):`);
  nonRazorpay.forEach(s => console.log(s.inquiryId, s.zoneName, s.payment?.paymentId, s.payment?.amount, s.source, s.adminNotes, s.remarks));

  // Let's check payment IDs starting with manual, offline, cash, admin, etc.
  const manualPayments = await octDb.collection('submission').find({
    status: 'approved',
    $or: [
      { 'payment.paymentId': /manual|cash|offline|admin|free|direct|team/i },
      { 'payment.utr': /manual|cash|offline|admin|free|direct|team/i },
      { source: /manual|cash|offline|admin|free|direct|team/i },
      { adminNotes: /manual|cash|offline|admin|free|direct|team/i }
    ]
  }).toArray();
  console.log(`Manual/offline/cash payment submissions (${manualPayments.length}):`);
  manualPayments.forEach(s => console.log(s.inquiryId, s.zoneName, s.payment?.paymentId, s.payment?.amount, s.husbandName));

  // Let's check all payments in oct25 collection payments
  const allOctPayments = await octDb.collection('payments').countDocuments();
  console.log('Total in oct25.payments collection:', allOctPayments);

  // Check audit logs for 'cash' or '21'
  const cashLogs = await octDb.collection('audit_logs').find({
    $or: [
      { action: /cash/i },
      { 'metadata.notes': /cash/i },
      { 'metadata.paymentMethod': /cash/i }
    ]
  }).toArray();
  console.log('Audit logs with cash in oct25:', cashLogs.length);

  // Let's check mainDb audit_logs
  const mainDb = mongoose.connection.useDb('ekdujekeliye');
  const mainCashLogs = await mainDb.collection('audit_logs').find({
    $or: [
      { action: /cash/i },
      { 'metadata.notes': /cash/i },
      { 'metadata.paymentMethod': /cash/i }
    ]
  }).toArray();
  console.log('Audit logs with cash in mainDb:', mainCashLogs.length);

  await mongoose.disconnect();
}

find21Cash().catch(console.error);
