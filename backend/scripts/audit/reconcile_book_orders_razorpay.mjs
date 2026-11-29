21'/import dns from 'dns';
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');

import fs from 'fs';
import path from 'path';
import { parseEnv } from 'util';
import mongoose from 'mongoose';
import Razorpay from 'razorpay';
import { BookOrder } from '../../src/models/BookOrder.js';
import { env } from '../../src/config/env.js';
import {
  captureBookOrderPayment,
  extractUtrFromPayment,
  cleanupDuplicateAndStaleBookDrafts,
  normalizePhone10
} from '../../src/modules/book/bookPaymentReconcile.service.js';

function maskPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '').slice(-10);
  return digits.length === 10 ? `${digits.slice(0, 2)}******${digits.slice(-2)}` : '***';
}

async function fetchRecentPayments(rzp, maxPages = 10) {
  const items = [];
  let skip = 0;
  for (let i = 0; i < maxPages; i++) {
    const res = await rzp.payments.all({ count: 100, skip });
    const batch = Array.isArray(res?.items) ? res.items : [];
    items.push(...batch);
    if (batch.length < 100) break;
    skip += 100;
  }
  return items;
}

function resolveRuntimeConfig(useProd) {
  if (!useProd) {
    return {
      mongoUri: env.MONGO_URI,
      keyId: env.RAZORPAY_KEY_ID,
      keySecret: env.RAZORPAY_KEY_SECRET
    };
  }
  const prodPath = path.resolve('backend', '.env.production');
  const altProdPath = path.resolve('.env.production');
  const targetPath = fs.existsSync(prodPath) ? prodPath : altProdPath;
  if (!fs.existsSync(targetPath)) {
    throw new Error('Production env file not found for --prod audit.');
  }
  const parsed = parseEnv(fs.readFileSync(targetPath, 'utf8'));
  return {
    mongoUri: parsed.MONGO_URI,
    keyId: parsed.RAZORPAY_KEY_ID,
    keySecret: parsed.RAZORPAY_KEY_SECRET
  };
}

