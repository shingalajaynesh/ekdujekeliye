import { BookOrder } from '../../models/BookOrder.js';
import { Payment } from '../../models/Payment.js';
import { WebhookEvent } from '../../models/WebhookEvent.js';
import { razorpayService } from '../../integrations/razorpay/razorpay.service.js';
import { env } from '../../config/env.js';
import { bookWhatsAppService } from './bookWhatsApp.service.js';

export function normalizePhone10(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

const FORTY_EIGHT_HOURS_MS = 48 * 60 * 60 * 1000;
const AUTO_FEED_SYNC_COOLDOWN_MS = 20 * 1000;
let lastAutoFeedSyncAt = 0;
let activeAutoSyncPromise = null;

function shouldSendAutoConfirmWhatsApp(order, paymentEntity = null) {
  if (order?.whatsapp?.orderConfirmationSent) return false;
  const refMs = paymentEntity?.created_at
    ? Number(paymentEntity.created_at) * 1000
    : (order?.createdAt ? new Date(order.createdAt).getTime() : Date.now());
  return Number.isFinite(refMs) ? (Date.now() - refMs) <= FORTY_EIGHT_HOURS_MS : true;
}

export function extractUtrFromPayment(paymentEntity) {
  if (!paymentEntity || typeof paymentEntity !== 'object') return '';
  const acq = paymentEntity.acquirer_data || {};
  return String(
    acq.rrn ||
    acq.upi_transaction_id ||
    acq.bank_transaction_id ||
    ''
  ).trim();
}

export function sanitizePaymentResponse(paymentEntity, extra = {}) {
  if (!paymentEntity || typeof paymentEntity !== 'object') {
    return { ...extra };
  }
  const acq = paymentEntity.acquirer_data || {};
  return {
    paymentId: paymentEntity.id || undefined,
    orderId: paymentEntity.order_id || undefined,
    method: paymentEntity.method || undefined,
    vpa: paymentEntity.vpa || undefined,
    utr: extractUtrFromPayment(paymentEntity) || undefined,
    rrn: acq.rrn || undefined,
    upiTransactionId: acq.upi_transaction_id || undefined,
    bankTransactionId: acq.bank_transaction_id || undefined,
    email: paymentEntity.email || undefined,
    contact: paymentEntity.contact || undefined,
    status: paymentEntity.status || undefined,
    amountPaise: paymentEntity.amount || undefined,
    currency: paymentEntity.currency || 'INR',
    createdAtUnix: paymentEntity.created_at || undefined,
    ...extra
  };
}

function getRazorpayClient(overrideClient = null) {
  if (overrideClient) return overrideClient;
  return razorpayService.getRazorpayInstance();
}

function isMockModeOrOrder(orderId) {
  if (env.APP_ENV !== 'production') {
    if (env.RAZORPAY_MODE === 'mock' || process.env.RAZORPAY_MODE === 'mock') {
      return true;
    }
    if (orderId && (String(orderId).startsWith('order_mock_') || String(orderId).startsWith('pay_mock_') || String(orderId).startsWith('pay_test_'))) {
      return true;
    }
  }
  return false;
}

async function assertPaymentIdNotClaimed(paymentId, excludeOrderId) {
  if (!paymentId) return;
  const cleanPayId = String(paymentId).trim();

  const [existingBookOrder, existingEventPayment] = await Promise.all([
    BookOrder.findOne({
      'payment.razorpayPaymentId': cleanPayId,
      orderId: { $ne: excludeOrderId },
      'payment.status': 'captured'
    }).select('orderId customerName').lean(),
    Payment.findOne({
      paymentId: cleanPayId,
      status: 'captured'
    }).select('inquiryId eventId').lean()
  ]);

  if (existingBookOrder) {
    throw new Error(
      `Razorpay payment ${cleanPayId} is already assigned to book order ${existingBookOrder.orderId} (${existingBookOrder.customerName}).`
    );
  }
  if (existingEventPayment) {
    throw new Error(
      `Razorpay payment ${cleanPayId} is already assigned to seminar registration ${existingEventPayment.inquiryId}.`
    );
  }
}

export async function captureBookOrderPayment(order, {
  razorpayOrderId = null,
  razorpayPaymentId,
  razorpaySignature = null,
  paymentEntity = null,
  verifiedVia = 'checkout',
  sendWhatsApp = true,
  razorpayClient = null,
  skipLiveFetch = false
} = {}) {
  if (!order) {
    throw new Error('Book order record is required.');
  }
  const cleanPaymentId = String(razorpayPaymentId || '').trim();
  if (!cleanPaymentId) {
    throw new Error('Razorpay payment ID is required.');
  }

  // Idempotent return if this exact order is already captured
  if (order.payment?.status === 'captured') {
    if (!order.payment.razorpayPaymentId || order.payment.razorpayPaymentId === cleanPaymentId) {
      return { success: true, alreadyCaptured: true, order };
    }
    throw new Error(`Order ${order.orderId} is already captured under payment ${order.payment.razorpayPaymentId}.`);
  }

  // Prevent double-claiming the same Razorpay payment across orders or event registrations
  await assertPaymentIdNotClaimed(cleanPaymentId, order.orderId);

  let resolvedEntity = paymentEntity;
  const mockMode = !razorpayClient && isMockModeOrOrder(razorpayOrderId || cleanPaymentId);

  if (!resolvedEntity && !skipLiveFetch && !mockMode) {
    const rzp = getRazorpayClient(razorpayClient);
    resolvedEntity = await rzp.payments.fetch(cleanPaymentId);
  }

  // Auto-capture authorized payments (unless mocked)
  if (resolvedEntity && resolvedEntity.status === 'authorized' && !mockMode && !skipLiveFetch) {
    try {
      const rzp = getRazorpayClient(razorpayClient);
      resolvedEntity = await rzp.payments.capture(
        cleanPaymentId,
        resolvedEntity.amount,
        resolvedEntity.currency || order.pricing?.currency || 'INR'
      );
    } catch (capErr) {
      console.warn(`[BookPaymentReconcile] Auto-capture notice for ${cleanPaymentId}:`, capErr.message);
    }
  }

  if (resolvedEntity && resolvedEntity.status && resolvedEntity.status !== 'captured') {
    throw new Error(`Razorpay payment ${cleanPaymentId} is not captured yet (current status: ${resolvedEntity.status}).`);
  }

  // Server-authoritative amount & currency validation
  const expectedPaise = Math.round(Number(order.pricing?.totalAmount || 0) * 100);
  if (resolvedEntity?.amount && expectedPaise > 0 && Number(resolvedEntity.amount) !== expectedPaise) {
    throw new Error(
      `Payment amount mismatch: Order ${order.orderId} requires ₹${(expectedPaise / 100).toFixed(2)}, but Razorpay payment ${cleanPaymentId} is ₹${(Number(resolvedEntity.amount) / 100).toFixed(2)}.`
    );
  }

  const expectedCurrency = order.pricing?.currency || 'INR';
  if (resolvedEntity?.currency && resolvedEntity.currency !== expectedCurrency) {
    throw new Error(`Payment currency mismatch: expected ${expectedCurrency}, got ${resolvedEntity.currency}.`);
  }

  const resolvedOrderId = razorpayOrderId || resolvedEntity?.order_id || order.payment?.razorpayOrderId || '';
  const capturedAt = resolvedEntity?.created_at
    ? new Date(Number(resolvedEntity.created_at) * 1000)
    : new Date();

  const wasAutoArchived =
    order.fulfillment?.status === 'cancelled' &&
    String(order.fulfillment?.internalNotes || '').startsWith('AUTO_ARCHIVED_');

  const updateSet = {
    'payment.provider': 'razorpay',
    'payment.status': 'captured',
    'payment.razorpayPaymentId': cleanPaymentId,
    ...(resolvedOrderId ? { 'payment.razorpayOrderId': resolvedOrderId } : {}),
    ...(razorpaySignature ? { 'payment.razorpaySignature': razorpaySignature } : {}),
    ...(wasAutoArchived ? { 'fulfillment.status': 'pending_packing', 'fulfillment.internalNotes': '' } : {}),
    'payment.capturedAt': capturedAt,
    'payment.rawResponse': sanitizePaymentResponse(resolvedEntity, {
      verifiedVia,
      verifiedAt: new Date().toISOString()
    })
  };

  // Atomic conditional capture transition prevents concurrent duplicate side effects
  const updatedOrder = await BookOrder.findOneAndUpdate(
    { _id: order._id, 'payment.status': { $ne: 'captured' } },
    { $set: updateSet },
    { returnDocument: 'after' }
  );

  if (!updatedOrder) {
    const freshOrder = await BookOrder.findById(order._id);
    return { success: true, alreadyCaptured: true, order: freshOrder };
  }

  // Auto-archive any sibling unpaid drafts for this same customer phone
  const paidPhone10 = normalizePhone10(updatedOrder.phone);
  if (paidPhone10.length === 10) {
    await BookOrder.updateMany(
      {
        _id: { $ne: updatedOrder._id },
        phone: { $regex: `${paidPhone10.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$` },
        'payment.status': { $in: ['created', 'failed'] },
        'fulfillment.status': { $ne: 'cancelled' }
      },
      {
        $set: {
          'fulfillment.status': 'cancelled',
          'fulfillment.internalNotes': `AUTO_ARCHIVED_SUPERSEDED: Customer paid on ${updatedOrder.orderId}`
        }
      }
    ).catch((err) => {
      console.warn('[BookOrder AutoSupersede] Notice:', err.message);
    });
  }

  if (sendWhatsApp !== false) {
    bookWhatsAppService.sendMessage('ORDER_CONFIRMED', updatedOrder).catch((err) => {
      console.error(`[BookOrder WhatsApp Confirm Error] Order ${updatedOrder.orderId}:`, err.message);
    });
  }

  return { success: true, alreadyCaptured: false, order: updatedOrder };
}

function pickPaidPaymentFromItems(items = []) {
  if (!Array.isArray(items) || items.length === 0) return null;
  return items.find((p) => p.status === 'captured') || items.find((p) => p.status === 'authorized') || null;
}

export async function reconcileOrderWithRazorpay(order, {
  razorpayClient = null,
  sendWhatsApp = true
} = {}) {
  if (!order) return null;
  if (order.payment?.status === 'captured' || order.payment?.status === 'refunded') {
    return order;
  }

  const targetRzpOrderId = order.payment?.razorpayOrderId;
  if (!razorpayClient && isMockModeOrOrder(targetRzpOrderId)) {
    return null;
  }

  if (!razorpayClient && (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET)) {
    return null;
  }

  try {
    const rzp = getRazorpayClient(razorpayClient);
    let matchedPayment = null;

    if (targetRzpOrderId) {
      const orderPayments = await rzp.orders.fetchPayments(targetRzpOrderId).catch(() => null);
      matchedPayment = pickPaidPaymentFromItems(orderPayments?.items || []);
    }

    if (!matchedPayment) {
      return null;
    }

    const res = await captureBookOrderPayment(order, {
      razorpayOrderId: matchedPayment.order_id || targetRzpOrderId,
      razorpayPaymentId: matchedPayment.id,
      paymentEntity: matchedPayment,
      verifiedVia: 'razorpay_order_auto_reconcile',
      sendWhatsApp,
      razorpayClient
    });

    return res.order || null;
  } catch (err) {
    console.warn(`[BookPaymentReconcile] Auto-reconcile notice for ${order.orderId}:`, err.message);
    return null;
  }
}

export async function finalizeBookOrderWebhook({
  eventId,
  razorpayOrderId,
  razorpayPaymentId,
  amount,
  bookOrderId = null,
  rawPayload = null,
  razorpayClient = null
}) {
  if (eventId) {
    const existingEvent = await WebhookEvent.findOne({ provider: 'razorpay', eventId }).lean();
    if (existingEvent && existingEvent.status === 'completed') {
      return { status: 'already_processed', orderId: bookOrderId };
    }
  }

  const orConditions = [];
  if (razorpayOrderId) orConditions.push({ 'payment.razorpayOrderId': razorpayOrderId });
  if (bookOrderId) orConditions.push({ orderId: String(bookOrderId).trim().toUpperCase() });

  if (orConditions.length === 0) {
    throw new Error('Book order identifier is required for webhook finalization.');
  }

  const order = await BookOrder.findOne({ $or: orConditions });
  if (!order) {
    throw new Error(`Book order not found for webhook order ${razorpayOrderId || bookOrderId}`);
  }

  const expectedPaise = Math.round(Number(order.pricing?.totalAmount || 0) * 100);
  if (amount && expectedPaise > 0 && Number(amount) !== expectedPaise) {
    throw new Error(`Webhook payment amount mismatch for ${order.orderId}: expected ${expectedPaise} paise, received ${amount} paise.`);
  }

  if (order.payment?.status === 'captured') {
    if (eventId) {
      await WebhookEvent.findOneAndUpdate(
        { provider: 'razorpay', eventId },
        {
          $set: {
            provider: 'razorpay',
            eventId,
            eventType: 'payment.captured',
            status: 'completed',
            payloadSummary: { orderId: razorpayOrderId, paymentId: razorpayPaymentId, bookOrderId: order.orderId, amount },
            processedAt: new Date()
          }
        },
        { upsert: true }
      );
    }
    return { status: 'already_processed', orderId: order.orderId };
  }

  let resolvedPaymentId = razorpayPaymentId ? String(razorpayPaymentId).trim() : '';
  let resolvedRawPayload = rawPayload;

  // Some order.paid webhooks omit nested payment entity; resolve via Razorpay Orders API
  if (!resolvedPaymentId && razorpayOrderId && !isMockModeOrOrder(razorpayOrderId)) {
    try {
      const rzp = getRazorpayClient(razorpayClient);
      const orderPayments = await rzp.orders.fetchPayments(razorpayOrderId);
      const picked = pickPaidPaymentFromItems(orderPayments?.items || []);
      if (picked?.id) {
        resolvedPaymentId = picked.id;
        resolvedRawPayload = picked;
      }
    } catch (lookupErr) {
      console.warn(`[BookOrder Webhook] Payment lookup failed for order ${razorpayOrderId}:`, lookupErr.message);
    }
  }

  if (!resolvedPaymentId) {
    throw new Error(`Webhook missing payment ID for book order ${order.orderId}.`);
  }

  const result = await captureBookOrderPayment(order, {
    razorpayOrderId,
    razorpayPaymentId: resolvedPaymentId,
    paymentEntity: resolvedRawPayload && typeof resolvedRawPayload === 'object'
      ? {
          ...resolvedRawPayload,
          id: resolvedPaymentId,
          order_id: razorpayOrderId || resolvedRawPayload.order_id,
          amount: amount || resolvedRawPayload.amount,
          status: resolvedRawPayload.status || 'captured'
        }
      : null,
    verifiedVia: 'razorpay_webhook',
    sendWhatsApp: shouldSendAutoConfirmWhatsApp(order, resolvedRawPayload),
    razorpayClient,
    skipLiveFetch: Boolean(
      resolvedRawPayload &&
      typeof resolvedRawPayload === 'object' &&
      (resolvedRawPayload.status === 'captured' || !resolvedRawPayload.status)
    )
  });

  if (eventId) {
    await WebhookEvent.findOneAndUpdate(
      { provider: 'razorpay', eventId },
      {
        $set: {
          provider: 'razorpay',
          eventId,
          eventType: 'payment.captured',
          status: 'completed',
          payloadSummary: { orderId: razorpayOrderId, paymentId: resolvedPaymentId, bookOrderId: order.orderId, amount },
          processedAt: new Date()
        }
      },
      { upsert: true }
    );
  }

  return {
    status: result.alreadyCaptured ? 'already_processed' : 'captured',
    orderId: order.orderId
  };
}

export async function handleBookOrderRefundWebhook({
  eventId = null,
  razorpayPaymentId = null,
  razorpayOrderId = null,
  refundEntity = null,
  rawPaymentEntity = null
}) {
  if (eventId) {
    const existingEvent = await WebhookEvent.findOne({ provider: 'razorpay', eventId }).lean();
    if (existingEvent && existingEvent.status === 'completed') {
      return { status: 'already_processed' };
    }
  }

  const orConditions = [];
  if (razorpayPaymentId) orConditions.push({ 'payment.razorpayPaymentId': String(razorpayPaymentId).trim() });
  if (razorpayOrderId) orConditions.push({ 'payment.razorpayOrderId': String(razorpayOrderId).trim() });
  if (orConditions.length === 0) return null;

  const order = await BookOrder.findOne({ $or: orConditions });
  if (!order) return null;

  const expectedPaise = Math.round(Number(order.pricing?.totalAmount || 0) * 100);
  const refundedPaise = Number(
    refundEntity?.amount ||
    rawPaymentEntity?.amount_refunded ||
    expectedPaise
  );

  const isFullRefund = expectedPaise === 0 || refundedPaise >= expectedPaise || rawPaymentEntity?.status === 'refunded';
  if (isFullRefund && order.payment?.status !== 'refunded') {
    await BookOrder.updateOne(
      { _id: order._id },
      {
        $set: {
          'payment.status': 'refunded',
          'payment.rawResponse': {
            ...(order.payment?.rawResponse || {}),
            refundId: refundEntity?.id || undefined,
            refundedPaise,
            refundedAt: new Date().toISOString()
          }
        }
      }
    );
  }

  if (eventId) {
    await WebhookEvent.findOneAndUpdate(
      { provider: 'razorpay', eventId },
      {
        $set: {
          provider: 'razorpay',
          eventId,
          eventType: 'refund.processed',
          status: 'completed',
          payloadSummary: { orderId: razorpayOrderId, paymentId: razorpayPaymentId, bookOrderId: order.orderId, refundedPaise },
          processedAt: new Date()
        }
      },
      { upsert: true }
    );
  }

  return { status: isFullRefund ? 'refunded' : 'partial_refund_noted', orderId: order.orderId };
}

export async function autoSyncBookOrdersWithRazorpay({
  force = false,
  scanPages = 1,
  includeOrderApiFallback = false,
  maxOrderLookups = 30,
  lookbackDays = 180,
  timeoutMs = 0,
  razorpayClient = null
} = {}) {
  const emptySummary = { checked: 0, recovered: 0, refundedSynced: 0, skipped: false };

  if (!razorpayClient) {
    if (env.RAZORPAY_MODE === 'mock' || process.env.RAZORPAY_MODE === 'mock') {
      return { ...emptySummary, skipped: true };
    }
    if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
      return { ...emptySummary, skipped: true };
    }
  }

  const now = Date.now();
  if (!force && !razorpayClient && now - lastAutoFeedSyncAt < AUTO_FEED_SYNC_COOLDOWN_MS) {
    return { ...emptySummary, skipped: true };
  }

  const executeSync = async () => {
    lastAutoFeedSyncAt = Date.now();
    const summary = { checked: 0, recovered: 0, refundedSynced: 0, skipped: false };
    const rzp = getRazorpayClient(razorpayClient);

    // 1. Fetch recent Razorpay payments feed (captures + refunds in 1-3 fast requests)
    const feedItems = [];
    const safePages = Math.min(5, Math.max(1, Number(scanPages) || 1));
    let skip = 0;
    for (let i = 0; i < safePages; i++) {
      const pageRes = await rzp.payments.all({ count: 100, skip }).catch(() => null);
      const batch = Array.isArray(pageRes?.items) ? pageRes.items : [];
      feedItems.push(...batch);
      if (batch.length < 100) break;
      skip += 100;
    }

    const byRzpOrderId = new Map();
    const byNotesOrderId = new Map();
    const refundedPayIds = new Set();

    for (const p of feedItems) {
      if (!p || !p.id) continue;
      if (p.status === 'refunded') {
        refundedPayIds.add(p.id);
        continue;
      }
      if (p.status !== 'captured' && p.status !== 'authorized') continue;
      if (isEventNotesPayment(p)) continue;

      if (p.order_id) {
        if (!byRzpOrderId.has(p.order_id)) byRzpOrderId.set(p.order_id, []);
        byRzpOrderId.get(p.order_id).push(p);
      }
      const notesOrder = String(p.notes?.orderId || '').trim().toUpperCase();
      if (notesOrder && notesOrder.startsWith('EDK-BK-')) {
        if (!byNotesOrderId.has(notesOrder)) byNotesOrderId.set(notesOrder, []);
        byNotesOrderId.get(notesOrder).push(p);
      }
    }

    // 2. Sync any full refunds observed in feed so captured BookOrders stay truthful
    if (refundedPayIds.size > 0) {
      const refundCandidates = await BookOrder.find({
        'payment.status': 'captured',
        'payment.razorpayPaymentId': { $in: Array.from(refundedPayIds) }
      }).select('_id orderId payment pricing');

      for (const ord of refundCandidates) {
        const payDoc = feedItems.find((x) => x.id === ord.payment?.razorpayPaymentId);
        const expectedPaise = Math.round(Number(ord.pricing?.totalAmount || 0) * 100);
        if (payDoc && (expectedPaise === 0 || Number(payDoc.amount_refunded || payDoc.amount || 0) >= expectedPaise)) {
          await BookOrder.updateOne(
            { _id: ord._id, 'payment.status': 'captured' },
            {
              $set: {
                'payment.status': 'refunded',
                'payment.rawResponse': sanitizePaymentResponse(payDoc, {
                  refundSyncedAt: new Date().toISOString()
                })
              }
            }
          );
          summary.refundedSynced++;
        }
      }
    }

    // 3. Reconcile recent unpaid orders automatically against feed + Razorpay Orders API
    const cutoff = new Date(Date.now() - lookbackDays * 24 * 60 * 60 * 1000);
    const unpaidCandidates = await BookOrder.find({
      'payment.status': { $in: ['created', 'failed'] },
      createdAt: { $gte: cutoff }
    })
      .sort({ createdAt: -1 })
      .limit(250);

    let fallbackLookups = 0;

    for (const order of unpaidCandidates) {
      if (!razorpayClient && isMockModeOrOrder(order.payment?.razorpayOrderId)) {
        continue;
      }

      const roid = order.payment?.razorpayOrderId;
      const expectedPaise = Math.round(Number(order.pricing?.totalAmount || 0) * 100);

      let matchedPayment = roid ? pickPaidPaymentFromItems(byRzpOrderId.get(roid) || []) : null;

      if (!matchedPayment) {
        const noteCandidates = byNotesOrderId.get(order.orderId) || [];
        const pickedNote = pickPaidPaymentFromItems(noteCandidates);
        if (pickedNote && (!pickedNote.amount || expectedPaise === 0 || Number(pickedNote.amount) === expectedPaise)) {
          matchedPayment = pickedNote;
        }
      }

      if (matchedPayment) {
        summary.checked++;
        try {
          const capRes = await captureBookOrderPayment(order, {
            razorpayOrderId: matchedPayment.order_id || roid,
            razorpayPaymentId: matchedPayment.id,
            paymentEntity: matchedPayment,
            verifiedVia: 'auto_background_sync',
            sendWhatsApp: shouldSendAutoConfirmWhatsApp(order, matchedPayment),
            razorpayClient
          });
          if (!capRes.alreadyCaptured && capRes.order?.payment?.status === 'captured') {
            summary.recovered++;
          }
        } catch (err) {
          console.warn(`[BookOrder AutoSync] Capture warning for ${order.orderId}:`, err.message);
        }
        continue;
      }

      // Deeper fallback for older orders beyond the latest N feed entries
      if (includeOrderApiFallback && roid && fallbackLookups < maxOrderLookups) {
        fallbackLookups++;
        summary.checked++;
        try {
          const reconciled = await reconcileOrderWithRazorpay(order, {
            razorpayClient,
            sendWhatsApp: shouldSendAutoConfirmWhatsApp(order)
          });
          if (reconciled && reconciled.payment?.status === 'captured') {
            summary.recovered++;
          }
        } catch (err) {
          console.warn(`[BookOrder AutoSync Fallback] Notice for ${order.orderId}:`, err.message);
        }
      }
    }

    // 4. After Razorpay reconciliation completes, soft-archive dead superseded/duplicate/expired drafts
    await cleanupDuplicateAndStaleBookDrafts({ expireAfterDays: 7 }).catch(() => null);

    return summary;
  };

  if (!activeAutoSyncPromise) {
    activeAutoSyncPromise = executeSync().finally(() => {
      activeAutoSyncPromise = null;
    });
  }

  if (timeoutMs > 0) {
    return Promise.race([
      activeAutoSyncPromise,
      new Promise((resolve) => setTimeout(() => resolve({ ...emptySummary, timedOut: true }), timeoutMs))
    ]);
  }

  return activeAutoSyncPromise;
}

