/**
 * PURPOSE: Repair & dispatch missing ORDER_DISPATCHED WhatsApp template alerts (edkl_book_dispatched_nandan_v1)
 *          for captured BookOrder records marked 'shipped' whose whatsapp.shippingUpdateSent !== true.
 * COLLECTIONS / PROVIDERS: book_orders, whatsapp_messages, whatsapp_conversations + Meta WhatsApp Cloud API.
 * ENVIRONMENT: Defaults to DRY-RUN on test DB (MONGO_URI). Production live send requires BOTH --execute AND --prod
 *              running inside an environment where APP_ENV=production and WHATSAPP_MODE=production.
 * ROLLBACK / IDEMPOTENCY: Re-runnable; skips any order where whatsapp.shippingUpdateSent === true and sets
 *                         whatsapp.shippingUpdateSent = true only when Meta accepts the template message.
 */

import { env } from '../../src/config/env.js';
import mongoose from 'mongoose';
import { BookOrder } from '../../src/models/BookOrder.js';
import { bookWhatsAppService } from '../../src/modules/book/bookWhatsApp.service.js';

const args = new Set(process.argv.slice(2));
const isExecute = args.has('--execute');
const isProdTarget = args.has('--prod');
const includeAllCouriers = args.has('--all-couriers');

function getLimitArg() {
  const raw = process.argv.find((a) => a.startsWith('--limit='));
  if (!raw) return 250;
  const parsed = parseInt(raw.split('=')[1], 10);
  return Number.isFinite(parsed) && parsed > 0 ? Math.min(500, parsed) : 250;
}

function maskPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 6) return '***';
  return `${digits.slice(0, 2)}****${digits.slice(-4)}`;
}

async function run() {
  const limit = getLimitArg();

  if (isExecute && isProdTarget) {
    if (env.APP_ENV !== 'production' || env.WHATSAPP_MODE !== 'production') {
      throw new Error(
        `[SAFETY BLOCK] Live production repair requires APP_ENV=production and WHATSAPP_MODE=production (current: APP_ENV=${env.APP_ENV}, WHATSAPP_MODE=${env.WHATSAPP_MODE}).`
      );
    }
  }

  const targetUri = isProdTarget ? env.PROD_MONGO_URI || env.MONGO_URI : env.MONGO_URI;
  if (!targetUri) {
    throw new Error('Target MongoDB URI is not configured.');
  }

  await mongoose.connect(targetUri);
  const dbName = mongoose.connection.name;
  console.log('====================================================');
  console.log('BOOK DISPATCH MISSING WHATSAPP REPAIR');
  console.log(`MODE      : ${isExecute ? 'EXECUTE' : 'DRY-RUN (Read-Only)'}`);
  console.log(`DATABASE  : ${dbName} (${isProdTarget ? 'PROD TARGET' : 'TEST TARGET'})`);
  console.log(`WA MODE   : ${env.WHATSAPP_MODE}`);
  console.log('====================================================');

  if (isExecute && !isProdTarget && dbName === 'ekdujekeliye') {
    throw new Error('[SAFETY BLOCK] Refusing live write against ekdujekeliye without --prod flag.');
  }

  const query = {
    'fulfillment.status': 'shipped',
    'payment.status': 'captured',
    'fulfillment.trackingNumber': { $exists: true, $nin: ['', null] },
    'whatsapp.shippingUpdateSent': { $ne: true },
    ...(includeAllCouriers ? {} : { 'fulfillment.courierName': /nandan/i })
  };

  const candidates = await BookOrder.find(query)
    .sort({ 'fulfillment.shippedAt': 1, createdAt: 1 })
    .limit(limit);

  console.log(`Cohort found: ${candidates.length} shipped order(s) with tracking number and missing dispatch WhatsApp.`);

  for (const sample of candidates.slice(0, 10)) {
    console.log(
      `  - ${sample.orderId} | ${sample.customerName} | ${maskPhone(sample.phone)} | ${sample.fulfillment?.courierName} | AWB: ${sample.fulfillment?.trackingNumber}`
    );
  }
  if (candidates.length > 10) {
    console.log(`  ... and ${candidates.length - 10} more.`);
  }

  if (!isExecute) {
    console.log('\n[DRY-RUN COMPLETE] Zero messages sent and zero database records mutated.');
    console.log('To execute in production environment, deploy the latest backend first and run:');
    console.log('  node backend/scripts/repair/dispatch_missing_book_whatsapp.js --execute --prod');
    await mongoose.disconnect();
    return;
  }

  let sentCount = 0;
  let alreadySentCount = 0;
  let failedCount = 0;

  for (let i = 0; i < candidates.length; i++) {
    const order = candidates[i];
    const res = await bookWhatsAppService.sendMessage('ORDER_DISPATCHED', order);
    if (res?.alreadySent) {
      alreadySentCount++;
    } else if (res?.success) {
      sentCount++;
      console.log(`[${i + 1}/${candidates.length}] SENT ${order.orderId} (${maskPhone(order.phone)}) -> AWB ${order.fulfillment?.trackingNumber}`);
    } else {
      failedCount++;
      console.warn(`[${i + 1}/${candidates.length}] FAILED ${order.orderId} (${maskPhone(order.phone)}): ${res?.code || ''} ${res?.error}`);
      if (String(res?.code) === '131048' || String(res?.code) === '130429') {
        console.warn('[RATE LIMIT] Meta throttle hit; stopping early to protect sender rating.');
        break;
      }
    }

    if (i + 1 < candidates.length) {
      await new Promise((r) => setTimeout(r, 250));
    }
  }

  const remaining = await BookOrder.countDocuments(query);
  console.log('====================================================');
  console.log(`REPAIR SUMMARY: sent=${sentCount}, alreadySent=${alreadySentCount}, failed=${failedCount}, remaining=${remaining}`);
  console.log('====================================================');
  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error('[REPAIR SCRIPT ERROR]:', err.message || err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
