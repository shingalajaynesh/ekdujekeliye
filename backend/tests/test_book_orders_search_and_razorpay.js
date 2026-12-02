import assert from 'assert';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { BookOrder } from '../src/models/BookOrder.js';
import { WebhookEvent } from '../src/models/WebhookEvent.js';
import { WhatsappMessage } from '../src/models/WhatsappMessage.js';
import { WhatsappConversation } from '../src/models/WhatsappConversation.js';
import { sendUtilityTemplate } from '../src/integrations/whatsapp/whatsapp.service.js';
import { bookService } from '../src/modules/book/book.service.js';
import { bookWhatsAppService } from '../src/modules/book/bookWhatsApp.service.js';
import { paymentService } from '../src/modules/payments/payment.service.js';
import {
  reconcileOrderWithRazorpay,
  reconcileAllWithRazorpay,
  verifyOrderManuallyWithRazorpay,
  autoSyncBookOrdersWithRazorpay,
  handleBookOrderRefundWebhook,
  cleanupDuplicateAndStaleBookDrafts,
  captureBookOrderPayment
} from '../src/modules/book/bookPaymentReconcile.service.js';
import { assertSafeTestEnvironment } from './helpers/testSafetyGuard.js';

const RUN_TAG = `${Date.now().toString(36).toUpperCase()}X`;
const createdOrderIds = [];
const createdEventIds = [];

async function makeBookOrder(suffix, overrides = {}) {
  const orderId = `EDK-BK-TEST-${RUN_TAG}-${suffix}`;
  createdOrderIds.push(orderId);
  const qty = overrides.quantity || 1;
  const bookSubtotal = qty * 199;
  const shippingFee = 50;
  const totalAmount = overrides.totalAmount ?? (bookSubtotal + shippingFee);

  return BookOrder.create({
    orderId,
    customerName: overrides.customerName || `Test Reader ${RUN_TAG} ${suffix}`,
    phone: overrides.phone || `9900${String(Math.floor(100000 + Math.random() * 899999))}`,
    alternatePhone: overrides.alternatePhone || '',
    email: overrides.email || `reader.${RUN_TAG.toLowerCase()}.${suffix.toLowerCase()}@example.com`,
    shippingAddress: {
      addressLine1: overrides.addressLine1 || `12 Test Street ${RUN_TAG}`,
      addressLine2: overrides.addressLine2 || 'Near Park',
      landmark: overrides.landmark || 'Main Chowk',
      city: overrides.city || 'Surat',
      state: overrides.state || 'Gujarat',
      pincode: overrides.pincode || '395006'
    },
    pricing: {
      quantity: qty,
      unitPrice: 199,
      bookSubtotal,
      shippingFee,
      totalAmount,
      currency: 'INR'
    },
    payment: {
      provider: 'razorpay',
      status: 'created',
      ...(overrides.payment || {})
    },
    fulfillment: {
      status: 'pending_packing',
      ...(overrides.fulfillment || {})
    }
  });
}