export async function cleanupDuplicateAndStaleBookDrafts({ expireAfterDays = 7 } = {}) {
  const activeDrafts = await BookOrder.find({
    'payment.status': { $in: ['created', 'failed'] },
    'fulfillment.status': { $ne: 'cancelled' }
  })
    .select('_id orderId phone createdAt')
    .sort({ createdAt: -1 })
    .lean();

  if (activeDrafts.length === 0) {
    return { supersededArchived: 0, duplicateArchived: 0, expiredArchived: 0, remainingActiveLeads: 0 };
  }

  const phones = Array.from(
    new Set(activeDrafts.map((d) => normalizePhone10(d.phone)).filter((p) => p.length === 10))
  );

  const paidByPhone = new Map();
  if (phones.length > 0) {
    const paidOrders = await BookOrder.find({
      'payment.status': 'captured',
      phone: { $in: phones.map((p) => new RegExp(`${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`)) }
    })
      .select('orderId phone')
      .sort({ createdAt: -1 })
      .lean();

    for (const p of paidOrders) {
      const p10 = normalizePhone10(p.phone);
      if (p10 && !paidByPhone.has(p10)) {
        paidByPhone.set(p10, p.orderId);
      }
    }
  }

  const seenActivePhone = new Set();
  const expiryCutoffMs = expireAfterDays > 0 ? Date.now() - expireAfterDays * 24 * 60 * 60 * 1000 : 0;
  const bulkOps = [];
  let supersededArchived = 0;
  let duplicateArchived = 0;
  let expiredArchived = 0;
  let remainingActiveLeads = 0;

  for (const draft of activeDrafts) {
    const p10 = normalizePhone10(draft.phone);

    if (p10 && paidByPhone.has(p10)) {
      supersededArchived++;
      bulkOps.push({
        updateOne: {
          filter: { _id: draft._id, 'payment.status': { $in: ['created', 'failed'] } },
          update: {
            $set: {
              'fulfillment.status': 'cancelled',
              'fulfillment.internalNotes': `AUTO_ARCHIVED_SUPERSEDED: Customer paid on ${paidByPhone.get(p10)}`
            }
          }
        }
      });
      continue;
    }

    if (p10 && seenActivePhone.has(p10)) {
      duplicateArchived++;
      bulkOps.push({
        updateOne: {
          filter: { _id: draft._id, 'payment.status': { $in: ['created', 'failed'] } },
          update: {
            $set: {
              'fulfillment.status': 'cancelled',
              'fulfillment.internalNotes': 'AUTO_ARCHIVED_DUPLICATE_ATTEMPT: Newer draft kept active for follow-up'
            }
          }
        }
      });
      continue;
    }

    const createdMs = draft.createdAt ? new Date(draft.createdAt).getTime() : Date.now();
    if (expiryCutoffMs > 0 && createdMs < expiryCutoffMs) {
      expiredArchived++;
      bulkOps.push({
        updateOne: {
          filter: { _id: draft._id, 'payment.status': { $in: ['created', 'failed'] } },
          update: {
            $set: {
              'fulfillment.status': 'cancelled',
              'fulfillment.internalNotes': `AUTO_ARCHIVED_EXPIRED_DRAFT: Abandoned for more than ${expireAfterDays} days`
            }
          }
        }
      });
      continue;
    }

    if (p10) seenActivePhone.add(p10);
    remainingActiveLeads++;
  }

  if (bulkOps.length > 0) {
    await BookOrder.bulkWrite(bulkOps, { ordered: false });
  }

  return { supersededArchived, duplicateArchived, expiredArchived, remainingActiveLeads };
}