async function runAudit() {
  const args = new Set(process.argv.slice(2));
  const useProd = args.has('--prod');
  const apply = args.has('--apply');
  const sendWhatsApp = args.has('--whatsapp');

  const cfg = resolveRuntimeConfig(useProd);
  if (!cfg.mongoUri || !cfg.keyId || !cfg.keySecret) {
    throw new Error('Missing MongoDB or Razorpay credentials for audit.');
  }

  console.log(`\n=== BOOK ORDER <-> RAZORPAY BIDIRECTIONAL AUDIT (${useProd ? 'PRODUCTION' : env.APP_ENV}, mode=${apply ? 'APPLY' : 'DRY-RUN'}) ===\n`);

  await mongoose.connect(cfg.mongoUri, {
    maxPoolSize: 4,
    serverSelectionTimeoutMS: 15000,
    family: 4
  });

  try {
    const rzp = new Razorpay({ key_id: cfg.keyId, key_secret: cfg.keySecret });
    const [orders, rzpPayments] = await Promise.all([
      BookOrder.find({}).sort({ createdAt: -1 }),
      fetchRecentPayments(rzp, 10)
    ]);

    const byPaymentId = new Map(rzpPayments.map((p) => [p.id, p]));
    const byOrderId = new Map();
    const byNotesOrderId = new Map();

    for (const p of rzpPayments) {
      if (p.order_id) {
        if (!byOrderId.has(p.order_id)) byOrderId.set(p.order_id, []);
        byOrderId.get(p.order_id).push(p);
      }
      const nOrder = String(p.notes?.orderId || '').trim().toUpperCase();
      if (nOrder.startsWith('EDK-BK-')) {
        if (!byNotesOrderId.has(nOrder)) byNotesOrderId.set(nOrder, []);
        byNotesOrderId.get(nOrder).push(p);
      }
    }

    const confirmedOrders = orders.filter((o) => o.payment?.status === 'captured');
    const unpaidOrders = orders.filter((o) => o.payment?.status === 'created' || o.payment?.status === 'failed');

    // Direction 1: Confirmed in DB -> Verify in Razorpay
    let confirmedVerified = 0;
    const confirmedAnomalies = [];

    for (const o of confirmedOrders) {
      const pid = o.payment?.razorpayPaymentId;
      if (!pid) {
        confirmedAnomalies.push({ orderId: o.orderId, issue: 'NO_PAYMENT_ID' });
        continue;
      }
      let payDoc = byPaymentId.get(pid);
      if (!payDoc) {
        payDoc = await rzp.payments.fetch(pid).catch(() => null);
      }
      if (!payDoc) {
        confirmedAnomalies.push({ orderId: o.orderId, paymentId: pid, issue: 'NOT_FOUND_IN_RAZORPAY' });
        continue;
      }
      const expectedPaise = Math.round(Number(o.pricing?.totalAmount || 0) * 100);
      if (payDoc.status !== 'captured' || (expectedPaise > 0 && Number(payDoc.amount) !== expectedPaise)) {
        confirmedAnomalies.push({
          orderId: o.orderId,
          paymentId: pid,
          issue: 'STATUS_OR_AMOUNT_MISMATCH',
          rzpStatus: payDoc.status,
          rzpAmountPaise: payDoc.amount,
          expectedPaise
        });
        continue;
      }
      confirmedVerified++;
    }

    // Direction 2: Paid in Razorpay -> Missing/Unpaid in DB
    const toRecover = [];
    for (const o of unpaidOrders) {
      const roid = o.payment?.razorpayOrderId;
      const expectedPaise = Math.round(Number(o.pricing?.totalAmount || 0) * 100);
      let direct = (roid ? (byOrderId.get(roid) || []) : []).filter((p) => p.status === 'captured' || p.status === 'authorized');

      if (direct.length === 0 && roid && !String(roid).startsWith('order_mock_')) {
        const fetched = await rzp.orders.fetchPayments(roid).catch(() => null);
        direct = (fetched?.items || []).filter((p) => p.status === 'captured' || p.status === 'authorized');
      }

      const notes = (byNotesOrderId.get(o.orderId) || []).filter(
        (p) => (p.status === 'captured' || p.status === 'authorized') && (!expectedPaise || Number(p.amount) === expectedPaise)
      );

      const matched = direct[0] || notes[0];
      if (matched) {
        toRecover.push({ order: o, payment: matched });
      }
    }

    console.log(`Total BookOrders: ${orders.length} (Captured: ${confirmedOrders.length}, Unpaid/Failed: ${unpaidOrders.length})`);
    console.log(`[Check 1] Confirmed in DB & Verified in Razorpay: ${confirmedVerified}/${confirmedOrders.length} (Anomalies: ${confirmedAnomalies.length})`);
    if (confirmedAnomalies.length > 0) {
      console.log('Confirmed Anomalies:', JSON.stringify(confirmedAnomalies, null, 2));
    }
    console.log(`[Check 2] Paid in Razorpay but Unpaid in DB: ${toRecover.length}`);

    let appliedCount = 0;
    for (const item of toRecover) {
      const utr = extractUtrFromPayment(item.payment) || '-';
      console.log(`  - ${item.order.orderId} | ₹${item.order.pricing?.totalAmount} | ${maskPhone(item.order.phone)} | ${item.payment.id} (${item.payment.method}, UTR ${utr})`);
      if (apply) {
        await captureBookOrderPayment(item.order, {
          razorpayOrderId: item.payment.order_id || item.order.payment?.razorpayOrderId,
          razorpayPaymentId: item.payment.id,
          paymentEntity: item.payment,
          verifiedVia: 'audit_script_reconcile',
          sendWhatsApp,
          razorpayClient: rzp
        });
        appliedCount++;
      }
    }

    if (apply) {
      console.log(`\nReconciled & captured ${appliedCount} book order(s) in DB.`);
      const draftClean = await cleanupDuplicateAndStaleBookDrafts({ expireAfterDays: 7 });
      console.log('Archived dead/duplicate/expired drafts safely (soft-cancelled):', draftClean);
    } else {
      const paidPhoneSet = new Set(confirmedOrders.map((o) => normalizePhone10(o.phone)).filter((p) => p.length === 10));
      const activeUnpaid = unpaidOrders.filter((o) => o.fulfillment?.status !== 'cancelled');
      const seenP = new Set();
      let supCount = 0;
      let dupCount = 0;
      let expCount = 0;
      let freshCount = 0;
      const expCutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
      for (const u of activeUnpaid) {
        if (toRecover.some((r) => r.order.orderId === u.orderId)) continue;
        const p10 = normalizePhone10(u.phone);
        if (p10 && paidPhoneSet.has(p10)) { supCount++; continue; }
        if (p10 && seenP.has(p10)) { dupCount++; continue; }
        if (u.createdAt && new Date(u.createdAt).getTime() < expCutoff) { expCount++; continue; }
        if (p10) seenP.add(p10);
        freshCount++;
      }
      console.log(`\n[Draft Hygiene] Active Unpaid: ${activeUnpaid.length} | Superseded by Paid: ${supCount} | Duplicate Unpaid: ${dupCount} | Expired >7d: ${expCount} | Clean Pending Leads: ${freshCount}`);
      if (toRecover.length > 0 || supCount + dupCount + expCount > 0) {
        console.log('\nRun with --apply to sync payments and auto-archive dead duplicate/stale drafts safely.');
      }
    }
  } finally {
    await mongoose.disconnect();
  }
}

runAudit().catch((err) => {
  console.error('Audit failed:', err.message);
  process.exit(1);
});