async function runTests() {
  console.log('=== RUNNING BOOK ORDERS SEARCH & RAZORPAY RECONCILIATION TESTS ===\n');

  assertSafeTestEnvironment({ requireSafeFlag: false });
  await mongoose.connect(env.MONGO_URI);

  const originalSendMessage = bookWhatsAppService.sendMessage;
  bookWhatsAppService.sendMessage = async () => ({ success: true, mocked: true });

  try {
    // 1. Admin Search, Filters, Pagination NaN Guard & CSV Formula Safety
    const uniqueDigits = String(Date.now()).slice(-7);
    const formattedPhoneTarget = `987${uniqueDigits}`; // 10 digits unique per run
    const paidOrder = await makeBookOrder('01', {
      customerName: `Aarav ${RUN_TAG}`,
      phone: formattedPhoneTarget,
      city: 'Surat',
      payment: {
        status: 'captured',
        razorpayOrderId: `order_search_${RUN_TAG}_1`,
        razorpayPaymentId: `pay_search_${RUN_TAG}_1`,
        capturedAt: new Date()
      }
    });

    const createdPendingOrder = await makeBookOrder('02', {
      customerName: `Draft ${RUN_TAG}`,
      payment: { status: 'created' }
    });

    const failedPendingOrder = await makeBookOrder('03', {
      customerName: `Failed ${RUN_TAG}`,
      payment: { status: 'failed' }
    });

    const formulaCsvOrder = await makeBookOrder('04', {
      customerName: `=cmd|' /C calc'!A0 ${RUN_TAG}`,
      addressLine1: `42 "Quote" Plaza, ${RUN_TAG}`,
      payment: {
        status: 'captured',
        razorpayPaymentId: `pay_csv_${RUN_TAG}`,
        capturedAt: new Date()
      }
    });

    // Special regex characters must not crash search with 500 error
    const regexSafetyRes = await bookService.getAdminOrders({
      search: '(test)*?[+\\',
      page: '1',
      limit: '25',
      isSuperAdmin: true
    });
    assert.strictEqual(regexSafetyRes.success, true, 'Regex metacharacters must not throw');

    // Formatted +91 phone search must match plain 10-digit DB phone
    const formattedPhoneQuery = `+91 ${formattedPhoneTarget.slice(0, 5)} ${formattedPhoneTarget.slice(5)}`;
    const phoneSearchRes = await bookService.getAdminOrders({
      search: formattedPhoneQuery,
      isSuperAdmin: true
    });
    assert.ok(
      phoneSearchRes.orders.some((o) => o.orderId === paidOrder.orderId),
      'Search by formatted +91 phone number must match book order'
    );

    // Multi-word cross-field search (name + city)
    const multiWordRes = await bookService.getAdminOrders({
      search: `${RUN_TAG} Surat`,
      isSuperAdmin: true
    });
    assert.ok(
      multiWordRes.orders.some((o) => o.orderId === paidOrder.orderId),
      'Multi-word search across customerName and city must match book order'
    );

    // Razorpay payment ID & order ID search
    const rzpPaySearch = await bookService.getAdminOrders({
      search: `pay_search_${RUN_TAG}_1`,
      isSuperAdmin: true
    });
    assert.ok(rzpPaySearch.orders.some((o) => o.orderId === paidOrder.orderId), 'Search by razorpayPaymentId must match');

    const rzpOrderSearch = await bookService.getAdminOrders({
      search: `order_search_${RUN_TAG}_1`,
      isSuperAdmin: true
    });
    assert.ok(rzpOrderSearch.orders.some((o) => o.orderId === paidOrder.orderId), 'Search by razorpayOrderId must match');

    // NaN pagination resilience
    const badPageRes = await bookService.getAdminOrders({
      search: RUN_TAG,
      page: 'not-a-number',
      limit: '-10',
      isSuperAdmin: true
    });
    assert.strictEqual(badPageRes.pagination.page, 1, 'Invalid page must fall back to 1');
    assert.ok(badPageRes.orders.length >= 4, 'Invalid pagination params must not crash query');

    // Allowlisted server-side sorting (customerName A->Z & Z->A, amount/quantity desc)
    const multiBookOrder = await makeBookOrder('S1', {
      customerName: `Zebra Multi ${RUN_TAG}`,
      quantity: 3,
      totalAmount: 647,
      payment: { status: 'captured', razorpayOrderId: `ord_s1_${RUN_TAG}`, razorpayPaymentId: `pay_s1_${RUN_TAG}` }
    });
    const ascNameRes = await bookService.getAdminOrders({
      search: RUN_TAG,
      status: 'paid',
      sortBy: 'customerName',
      sortOrder: 'asc',
      isSuperAdmin: true
    });
    const descNameRes = await bookService.getAdminOrders({
      search: RUN_TAG,
      status: 'paid',
      sortBy: 'customerName',
      sortOrder: 'desc',
      isSuperAdmin: true
    });
    assert.ok(ascNameRes.orders.length >= 3);
    assert.strictEqual(descNameRes.orders[0].orderId, multiBookOrder.orderId, 'Z->A customerName sort must put Zebra first');
    assert.notStrictEqual(ascNameRes.orders[0].orderId, multiBookOrder.orderId, 'A->Z customerName sort must not put Zebra first');

    const amountDescRes = await bookService.getAdminOrders({
      search: RUN_TAG,
      status: 'paid',
      sortBy: 'amount',
      sortOrder: 'desc',
      isSuperAdmin: true
    });
    assert.strictEqual(amountDescRes.orders[0].orderId, multiBookOrder.orderId, 'Amount desc sort must bring multi-book orders first');

    // Status filter checks
    const paidFilterRes = await bookService.getAdminOrders({
      status: 'paid',
      search: RUN_TAG,
      isSuperAdmin: true
    });
    const paidIds = paidFilterRes.orders.map((o) => o.orderId);
    assert.ok(paidIds.includes(paidOrder.orderId), 'paid filter includes captured order');
    assert.ok(!paidIds.includes(createdPendingOrder.orderId), 'paid filter excludes created order');
    assert.ok(!paidIds.includes(failedPendingOrder.orderId), 'paid filter excludes failed order');

    const pendingFilterRes = await bookService.getAdminOrders({
      status: 'payment_pending',
      search: RUN_TAG,
      isSuperAdmin: true
    });
    const pendingIds = pendingFilterRes.orders.map((o) => o.orderId);
    assert.ok(pendingIds.includes(createdPendingOrder.orderId), 'payment_pending includes created order');
    assert.ok(pendingIds.includes(failedPendingOrder.orderId), 'payment_pending includes failed order');
    assert.ok(!pendingIds.includes(paidOrder.orderId), 'payment_pending excludes captured order');

    // CSV export safety & search filter respect
    const csv = await bookService.exportOrdersToCsv({ search: RUN_TAG });
    assert.ok(csv.includes(`'=cmd|`), 'CSV export must prefix formula character with apostrophe');
    assert.ok(csv.includes(`42 ""Quote"" Plaza`), 'CSV export must escape embedded double quotes');
    assert.ok(csv.includes(formulaCsvOrder.orderId), 'CSV export includes matching captured order');
    assert.ok(!csv.includes(createdPendingOrder.orderId), 'CSV export excludes unpaid draft by default');

    console.log('✓ Admin search, +91 phone normalization, multi-word, NaN pagination, filters & CSV sanitization passed.');

    // 2. Razorpay Webhook Finalization, Idempotency & Amount Mismatch
    const whOrder = await makeBookOrder('05', {
      payment: { status: 'created', razorpayOrderId: `order_wh_${RUN_TAG}_1` }
    });
    const whEventId = `evt_book_wh_${RUN_TAG}_1`;
    createdEventIds.push(whEventId);

    const whResult1 = await paymentService.finalizeWebhookPayment({
      eventId: whEventId,
      orderId: `order_wh_${RUN_TAG}_1`,
      paymentId: `pay_wh_${RUN_TAG}_1`,
      amount: 24900,
      bookOrderId: whOrder.orderId,
      rawPayload: {
        id: `pay_wh_${RUN_TAG}_1`,
        order_id: `order_wh_${RUN_TAG}_1`,
        amount: 24900,
        currency: 'INR',
        status: 'captured',
        method: 'upi',
        acquirer_data: { rrn: `512345${uniqueDigits.slice(0, 6)}` }
      }
    });
    assert.strictEqual(whResult1.status, 'captured', 'Webhook should capture book order');

    const refreshedWhOrder = await BookOrder.findOne({ orderId: whOrder.orderId }).lean();
    assert.strictEqual(refreshedWhOrder.payment.status, 'captured', 'DB BookOrder must transition to captured');
    assert.strictEqual(refreshedWhOrder.payment.razorpayPaymentId, `pay_wh_${RUN_TAG}_1`);
    assert.strictEqual(refreshedWhOrder.payment.rawResponse.utr, `512345${uniqueDigits.slice(0, 6)}`);

    const whReplay = await paymentService.finalizeWebhookPayment({
      eventId: whEventId,
      orderId: `order_wh_${RUN_TAG}_1`,
      paymentId: `pay_wh_${RUN_TAG}_1`,
      amount: 24900,
      bookOrderId: whOrder.orderId
    });
    assert.strictEqual(whReplay.status, 'already_processed', 'Duplicate webhook event must return already_processed');

    // Amount mismatch check
    const whMismatchOrder = await makeBookOrder('06', {
      payment: { status: 'created', razorpayOrderId: `order_wh_${RUN_TAG}_2` }
    });
    const mismatchEventId = `evt_book_wh_${RUN_TAG}_mismatch`;
    createdEventIds.push(mismatchEventId);
    await assert.rejects(
      () => paymentService.finalizeWebhookPayment({
        eventId: mismatchEventId,
        orderId: `order_wh_${RUN_TAG}_2`,
        paymentId: `pay_wh_${RUN_TAG}_mismatch`,
        amount: 19900,
        bookOrderId: whMismatchOrder.orderId
      }),
      /amount mismatch/i,
      'Webhook with mismatched amount must be rejected'
    );
    const stillUnpaidMismatch = await BookOrder.findOne({ orderId: whMismatchOrder.orderId }).lean();
    assert.strictEqual(stillUnpaidMismatch.payment.status, 'created', 'Mismatched webhook must leave order unpaid');

    console.log('✓ Razorpay webhook finalization, replay idempotency & amount mismatch rejection passed.');

    // 3. Auto-Reconcile, Global Sync & Manual Razorpay App Match (with Mock Client)
    const authReconcileOrder = await makeBookOrder('07', {
      payment: { status: 'created', razorpayOrderId: `order_auth_${RUN_TAG}` }
    });
    const notesSyncOrder = await makeBookOrder('08', {
      phone: `9711${uniqueDigits.slice(0, 6)}`,
      payment: { status: 'failed' }
    });
    const suggestSyncPhone = `9722${uniqueDigits.slice(0, 6)}`;
    const suggestSyncOrder = await makeBookOrder('09', {
      phone: suggestSyncPhone,
      quantity: 2, // Book subtotal 398 + shipping 50 = 448 INR = 44800 paise
      payment: { status: 'created' }
    });
    const manualPayOrder = await makeBookOrder('10', { payment: { status: 'created' } });
    const manualOrdOrder = await makeBookOrder('11', { payment: { status: 'created' } });
    const manualUtrOrder = await makeBookOrder('12', { payment: { status: 'created' } });
    const guardUnpaidOrder = await makeBookOrder('13', { payment: { status: 'created' } });

    const manualUtrValue = `UTR${RUN_TAG}99`;
    let authorizedCaptureCalled = 0;

    const mockRazorpayClient = {
      orders: {
        fetchPayments: async (rzpOrderId) => {
          if (rzpOrderId === `order_auth_${RUN_TAG}`) {
            return {
              items: [{
                id: `pay_auth_${RUN_TAG}`,
                order_id: rzpOrderId,
                amount: 24900,
                currency: 'INR',
                status: 'authorized',
                method: 'upi',
                created_at: Math.floor(Date.now() / 1000)
              }]
            };
          }
          if (rzpOrderId === `order_man_${RUN_TAG}`) {
            return {
              items: [{
                id: `pay_man_ord_${RUN_TAG}`,
                order_id: rzpOrderId,
                amount: 24900,
                currency: 'INR',
                status: 'captured',
                method: 'card',
                created_at: Math.floor(Date.now() / 1000)
              }]
            };
          }
          return { items: [] };
        }
      },
      payments: {
        fetch: async (paymentId) => {
          if (paymentId === `pay_man_${RUN_TAG}`) {
            return {
              id: paymentId,
              order_id: `order_direct_${RUN_TAG}`,
              amount: 24900,
              currency: 'INR',
              status: 'authorized',
              method: 'upi',
              acquirer_data: { rrn: `RRN${RUN_TAG}01` },
              created_at: Math.floor(Date.now() / 1000)
            };
          }
          throw new Error(`Unexpected payments.fetch: ${paymentId}`);
        },
        capture: async (paymentId, amount, currency) => {
          authorizedCaptureCalled++;
          return {
            id: paymentId,
            order_id: paymentId === `pay_auth_${RUN_TAG}` ? `order_auth_${RUN_TAG}` : `order_direct_${RUN_TAG}`,
            amount,
            currency,
            status: 'captured',
            method: 'upi',
            acquirer_data: paymentId === `pay_man_${RUN_TAG}` ? { rrn: `RRN${RUN_TAG}01` } : {},
            created_at: Math.floor(Date.now() / 1000)
          };
        },
        all: async () => ({
          items: [
            {
              id: `pay_notes_${RUN_TAG}`,
              order_id: `order_notes_${RUN_TAG}`,
              amount: 24900,
              currency: 'INR',
              status: 'captured',
              method: 'upi',
              notes: { orderId: notesSyncOrder.orderId, type: 'book_order' },
              created_at: Math.floor(Date.now() / 1000)
            },
            {
              id: `pay_suggest_${RUN_TAG}`,
              order_id: `order_suggest_${RUN_TAG}`,
              amount: 44800,
              currency: 'INR',
              status: 'captured',
              method: 'upi',
              contact: `+91${suggestSyncPhone}`,
              created_at: Math.floor(Date.now() / 1000)
            },
            {
              id: `pay_man_utr_${RUN_TAG}`,
              order_id: `order_utr_${RUN_TAG}`,
              amount: 24900,
              currency: 'INR',
              status: 'captured',
              method: 'upi',
              acquirer_data: { rrn: manualUtrValue },
              created_at: Math.floor(Date.now() / 1000)
            }
          ]
        })
      }
    };

    // Single order auto-reconcile (captures authorized payment)
    const reconciledSingle = await reconcileOrderWithRazorpay(authReconcileOrder, {
      razorpayClient: mockRazorpayClient,
      sendWhatsApp: false
    });
    assert.strictEqual(reconciledSingle.payment.status, 'captured', 'reconcileOrderWithRazorpay must capture authorized payment');
    assert.strictEqual(authorizedCaptureCalled, 1, 'Expected payments.capture to run once for authorized payment');

    // Global Razorpay Sync (notes auto-approve + phone+amount suggestion)
    const globalSyncRes = await reconcileAllWithRazorpay({ razorpayClient: mockRazorpayClient });
    assert.ok(
      globalSyncRes.autoApproved.some((a) => a.orderId === notesSyncOrder.orderId),
      'Global sync must auto-approve payment matched by notes.orderId and exact amount'
    );
    const suggestionEntry = globalSyncRes.suggestedMatches.find((s) => s.payment.paymentId === `pay_suggest_${RUN_TAG}`);
    assert.ok(suggestionEntry, 'Global sync must surface phone+amount match in suggestedMatches');
    assert.ok(
      suggestionEntry.matchingOrders.some((m) => m.orderId === suggestSyncOrder.orderId && m.exactAmount),
      'Suggested match must include exactAmount candidate order'
    );

    // Manual verification by pay_... (captures authorized + saves UTR)
    const manPayRes = await verifyOrderManuallyWithRazorpay({
      orderId: manualPayOrder.orderId,
      paymentIdOrUtr: `pay_man_${RUN_TAG}`,
      sendWhatsApp: false,
      adminUser: { name: 'TestAdmin' },
      razorpayClient: mockRazorpayClient
    });
    assert.strictEqual(manPayRes.success, true);
    assert.strictEqual(manPayRes.order.payment.status, 'captured');
    assert.strictEqual(manPayRes.order.payment.rawResponse.utr, `RRN${RUN_TAG}01`);

    // Manual verification by order_...
    const manOrdRes = await verifyOrderManuallyWithRazorpay({
      orderId: manualOrdOrder.orderId,
      paymentIdOrUtr: `order_man_${RUN_TAG}`,
      sendWhatsApp: false,
      razorpayClient: mockRazorpayClient
    });
    assert.strictEqual(manOrdRes.order.payment.status, 'captured');
    assert.strictEqual(manOrdRes.order.payment.razorpayPaymentId, `pay_man_ord_${RUN_TAG}`);

    // Manual verification by lowercase UTR
    const manUtrRes = await verifyOrderManuallyWithRazorpay({
      orderId: manualUtrOrder.orderId,
      paymentIdOrUtr: manualUtrValue.toLowerCase(),
      sendWhatsApp: false,
      razorpayClient: mockRazorpayClient
    });
    assert.strictEqual(manUtrRes.order.payment.status, 'captured');
    assert.strictEqual(manUtrRes.order.payment.razorpayPaymentId, `pay_man_utr_${RUN_TAG}`);

    // Double-claim prevention: reusing pay_man_... on another unpaid order must fail
    await assert.rejects(
      () => verifyOrderManuallyWithRazorpay({
        orderId: guardUnpaidOrder.orderId,
        paymentIdOrUtr: `pay_man_${RUN_TAG}`,
        sendWhatsApp: false,
        razorpayClient: mockRazorpayClient
      }),
      /already assigned to book order/i,
      'Must block claiming the same Razorpay payment ID across two orders'
    );

    console.log('✓ Auto-reconcile, Global Sync, pay_/order_/UTR verification & anti-double-claim passed.');

    // 4. Fulfillment Guard against Shipping Unpaid Orders
    await assert.rejects(
      () => bookService.fulfillOrder(guardUnpaidOrder.orderId, { status: 'shipped', sendWhatsApp: false }),
      /Razorpay|પેમેન્ટ/i,
      'Must block shipping an unpaid book order'
    );
    await assert.rejects(
      () => bookService.fulfillOrder(guardUnpaidOrder.orderId, { status: 'packed', sendWhatsApp: false }),
      /Razorpay|પેમેન્ટ/i,
      'Must block packing an unpaid book order'
    );

    const cancelRes = await bookService.fulfillOrder(guardUnpaidOrder.orderId, {
      status: 'cancelled',
      internalNotes: 'Cancelled test unpaid order',
      sendWhatsApp: false
    });
    assert.strictEqual(cancelRes.order.fulfillment.status, 'cancelled', 'Unpaid order can still be cancelled');

    console.log('✓ Unpaid fulfillment dispatch guard passed.');

    // 5. 30-min Draft Deduplication (createOrder) & Superseded Draft Annotation (getAdminOrders)
    const dedupePhone = `9655${uniqueDigits.slice(0, 6)}`;
    const draft1 = await bookService.createOrder({
      customerName: `Dedupe ${RUN_TAG}`,
      phone: dedupePhone,
      addressLine1: '101 Ring Road',
      city: 'Surat',
      pincode: '395006',
      quantity: 1
    });
    createdOrderIds.push(draft1.orderId);
    assert.strictEqual(draft1.success, true);

    const draft2 = await bookService.createOrder({
      customerName: `Dedupe Updated ${RUN_TAG}`,
      phone: dedupePhone,
      addressLine1: '202 Race Course',
      city: 'Vadodara',
      pincode: '390007',
      quantity: 1
    });
    assert.strictEqual(draft2.orderId, draft1.orderId, 'Retry createOrder within 30m must reuse existing unpaid draft orderId');
    assert.strictEqual(draft2.reusedDraft, true, 'Expected reusedDraft flag when updating recent unpaid draft');

    const supersededDraft = await makeBookOrder('14', {
      customerName: `DupDraft ${RUN_TAG}`,
      phone: formattedPhoneTarget, // same 10-digit phone as paidOrder
      payment: { status: 'created' }
    });
    const adminAnnotated = await bookService.getAdminOrders({
      search: supersededDraft.orderId,
      isSuperAdmin: true
    });
    const annotatedRow = adminAnnotated.orders.find((o) => o.orderId === supersededDraft.orderId);
    assert.strictEqual(
      annotatedRow?.supersededByOrderId,
      paidOrder.orderId,
      'Admin listing should annotate unpaid draft superseded by a captured order on same phone'
    );

    console.log('✓ 30-min duplicate draft reuse & supersededByOrderId annotation passed.');

    // 6. Auto-Sync (Zero Manual Button), 48h WhatsApp Freshness Cutoff & Refund Webhook
    const waDispatchedOrders = [];
    bookWhatsAppService.sendMessage = async (type, ord) => {
      waDispatchedOrders.push({ type, orderId: ord.orderId });
      return { success: true, mocked: true };
    };

    const freshAutoOrder = await makeBookOrder('15', {
      payment: { status: 'created', razorpayOrderId: `order_autofresh_${RUN_TAG}` }
    });
    const staleAutoOrder = await makeBookOrder('16', {
      payment: { status: 'created', razorpayOrderId: `order_autostale_${RUN_TAG}` }
    });
    // Backdate staleAutoOrder by 5 days so auto-sync heals DB without sending stale WhatsApp alert
    const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
    await BookOrder.collection.updateOne({ _id: staleAutoOrder._id }, { $set: { createdAt: fiveDaysAgo } });

    const feedRefundOrder = await makeBookOrder('17', {
      payment: {
        status: 'captured',
        razorpayOrderId: `order_feedref_${RUN_TAG}`,
        razorpayPaymentId: `pay_feedref_${RUN_TAG}`,
        capturedAt: new Date()
      }
    });

    const autoSyncMockClient = {
      payments: {
        all: async () => ({
          items: [
            {
              id: `pay_autofresh_${RUN_TAG}`,
              order_id: `order_autofresh_${RUN_TAG}`,
              amount: 24900,
              currency: 'INR',
              status: 'captured',
              method: 'upi',
              created_at: Math.floor(Date.now() / 1000)
            },
            {
              id: `pay_autostale_${RUN_TAG}`,
              order_id: `order_autostale_${RUN_TAG}`,
              amount: 24900,
              currency: 'INR',
              status: 'captured',
              method: 'upi',
              created_at: Math.floor(fiveDaysAgo.getTime() / 1000)
            },
            {
              id: `pay_feedref_${RUN_TAG}`,
              order_id: `order_feedref_${RUN_TAG}`,
              amount: 24900,
              amount_refunded: 24900,
              currency: 'INR',
              status: 'refunded',
              method: 'upi',
              created_at: Math.floor(Date.now() / 1000)
            }
          ]
        }),
        fetch: async (id) => ({
          id,
          amount: 24900,
          currency: 'INR',
          status: 'captured',
          method: 'upi',
          created_at: id.includes('autostale')
            ? Math.floor(fiveDaysAgo.getTime() / 1000)
            : Math.floor(Date.now() / 1000)
        })
      },
      orders: {
        fetchPayments: async () => ({ items: [] })
      }
    };

    const autoSyncResult = await autoSyncBookOrdersWithRazorpay({
      force: true,
      scanPages: 1,
      razorpayClient: autoSyncMockClient
    });
    assert.strictEqual(autoSyncResult.recovered >= 2, true, 'Auto-sync must recover both fresh and historical captured UPI orders');
    assert.strictEqual(autoSyncResult.refundedSynced >= 1, true, 'Auto-sync must sync full refunds seen in feed');

    const freshReloaded = await BookOrder.findOne({ orderId: freshAutoOrder.orderId }).lean();
    const staleReloaded = await BookOrder.findOne({ orderId: staleAutoOrder.orderId }).lean();
    const feedRefundReloaded = await BookOrder.findOne({ orderId: feedRefundOrder.orderId }).lean();
    assert.strictEqual(freshReloaded.payment.status, 'captured');
    assert.strictEqual(staleReloaded.payment.status, 'captured');
    assert.strictEqual(feedRefundReloaded.payment.status, 'refunded');
    assert.ok(waDispatchedOrders.some((w) => w.orderId === freshAutoOrder.orderId), 'Fresh auto-recovered order triggers WhatsApp');
    assert.ok(!waDispatchedOrders.some((w) => w.orderId === staleAutoOrder.orderId), 'Old >48h order recovers DB silently without stale WhatsApp');

    const webhookRefundOrder = await makeBookOrder('18', {
      payment: {
        status: 'captured',
        razorpayOrderId: `order_whref_${RUN_TAG}`,
        razorpayPaymentId: `pay_whref_${RUN_TAG}`,
        capturedAt: new Date()
      }
    });
    const refundEvtId = `evt_refund_${RUN_TAG}`;
    createdEventIds.push(refundEvtId);
    const refundWhRes = await handleBookOrderRefundWebhook({
      eventId: refundEvtId,
      razorpayPaymentId: `pay_whref_${RUN_TAG}`,
      razorpayOrderId: `order_whref_${RUN_TAG}`,
      refundEntity: { id: `rfnd_${RUN_TAG}`, payment_id: `pay_whref_${RUN_TAG}`, amount: 24900 }
    });
    assert.strictEqual(refundWhRes.status, 'refunded');
    const webhookRefundReloaded = await BookOrder.findOne({ orderId: webhookRefundOrder.orderId }).lean();
    assert.strictEqual(webhookRefundReloaded.payment.status, 'refunded');

    console.log('✓ Zero-button autoSync, 48h WhatsApp cutoff & refund webhook/sync passed.');

    // 7. Nandan Courier Limited Auto Tracking URL, Bulk Dispatch & Manifest Matching
    const nandanSingleRes = await bookService.fulfillOrder(paidOrder.orderId, {
      status: 'shipped',
      trackingNumber: ' 3889262044241 DX ',
      sendWhatsApp: false
    });
    assert.strictEqual(nandanSingleRes.order.fulfillment.courierName, 'Nandan Courier Limited', 'Courier must default to Nandan Courier Limited');
    assert.strictEqual(nandanSingleRes.order.fulfillment.trackingNumber, '3889262044241', 'Tracking number must strip DX service suffix and spaces');
    assert.strictEqual(
      nandanSingleRes.order.fulfillment.trackingUrl,
      'https://shreenandancourier.com/',
      'Nandan Courier tracking portal URL must auto-populate even when admin only provides number'
    );

    const bulkRes = await bookService.bulkFulfillOrders(
      [
        { orderId: formulaCsvOrder.orderId, trackingNumber: '3889262044242 DX' },
        { orderId: createdPendingOrder.orderId, trackingNumber: '3889262044000 DX' } // unpaid -> must fail safely
      ],
      { sendWhatsApp: false }
    );
    assert.strictEqual(bulkRes.updatedCount, 1, 'Bulk dispatch must update paid orders cleanly');
    assert.strictEqual(bulkRes.errors.length, 1, 'Bulk dispatch must reject unpaid draft cleanly without aborting batch');
    assert.strictEqual(bulkRes.updatedOrders[0].fulfillment.courierName, 'Nandan Courier Limited');
    assert.strictEqual(bulkRes.updatedOrders[0].fulfillment.trackingNumber, '3889262044242');
    assert.strictEqual(bulkRes.updatedOrders[0].fulfillment.trackingUrl, 'https://shreenandancourier.com/');

    // Manifest name & city matching (swapped token + affix stripping + Gujarati phonetic spelling + explicit ID/refNo + unmatched)
    const manifestOrderA = await makeBookOrder('M1', {
      customerName: `Rinkuben Parmar ${RUN_TAG}`,
      phone: `9588${uniqueDigits.slice(0, 6)}`,
      shippingAddress: { addressLine1: 'Line 1', city: 'Sami', state: 'Gujarat', pincode: '384245' },
      payment: { status: 'captured', razorpayOrderId: `ord_m1_${RUN_TAG}`, razorpayPaymentId: `pay_m1_${RUN_TAG}` }
    });
    const manifestOrderB = await makeBookOrder('M2', {
      customerName: `Sagarbhai Shiroya ${RUN_TAG}`,
      phone: `9577${uniqueDigits.slice(0, 6)}`,
      shippingAddress: { addressLine1: 'Line 2', city: 'Surat', state: 'Gujarat', pincode: '395006' },
      payment: { status: 'captured', razorpayOrderId: `ord_m2_${RUN_TAG}`, razorpayPaymentId: `pay_m2_${RUN_TAG}` }
    });
    const manifestOrderC = await makeBookOrder('M3', {
      customerName: `Nidhi ${RUN_TAG}`,
      phone: `9566${uniqueDigits.slice(0, 6)}`,
      shippingAddress: { addressLine1: 'Line 3', city: 'Mehsana', state: 'Gujarat', pincode: '384001' },
      payment: { status: 'captured', razorpayOrderId: `ord_m3_${RUN_TAG}`, razorpayPaymentId: `pay_m3_${RUN_TAG}` }
    });
    const manifestOrderD = await makeBookOrder('M4', {
      customerName: `Ref Match ${RUN_TAG}`,
      phone: `9555${uniqueDigits.slice(0, 6)}`,
      shippingAddress: { addressLine1: 'Line 4', city: 'Rajkot', state: 'Gujarat', pincode: '360001' },
      payment: { status: 'captured', razorpayOrderId: `ord_m4_${RUN_TAG}`, razorpayPaymentId: `pay_m4_${RUN_TAG}` }
    });
    const manifestRes = await bookService.matchCourierManifest([
      { rowNo: '41', receiverName: `PARMAR RINKU ${RUN_TAG}`, centerCity: 'SAMI', trackingNumber: '3889262044281 DX' },
      { rowNo: '106', receiverName: `SAGAR SIROYA ${RUN_TAG}`, centerCity: 'SURAT', trackingNumber: '3889262044347 DX' },
      { rowNo: '3', receiverName: `NIDHI PATEL ${RUN_TAG}`, centerCity: 'MEHSANA', trackingNumber: '3889262044243 DX' },
      { rowNo: '5', receiverName: 'DIFFERENT LABEL NAME', centerCity: 'RAJKOT', refNo: manifestOrderD.orderId, trackingNumber: '3889262044245 DX' },
      { rowNo: '99', receiverName: `NONEXISTENT PERSON ${RUN_TAG}`, centerCity: 'SURAT', trackingNumber: '3889262044999 DX' }
    ]);
    assert.strictEqual(manifestRes.summary.matchedCount, 4, 'Must match swapped-token, affix-stripped, phonetic, subset, and refNo manifest entries');
    assert.strictEqual(manifestRes.summary.unmatchedCount, 1, 'Must flag unmatched manifest row');
    assert.strictEqual(manifestRes.matched.find((m) => m.orderId === manifestOrderA.orderId)?.trackingNumber, '3889262044281');
    assert.strictEqual(manifestRes.matched.find((m) => m.orderId === manifestOrderB.orderId)?.trackingNumber, '3889262044347');
    assert.strictEqual(manifestRes.matched.find((m) => m.orderId === manifestOrderC.orderId)?.trackingNumber, '3889262044243');
    assert.strictEqual(manifestRes.matched.find((m) => m.orderId === manifestOrderD.orderId)?.trackingNumber, '3889262044245');

    console.log('✓ Nandan Courier Limited default, auto tracking URL, bulk dispatch & Word manifest matching passed.');

    // 8. Safe Draft Archiving (Superseded, Duplicate Attempts, Expired), Filters & Auto-Restore on Late Capture
    const dupPhoneClean = `9511${uniqueDigits.slice(0, 6)}`;
    const olderDupDraft = await makeBookOrder('19', {
      customerName: `OldDup ${RUN_TAG}`,
      phone: dupPhoneClean,
      payment: { status: 'created' }
    });
    const newerActiveDraft = await makeBookOrder('20', {
      customerName: `NewLead ${RUN_TAG}`,
      phone: dupPhoneClean,
      payment: { status: 'created' }
    });
    await BookOrder.collection.updateOne(
      { _id: olderDupDraft._id },
      { $set: { createdAt: new Date(Date.now() - 60 * 60 * 1000) } }
    );

    const staleExpiredDraft = await makeBookOrder('21', {
      customerName: `ExpiredLead ${RUN_TAG}`,
      phone: `9522${uniqueDigits.slice(0, 6)}`,
      payment: { status: 'created' }
    });
    await BookOrder.collection.updateOne(
      { _id: staleExpiredDraft._id },
      { $set: { createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000) } }
    );

    const cleanupStats = await cleanupDuplicateAndStaleBookDrafts({ expireAfterDays: 7 });
    assert.ok(cleanupStats.duplicateArchived >= 1, 'Older duplicate unpaid draft must be soft-archived');
    assert.ok(cleanupStats.expiredArchived >= 1, 'Stale >7d unpaid draft must be soft-archived');

    const olderDupReloaded = await BookOrder.findOne({ orderId: olderDupDraft.orderId }).lean();
    const newerLeadReloaded = await BookOrder.findOne({ orderId: newerActiveDraft.orderId }).lean();
    const expiredReloaded = await BookOrder.findOne({ orderId: staleExpiredDraft.orderId }).lean();
    assert.strictEqual(olderDupReloaded.fulfillment.status, 'cancelled');
    assert.strictEqual(newerLeadReloaded.fulfillment.status, 'pending_packing');
    assert.strictEqual(expiredReloaded.fulfillment.status, 'cancelled');

    const pendingListCheck = await bookService.getAdminOrders({
      status: 'payment_pending',
      search: dupPhoneClean,
      isSuperAdmin: true
    });
    const pendingListIds = pendingListCheck.orders.map((o) => o.orderId);
    assert.ok(pendingListIds.includes(newerActiveDraft.orderId), 'Latest active lead must remain visible');
    assert.ok(!pendingListIds.includes(olderDupDraft.orderId), 'Archived duplicate draft must not clutter pending leads');

    const archivedListCheck = await bookService.getAdminOrders({
      status: 'archived',
      search: dupPhoneClean,
      isSuperAdmin: true
    });
    assert.ok(
      archivedListCheck.orders.some((o) => o.orderId === olderDupDraft.orderId),
      'archived filter must surface soft-archived drafts for audit'
    );

    const activeAllCheck = await bookService.getAdminOrders({
      status: 'all',
      search: dupPhoneClean,
      isSuperAdmin: true
    });
    assert.ok(
      !activeAllCheck.orders.some((o) => o.orderId === olderDupDraft.orderId),
      'active all filter must exclude archived duplicate drafts'
    );

    const latePaidRes = await captureBookOrderPayment(expiredReloaded, {
      razorpayOrderId: `order_late_${RUN_TAG}`,
      razorpayPaymentId: `pay_late_${RUN_TAG}`,
      paymentEntity: {
        id: `pay_late_${RUN_TAG}`,
        order_id: `order_late_${RUN_TAG}`,
        amount: 24900,
        currency: 'INR',
        status: 'captured',
        method: 'upi',
        created_at: Math.floor(Date.now() / 1000)
      },
      sendWhatsApp: false,
      skipLiveFetch: true
    });
    assert.strictEqual(latePaidRes.order.payment.status, 'captured');
    assert.strictEqual(latePaidRes.order.fulfillment.status, 'pending_packing', 'Late payment on auto-archived draft must restore fulfillment to pending_packing');

    console.log('✓ Safe draft archiving (superseded/duplicate/expired), archived filter, active exclusion & late-capture restore passed.');

    // =========================================================================
    // 9. Dispatch WhatsApp (edkl_book_dispatched_nandan_v1) Synchronous Return & Payload Check
    // =========================================================================
    bookWhatsAppService.sendMessage = originalSendMessage;
    const waTestOrder = await makeBookOrder('22', {
      customerName: `Jaynesh   Patel ${RUN_TAG}`,
      phone: `9588${uniqueDigits.slice(0, 6)}`,
      payment: { status: 'captured' },
      fulfillment: { status: 'pending_packing' }
    });
    const waFulfillRes = await bookService.fulfillOrder(waTestOrder.orderId, {
      status: 'shipped',
      courierName: 'Nandan Courier Limited',
      trackingNumber: '3889262044888',
      sendWhatsApp: true
    });
    assert.strictEqual(waFulfillRes.success, true);
    assert.ok(waFulfillRes.whatsappResult, 'fulfillOrder must return whatsappResult synchronously when sendWhatsApp=true');
    assert.strictEqual(waFulfillRes.whatsappResult.success, true, 'fulfillOrder dispatch WhatsApp must succeed in test mode');

    const waTestOrderAfter = await BookOrder.findOne({ orderId: waTestOrder.orderId }).lean();
    assert.strictEqual(waTestOrderAfter.whatsapp?.shippingUpdateSent, true, 'shippingUpdateSent flag must become true');

    const waLedger = await WhatsappMessage.findOne({
      inquiryId: waTestOrder.orderId,
      templateName: 'edkl_book_dispatched_nandan_v1'
    }).lean();
    assert.ok(waLedger, 'WhatsappMessage ledger entry must exist for edkl_book_dispatched_nandan_v1');
    assert.strictEqual(waLedger.templateLanguage, 'gu');
    assert.strictEqual(waLedger.status, 'SENT');
    assert.strictEqual(waLedger.trigger, 'book_order_dispatched');

    // Verify re-sending on trackingNumber change and explicit forceWhatsApp
    const waChangedRes = await bookService.fulfillOrder(waTestOrder.orderId, {
      status: 'shipped',
      courierName: 'Nandan Courier Limited',
      trackingNumber: '3889262044999',
      sendWhatsApp: true
    });
    assert.strictEqual(waChangedRes.trackingNumberChanged, true);
    assert.strictEqual(waChangedRes.whatsappResult?.success, true);
    assert.ok(!waChangedRes.whatsappResult?.alreadySent, 'Changed AWB must trigger fresh WhatsApp send');

    const waForcedRes = await bookService.fulfillOrder(waTestOrder.orderId, {
      status: 'shipped',
      courierName: 'Nandan Courier Limited',
      trackingNumber: '3889262044999',
      sendWhatsApp: true,
      forceWhatsApp: true
    });
    assert.strictEqual(waForcedRes.whatsappResult?.success, true);
    assert.ok(!waForcedRes.whatsappResult?.alreadySent, 'Explicit forceWhatsApp must allow resending test/dispatch message');

    // Verify exact Meta Graph API JSON payload includes BOTH 4-param BODY and 1-param URL BUTTON (prevents #131008)
    let capturedMetaPayload = null;
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      if (String(url).includes('graph.facebook.com')) {
        capturedMetaPayload = JSON.parse(init.body);
        return {
          ok: true,
          status: 200,
          json: async () => ({ messages: [{ id: `wamid.MOCK_CAPTURE_${RUN_TAG}` }] })
        };
      }
      return origFetch(url, init);
    };
    try {
      const payloadTestRes = await sendUtilityTemplate({
        templateKey: 'edkl_book_dispatched_nandan_v1',
        languageCode: 'gu',
        recipientPhone: env.WHATSAPP_TEST_RECIPIENTS[0] || '918320594829',
        inquiryId: waTestOrder.orderId,
        customerId: waTestOrder.orderId,
        trigger: 'book_order_dispatched',
        executionSource: 'MANUAL_ADMIN',
        providerMode: 'META',
        idempotencyKey: `payload_verify_${waTestOrder.orderId}_${RUN_TAG}`,
        variables: {
          customerName: 'Jaynesh\n   Patel',
          orderId: waTestOrder.orderId,
          inquiryId: waTestOrder.orderId,
          courierName: 'Nandan Courier Limited',
          trackingNumber: '3889262044888'
        }
      });
      assert.strictEqual(payloadTestRes.success, true, 'Meta payload capture test must succeed');
      assert.ok(capturedMetaPayload, 'Meta Graph API payload must be constructed');
      const bodyComp = capturedMetaPayload.template.components.find((c) => c.type === 'body');
      const btnComp = capturedMetaPayload.template.components.find((c) => c.type === 'button');
      assert.ok(bodyComp && bodyComp.parameters.length === 4, 'Body must have 4 template variables');
      assert.strictEqual(bodyComp.parameters[0].text, 'Jaynesh Patel', 'Newlines/extra spaces must be sanitized for Meta');
      assert.ok(btnComp && btnComp.sub_type === 'url' && btnComp.index === '0', 'URL button component must be included');
      assert.strictEqual(btnComp.parameters[0].text, waTestOrder.orderId, 'Track Order URL button param must equal orderId');
    } finally {
      globalThis.fetch = origFetch;
    }

    console.log('✓ Dispatch WhatsApp synchronous reporting & edkl_book_dispatched_nandan_v1 payload/ledger verification passed.');

    console.log('\n🎉 ALL BOOK ORDER SEARCH, AUTO-SYNC, DRAFT HYGIENE & NANDAN COURIER LOGISTICS TESTS PASSED!');
  } finally {
    bookWhatsAppService.sendMessage = originalSendMessage;
    if (createdOrderIds.length > 0) {
      await WhatsappMessage.deleteMany({ inquiryId: { $in: createdOrderIds } });
      await WhatsappConversation.deleteMany({ inquiryId: { $in: createdOrderIds } });
      await BookOrder.deleteMany({ orderId: { $in: createdOrderIds } });
    }
    if (createdEventIds.length > 0) {
      await WebhookEvent.deleteMany({ provider: 'razorpay', eventId: { $in: createdEventIds } });
    }
    await mongoose.disconnect();
  }
}

runTests().catch((err) => {
  console.error('❌ Test failure:', err);
  process.exit(1);
});