export async function reconcilePendingBookOrders({
  limit = 40,
  lookbackDays = 180,
  scanPages = 3,
  razorpayClient = null
} = {}) {
  try {
    return await autoSyncBookOrdersWithRazorpay({
      force: true,
      scanPages,
      includeOrderApiFallback: true,
      maxOrderLookups: Math.min(80, Math.max(1, Number(limit) || 40)),
      lookbackDays,
      razorpayClient
    });
  } catch (err) {
    console.warn('[BookOrder Background Reconcile] Notice:', err.message);
    return { checked: 0, recovered: 0, refundedSynced: 0, failed: 1 };
  }
}

function isEventNotesPayment(paymentEntity) {
  const notes = paymentEntity?.notes || {};
  const inq = String(notes.inquiryId || '').trim().toUpperCase();
  if (!inq) return false;
  if (inq.startsWith('EDK-BK-')) return false;
  return Boolean(
    notes.programId ||
    notes.type === 'TIER_UPGRADE' ||
    notes.toZoneId ||
    /^(EK\d+|EDKL|OCT25|CPL|VIP|SP-|FS-|IP-)/.test(inq)
  );
}

function scoreOrderMatchForPayment(order, payment) {
  const payPhone = normalizePhone10(payment.contact || payment.notes?.phone);
  const orderPhone = normalizePhone10(order.phone);
  const altPhone = normalizePhone10(order.alternatePhone);
  const payEmail = String(payment.email || '').trim().toLowerCase();
  const orderEmail = String(order.email || '').trim().toLowerCase();
  const expectedPaise = Math.round(Number(order.pricing?.totalAmount || 0) * 100);
  const payAmountPaise = Number(payment.amount || 0);

  const phoneMatch = Boolean(payPhone && payPhone.length === 10 && (payPhone === orderPhone || (altPhone && payPhone === altPhone)));
  const emailMatch = Boolean(payEmail && orderEmail && payEmail === orderEmail);
  const amountMatch = Boolean(expectedPaise > 0 && payAmountPaise === expectedPaise);
  const notesOrderMatch = Boolean(
    payment.notes?.orderId && String(payment.notes.orderId).trim().toUpperCase() === order.orderId
  );

  let score = 0;
  const reasons = [];
  if (notesOrderMatch) {
    score += 100;
    reasons.push('Order ID in Razorpay notes');
  }
  if (phoneMatch) {
    score += 50;
    reasons.push('Phone number matches');
  }
  if (emailMatch) {
    score += 30;
    reasons.push('Email matches');
  }
  if (amountMatch) {
    score += 25;
    reasons.push(`Exact amount ₹${order.pricing?.totalAmount}`);
  }

  return { score, reasons, phoneMatch, emailMatch, amountMatch };
}

function formatRazorpayPaymentSummary(p) {
  return {
    paymentId: p.id,
    orderId: p.order_id || '',
    amountInr: Number(((p.amount || 0) / 100).toFixed(2)),
    amountPaise: Number(p.amount || 0),
    currency: p.currency || 'INR',
    status: p.status,
    method: p.method || '',
    vpa: p.vpa || '',
    utr: extractUtrFromPayment(p),
    contact: normalizePhone10(p.contact || p.notes?.phone),
    rawContact: p.contact || '',
    email: p.email || '',
    notesOrderId: p.notes?.orderId || '',
    notesType: p.notes?.type || '',
    createdAt: p.created_at ? new Date(Number(p.created_at) * 1000).toISOString() : null
  };
}

export async function reconcileAllWithRazorpay({ razorpayClient = null } = {}) {
  const rzp = getRazorpayClient(razorpayClient);
  const lookbackCutoff = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);

  // 1. Load recent unpaid orders (created or failed)
  const unpaidOrders = await BookOrder.find({
    'payment.status': { $in: ['created', 'failed'] },
    createdAt: { $gte: lookbackCutoff }
  })
    .sort({ createdAt: -1 })
    .limit(100);

  const autoApproved = [];
  const remainingUnpaid = [];

  // 2. Direct Razorpay Order ID verification for each unpaid order that already has a razorpayOrderId
  for (const order of unpaidOrders) {
    if (order.payment?.razorpayOrderId && (!isMockModeOrOrder(order.payment.razorpayOrderId) || razorpayClient)) {
      const reconciled = await reconcileOrderWithRazorpay(order, { razorpayClient, sendWhatsApp: true });
      if (reconciled && reconciled.payment?.status === 'captured') {
        autoApproved.push({
          orderId: reconciled.orderId,
          customerName: reconciled.customerName,
          phone: reconciled.phone,
          amount: reconciled.pricing?.totalAmount,
          razorpayPaymentId: reconciled.payment?.razorpayPaymentId,
          via: 'razorpay_order_id'
        });
        continue;
      }
    }
    remainingUnpaid.push(order);
  }

  // 3. Scan recent 100 Razorpay payments for unclaimed payments matching book orders (via notes, phone, email, or amount)
  const rzpPaymentsRes = await rzp.payments.all({ count: 100 });
  const rawItems = Array.isArray(rzpPaymentsRes?.items) ? rzpPaymentsRes.items : [];
  const paidItems = rawItems.filter((p) => p && (p.status === 'captured' || p.status === 'authorized'));

  const paidPaymentIds = paidItems.map((p) => p.id).filter(Boolean);
  const [claimedBooks, claimedEvents] = await Promise.all([
    BookOrder.find({
      'payment.razorpayPaymentId': { $in: paidPaymentIds },
      'payment.status': 'captured'
    }).select('payment.razorpayPaymentId').lean(),
    Payment.find({
      paymentId: { $in: paidPaymentIds },
      status: 'captured'
    }).select('paymentId').lean()
  ]);

  const claimedSet = new Set([
    ...claimedBooks.map((b) => b.payment?.razorpayPaymentId).filter(Boolean),
    ...claimedEvents.map((e) => e.paymentId).filter(Boolean)
  ]);

  const unclaimedBookPayments = paidItems.filter((p) => !claimedSet.has(p.id) && !isEventNotesPayment(p));

  const stillUnpaidMap = new Map(remainingUnpaid.map((o) => [o.orderId, o]));
  const suggestedMatches = [];
  const unmatchedPayments = [];

  for (const rzpPay of unclaimedBookPayments) {
    const notesOrderId = String(rzpPay.notes?.orderId || '').trim().toUpperCase();

    // Auto-approve if Razorpay payment notes explicitly reference a remaining unpaid book order AND exact amount matches
    if (notesOrderId && stillUnpaidMap.has(notesOrderId)) {
      const targetOrder = stillUnpaidMap.get(notesOrderId);
      const expectedPaise = Math.round(Number(targetOrder.pricing?.totalAmount || 0) * 100);
      if (!rzpPay.amount || expectedPaise === 0 || Number(rzpPay.amount) === expectedPaise) {
        try {
          const capRes = await captureBookOrderPayment(targetOrder, {
            razorpayOrderId: rzpPay.order_id || targetOrder.payment?.razorpayOrderId,
            razorpayPaymentId: rzpPay.id,
            paymentEntity: rzpPay,
            verifiedVia: 'razorpay_notes_auto_sync',
            sendWhatsApp: true,
            razorpayClient
          });
          if (capRes.order?.payment?.status === 'captured') {
            stillUnpaidMap.delete(notesOrderId);
            autoApproved.push({
              orderId: capRes.order.orderId,
              customerName: capRes.order.customerName,
              phone: capRes.order.phone,
              amount: capRes.order.pricing?.totalAmount,
              razorpayPaymentId: capRes.order.payment?.razorpayPaymentId,
              via: 'razorpay_notes_match'
            });
            continue;
          }
        } catch (err) {
          console.warn(`[BookPaymentReconcile] Notes auto-approve error for ${notesOrderId}:`, err.message);
        }
      }
    }

    // Rank candidate unpaid book orders for admin confirmation
    const candidates = [];
    for (const ord of stillUnpaidMap.values()) {
      const scored = scoreOrderMatchForPayment(ord, rzpPay);
      if (scored.score >= 50) {
        candidates.push({
          orderId: ord.orderId,
          customerName: ord.customerName,
          phone: ord.phone,
          city: ord.shippingAddress?.city || '',
          amount: ord.pricing?.totalAmount,
          createdAt: ord.createdAt,
          score: scored.score,
          reasons: scored.reasons,
          exactAmount: scored.amountMatch
        });
      }
    }
    candidates.sort((a, b) => b.score - a.score);

    const formattedPay = formatRazorpayPaymentSummary(rzpPay);
    if (candidates.length > 0) {
      suggestedMatches.push({
        payment: formattedPay,
        matchingOrders: candidates.slice(0, 5)
      });
    } else if (
      rzpPay.notes?.type === 'book_order' ||
      rzpPay.notes?.type === 'book_order_retry' ||
      [19900, 24900, 39800, 44800, 49800, 64700].includes(Number(rzpPay.amount))
    ) {
      unmatchedPayments.push(formattedPay);
    }
  }

  return {
    success: true,
    checkedPendingCount: unpaidOrders.length,
    autoApprovedCount: autoApproved.length,
    autoApproved,
    suggestedMatches,
    unmatchedPayments,
    remainingPendingOrders: Array.from(stillUnpaidMap.values()).map((o) => ({
      orderId: o.orderId,
      customerName: o.customerName,
      phone: o.phone,
      city: o.shippingAddress?.city || '',
      amount: o.pricing?.totalAmount,
      paymentStatus: o.payment?.status,
      razorpayOrderId: o.payment?.razorpayOrderId || '',
      createdAt: o.createdAt
    }))
  };
}

export async function verifyOrderManuallyWithRazorpay({
  orderId,
  paymentIdOrUtr = '',
  sendWhatsApp = true,
  adminUser = null,
  razorpayClient = null
}) {
  const cleanOrderId = String(orderId || '').trim().toUpperCase();
  if (!cleanOrderId) {
    throw new Error('Order ID is required.');
  }

  const order = await BookOrder.findOne({ orderId: cleanOrderId });
  if (!order) {
    throw new Error(`Book order ${cleanOrderId} not found.`);
  }

  if (order.payment?.status === 'captured') {
    return {
      success: true,
      alreadyPaid: true,
      order
    };
  }

  const rawRef = String(paymentIdOrUtr || '').trim();
  const rzp = getRazorpayClient(razorpayClient);

  // Case 1: Admin clicked "Check Razorpay" without typing an ID -> check order's razorpayOrderId & scan candidates
  if (!rawRef) {
    const autoReconciled = await reconcileOrderWithRazorpay(order, { razorpayClient, sendWhatsApp });
    if (autoReconciled && autoReconciled.payment?.status === 'captured') {
      return {
        success: true,
        autoReconciled: true,
        order: autoReconciled
      };
    }

    // Search recent 100 Razorpay payments for unclaimed candidates matching this order's phone/email/amount/notes
    const rzpPaymentsRes = await rzp.payments.all({ count: 100 });
    const rawItems = Array.isArray(rzpPaymentsRes?.items) ? rzpPaymentsRes.items : [];
    const paidItems = rawItems.filter((p) => p && (p.status === 'captured' || p.status === 'authorized'));

    const paidIds = paidItems.map((p) => p.id).filter(Boolean);
    const [claimedBooks, claimedEvents] = await Promise.all([
      BookOrder.find({ 'payment.razorpayPaymentId': { $in: paidIds }, 'payment.status': 'captured' }).select('payment.razorpayPaymentId').lean(),
      Payment.find({ paymentId: { $in: paidIds }, status: 'captured' }).select('paymentId').lean()
    ]);
    const claimedSet = new Set([
      ...claimedBooks.map((b) => b.payment?.razorpayPaymentId).filter(Boolean),
      ...claimedEvents.map((e) => e.paymentId).filter(Boolean)
    ]);

    const candidatePayments = [];
    for (const p of paidItems) {
      if (claimedSet.has(p.id) || isEventNotesPayment(p)) continue;
      const scored = scoreOrderMatchForPayment(order, p);
      if (scored.score >= 25) {
        candidatePayments.push({
          ...formatRazorpayPaymentSummary(p),
          matchScore: scored.score,
          matchReasons: scored.reasons,
          exactAmount: scored.amountMatch
        });
      }
    }
    candidatePayments.sort((a, b) => b.matchScore - a.matchScore);

    // If a payment explicitly carries this order's orderId in notes and exact amount matches, capture it directly
    const exactNotesCandidate = candidatePayments.find((c) => c.notesOrderId.toUpperCase() === order.orderId && c.exactAmount);
    if (exactNotesCandidate) {
      const rawMatched = paidItems.find((p) => p.id === exactNotesCandidate.paymentId);
      const capRes = await captureBookOrderPayment(order, {
        razorpayOrderId: rawMatched.order_id || order.payment?.razorpayOrderId,
        razorpayPaymentId: rawMatched.id,
        paymentEntity: rawMatched,
        verifiedVia: 'razorpay_notes_check',
        sendWhatsApp,
        razorpayClient
      });
      return {
        success: true,
        autoReconciled: true,
        order: capRes.order
      };
    }

    return {
      success: false,
      foundInRazorpay: false,
      message: candidatePayments.length > 0
        ? 'No direct Order ID payment found, but matching Razorpay payments were found below. Review and click Approve to link.'
        : 'No matching captured Razorpay payment found automatically for this Order ID. Enter Payment ID (pay_...) or UPI UTR from Razorpay App to verify.',
      candidatePayments
    };
  }

  // Case 2: Admin provided a Razorpay Payment ID (pay_...), Order ID (order_...), or UPI UTR/RRN
  let matchedPayment = null;

  if (/^pay_/i.test(rawRef)) {
    matchedPayment = await rzp.payments.fetch(rawRef);
  } else if (/^order_/i.test(rawRef)) {
    const orderPayments = await rzp.orders.fetchPayments(rawRef);
    matchedPayment = pickPaidPaymentFromItems(orderPayments?.items || []);
    if (!matchedPayment) {
      throw new Error(`No captured or authorized Razorpay payment found under ${rawRef}.`);
    }
  } else {
    // Search recent 100 payments by UTR / RRN / UPI Transaction ID / Bank Ref (case-insensitive)
    const upperRef = rawRef.toUpperCase();
    const rzpPaymentsRes = await rzp.payments.all({ count: 100 });
    const items = Array.isArray(rzpPaymentsRes?.items) ? rzpPaymentsRes.items : [];
    matchedPayment = items.find((p) => {
      if (!p || !['captured', 'authorized'].includes(p.status)) return false;
      const acq = p.acquirer_data || {};
      return (
        String(p.id || '').toUpperCase() === upperRef ||
        String(acq.rrn || '').toUpperCase() === upperRef ||
        String(acq.upi_transaction_id || '').toUpperCase() === upperRef ||
        String(acq.bank_transaction_id || '').toUpperCase() === upperRef
      );
    });

    if (!matchedPayment) {
      throw new Error(`No captured Razorpay payment matched UTR/reference "${rawRef}" in the last 100 Razorpay transactions. Try copying the exact pay_... Payment ID from the Razorpay App.`);
    }
  }

  if (!matchedPayment || !matchedPayment.id) {
    throw new Error(`Could not retrieve Razorpay payment details for "${rawRef}".`);
  }

  const capRes = await captureBookOrderPayment(order, {
    razorpayOrderId: matchedPayment.order_id || order.payment?.razorpayOrderId,
    razorpayPaymentId: matchedPayment.id,
    paymentEntity: matchedPayment,
    verifiedVia: adminUser?.name ? `admin_razorpay_match:${adminUser.name}` : 'admin_razorpay_match',
    sendWhatsApp,
    razorpayClient
  });

  return {
    success: true,
    alreadyPaid: capRes.alreadyCaptured,
    order: capRes.order,
    matchedPayment: formatRazorpayPaymentSummary(matchedPayment)
  };
}
