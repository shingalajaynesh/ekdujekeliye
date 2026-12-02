import { BookOrder } from '../../models/BookOrder.js';
import { BookFeedback } from '../../models/BookFeedback.js';
import { getNextSequence } from '../../models/Counter.js';
import { createRazorpayOrder, verifyCheckoutSignature, getRazorpayKeyId, fetchOrder } from '../../integrations/razorpay/razorpay.service.js';
import { env } from '../../config/env.js';
import { bookWhatsAppService } from './bookWhatsApp.service.js';
import {
  captureBookOrderPayment,
  reconcileOrderWithRazorpay,
  finalizeBookOrderWebhook,
  reconcilePendingBookOrders,
  reconcileAllWithRazorpay,
  verifyOrderManuallyWithRazorpay,
  autoSyncBookOrdersWithRazorpay,
  normalizePhone10
} from './bookPaymentReconcile.service.js';

export const NANDAN_COURIER_TRACKING_URL = 'https://shreenandancourier.com/';
export const DEFAULT_COURIER_NAME = 'Nandan Courier Limited';
const THIRTY_MINUTES_MS = 30 * 60 * 1000;

export function normalizeTrackingNumber(rawValue) {
  if (rawValue === undefined || rawValue === null) return undefined;
  return String(rawValue)
    .trim()
    .toUpperCase()
    .replace(/\s+(?:DX|NDX|PC)$/i, '')
    .replace(/\s+/g, '');
}

function resolveTrackingPortalUrl(courierName) {
  const upper = String(courierName || '').toUpperCase();
  if (upper.includes('NANDAN')) return NANDAN_COURIER_TRACKING_URL;
  return '';
}

function normalizeMatchText(val) {
  return String(val || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const HONORIFIC_WORDS = new Set(['mr', 'mrs', 'ms', 'miss', 'dr', 'shri', 'smt', 'bhai', 'ben', 'kumar', 'kumari', 'ji']);

function stripIndianAffixes(tokens = []) {
  const out = [];
  for (const raw of tokens) {
    if (!raw || HONORIFIC_WORDS.has(raw)) continue;
    const stripped = raw.replace(/(?:kumari|kumar|bhai|ben|ji)$/i, '');
    out.push(stripped.length >= 3 ? stripped : raw);
  }
  return out;
}

function phoneticToken(token) {
  return String(token || '')
    .toLowerCase()
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/aa/g, 'a')
    .replace(/sh/g, 's')
    .replace(/ph/g, 'f')
    .replace(/bh/g, 'b')
    .replace(/dh/g, 'd')
    .replace(/th/g, 't')
    .replace(/kh/g, 'k')
    .replace(/gh/g, 'g')
    .replace(/jh/g, 'j')
    .replace(/ch/g, 'c')
    .replace(/w/g, 'v')
    .replace(/z/g, 'j')
    .replace(/q/g, 'k')
    .replace(/([a-z])\1+/g, '$1');
}

function levenshteinDistance(a, b) {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

function tokensFuzzyMatch(pA, pB) {
  if (!pA || !pB) return false;
  if (pA === pB) return true;
  const minLen = Math.min(pA.length, pB.length);
  if (minLen < 3) return false;
  const dist = levenshteinDistance(pA, pB);
  if (minLen >= 7) return dist <= 2;
  if (minLen >= 4) return dist <= 1;
  return false;
}

function sortedMatchTokens(tokens = []) {
  return [...tokens].filter(Boolean).sort().join(' ');
}

function resolveFulfillmentCourierFields({ courierName, trackingNumber, trackingUrl, existingCourier = '' } = {}) {
  const resolvedCourier = (courierName && String(courierName).trim()) || existingCourier || DEFAULT_COURIER_NAME;
  const cleanTrackingNumber = normalizeTrackingNumber(trackingNumber);
  let cleanTrackingUrl = trackingUrl !== undefined && trackingUrl !== null
    ? String(trackingUrl).trim()
    : undefined;

  if (!cleanTrackingUrl && cleanTrackingNumber) {
    const autoPortalUrl = resolveTrackingPortalUrl(resolvedCourier);
    if (autoPortalUrl) {
      cleanTrackingUrl = autoPortalUrl;
    }
  }

  return {
    courierName: resolvedCourier,
    trackingNumber: cleanTrackingNumber,
    trackingUrl: cleanTrackingUrl
  };
}

export const BOOK_CATALOG = {
  title: 'એક દૂજે કે લિયે',
  titleEnglish: 'Ek Duje Ke Liye',
  subtitle: 'દાંપત્ય જીવન પર સોનેરી સમજ આપતું પુસ્તક',
  author: 'મનીષ વઘાસિયા (માનસ)',
  authorEnglish: 'Manish Vaghasiya (Manas)',
  authorRole: 'Relationship Coach',
  isbn: '978-81-955350-3-3',
  publisher: 'Genius Motivational Books / માનસ',
  language: 'Gujarati',
  unitPrice: 199,
  shippingFee: 50,
  totalPrice: 249,
  currency: 'INR',
  coverImages: {
    front: '/images/book/front-cover.jpg',
    back: '/images/book/back-cover.jpg',
    author: '/images/book/author-manish.jpg',
    fullSpread: '/images/book/full-cover-spread.jpg'
  },
  keyThemes: [
    'સંયુક્ત કુટુંબના સમન્વયથી લઈને બેડરૂમની આત્મીયતા સુધીની સોનેરી સમજ',
    'લગ્નજીવનમાંથી ખોવાયેલો રોમાંચ અને પહેલો પ્રેમ પાછો લાવવાની ચાવી',
    'બાળઉછેરની ચિંતાઓ અને આર્થિક આયોજનમાં જીવનસાથી સાથે અડગ જોડાણ',
    'જીવનના કપરા પડકારો વચ્ચે એકબીજાનો અડગ હાથ પકડી રાખવાની જીવંત સંજીવની'
  ]
};

/**
 * Sanitize cell to prevent CSV / Excel formula injection (Rule 07)
 */
function sanitizeCsvCell(value) {
  if (value === null || value === undefined) return '';
  let s = String(value).trim();
  if (/^[=+\-@]/.test(s)) {
    s = `'${s}`;
  }
  return s.replace(/"/g, '""');
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildIstDateCondition({ dateRange, startDate, endDate }) {
  if (!startDate && !endDate && (!dateRange || dateRange === 'all')) {
    return null;
  }

  const dateCondition = {};
  const now = new Date();
  const istToday = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);
  const startOfToday = new Date(`${istToday}T00:00:00+05:30`);
  const endOfToday = new Date(`${istToday}T23:59:59.999+05:30`);

  if (dateRange === 'today') {
    dateCondition.$gte = startOfToday;
    dateCondition.$lte = endOfToday;
  } else if (dateRange === 'yesterday') {
    const yesterday = new Date(startOfToday.getTime() - 24 * 60 * 60 * 1000);
    const istYesterday = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(yesterday);
    dateCondition.$gte = new Date(`${istYesterday}T00:00:00+05:30`);
    dateCondition.$lte = new Date(`${istYesterday}T23:59:59.999+05:30`);
  } else if (dateRange === '7d' || dateRange === 'last_7_days') {
    const past7 = new Date(startOfToday.getTime() - 6 * 24 * 60 * 60 * 1000);
    const istPast7 = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(past7);
    dateCondition.$gte = new Date(`${istPast7}T00:00:00+05:30`);
    dateCondition.$lte = endOfToday;
  } else if (dateRange === '30d' || dateRange === 'last_30_days') {
    const past30 = new Date(startOfToday.getTime() - 29 * 24 * 60 * 60 * 1000);
    const istPast30 = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(past30);
    dateCondition.$gte = new Date(`${istPast30}T00:00:00+05:30`);
    dateCondition.$lte = endOfToday;
  } else if (dateRange === 'this_month') {
    const [year, month] = istToday.split('-');
    dateCondition.$gte = new Date(`${year}-${month}-01T00:00:00+05:30`);
    dateCondition.$lte = endOfToday;
  } else if (startDate || endDate) {
    if (startDate) {
      const sDate = String(startDate).split('T')[0];
      const parsedStart = new Date(`${sDate}T00:00:00+05:30`);
      if (!isNaN(parsedStart.getTime())) {
        dateCondition.$gte = parsedStart;
      }
    }
    if (endDate) {
      const eDate = String(endDate).split('T')[0];
      const parsedEnd = new Date(`${eDate}T23:59:59.999+05:30`);
      if (!isNaN(parsedEnd.getTime())) {
        dateCondition.$lte = parsedEnd;
      }
    }
  }

  return Object.keys(dateCondition).length > 0 ? dateCondition : null;
}

function buildSearchCondition(search) {
  const raw = typeof search === 'string' ? search.trim().slice(0, 100) : '';
  if (!raw) return null;

  const escaped = escapeRegex(raw);
  const fullRegex = new RegExp(escaped, 'i');
  const digitsOnly = raw.replace(/\D/g, '');

  const orConditions = [
    { orderId: fullRegex },
    { customerName: fullRegex },
    { phone: fullRegex },
    { alternatePhone: fullRegex },
    { email: fullRegex },
    { 'shippingAddress.addressLine1': fullRegex },
    { 'shippingAddress.addressLine2': fullRegex },
    { 'shippingAddress.city': fullRegex },
    { 'shippingAddress.state': fullRegex },
    { 'shippingAddress.pincode': fullRegex },
    { 'fulfillment.trackingNumber': fullRegex },
    { 'fulfillment.courierName': fullRegex },
    { 'payment.razorpayPaymentId': fullRegex },
    { 'payment.razorpayOrderId': fullRegex },
    { 'payment.rawResponse.utr': fullRegex }
  ];

  // Handle formatted phones like "+91 98765 43210" or "91-9876543210"
  if (digitsOnly.length >= 6) {
    const phoneToken = digitsOnly.length >= 10 ? digitsOnly.slice(-10) : digitsOnly;
    const phoneRegex = new RegExp(escapeRegex(phoneToken));
    orConditions.push(
      { phone: phoneRegex },
      { alternatePhone: phoneRegex },
      { 'shippingAddress.pincode': phoneRegex }
    );
  }

  // Handle multi-word searches like "Rahul Surat" or "Manish Patel"
  const words = raw.split(/\s+/).filter(Boolean).slice(0, 4);
  if (words.length >= 2 && digitsOnly.length < 6) {
    const wordAndClauses = words.map((word) => {
      const wRegex = new RegExp(escapeRegex(word), 'i');
      return {
        $or: [
          { orderId: wRegex },
          { customerName: wRegex },
          { phone: wRegex },
          { alternatePhone: wRegex },
          { email: wRegex },
          { 'shippingAddress.addressLine1': wRegex },
          { 'shippingAddress.addressLine2': wRegex },
          { 'shippingAddress.city': wRegex },
          { 'shippingAddress.state': wRegex },
          { 'shippingAddress.pincode': wRegex },
          { 'fulfillment.trackingNumber': wRegex }
        ]
      };
    });
    return {
      $or: [
        { $or: orConditions },
        { $and: wordAndClauses }
      ]
    };
  }

  return { $or: orConditions };
}

function buildStatusCondition(status) {
  if (!status || status === 'all') {
    return { 'fulfillment.status': { $ne: 'cancelled' } };
  }
  if (status === 'paid') {
    return { 'payment.status': 'captured' };
  }
  if (status === 'archived') {
    return {
      'payment.status': { $in: ['created', 'failed', 'refunded'] },
      'fulfillment.status': 'cancelled'
    };
  }
  if (status === 'unprinted') {
    return {
      'payment.status': 'captured',
      'fulfillment.isPrinted': { $ne: true },
      'fulfillment.status': { $nin: ['shipped', 'delivered', 'cancelled'] }
    };
  }
  if (status === 'printed') {
    return {
      'payment.status': 'captured',
      'fulfillment.isPrinted': true
    };
  }
  if (status === 'needs_dispatch') {
    return {
      'payment.status': 'captured',
      'fulfillment.status': { $in: ['pending_packing', 'packed'] }
    };
  }
  if (status === 'shipped') {
    return { 'fulfillment.status': 'shipped' };
  }
  if (status === 'delivered') {
    return { 'fulfillment.status': 'delivered' };
  }
  if (status === 'payment_pending') {
    return {
      'payment.status': { $in: ['created', 'failed'] },
      'fulfillment.status': { $ne: 'cancelled' }
    };
  }
  return { 'fulfillment.status': status };
}

export function buildAdminOrdersQuery({ status, search, dateRange, startDate, endDate } = {}) {
  const query = { ...buildStatusCondition(status) };
  const dateCondition = buildIstDateCondition({ dateRange, startDate, endDate });
  if (dateCondition) {
    query.createdAt = dateCondition;
  }
  const searchCondition = buildSearchCondition(search);
  if (searchCondition) {
    Object.assign(query, searchCondition);
  }
  return query;
}

export const bookService = {
  /**
   * Get public book catalog and pricing metadata
   */
  getCatalog() {
    return {
      success: true,
      catalog: BOOK_CATALOG
    };
  },

  /**
   * Create a new draft book order and initiate Razorpay checkout
   */
  async createOrder({
    customerName,
    phone,
    alternatePhone = '',
    email = '',
    addressLine1,
    addressLine2 = '',
    landmark = '',
    city,
    state = 'Gujarat',
    pincode,
    quantity = 1
  }) {
    if (!customerName || !customerName.trim()) {
      throw new Error('Customer name is required');
    }
    const cleanPhone = String(phone || '').replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      throw new Error('A valid 10-digit mobile number is required');
    }
    if (!addressLine1 || !addressLine1.trim()) {
      throw new Error('Flat / House / Building address is required');
    }
    if (!city || !city.trim()) {
      throw new Error('City is required');
    }
    if (!pincode || !pincode.trim() || !/^\d{6}$/.test(pincode.trim())) {
      throw new Error('Valid 6-digit PIN code is required');
    }

    const qty = Math.max(1, parseInt(quantity, 10) || 1);
    const unitPrice = BOOK_CATALOG.unitPrice; // 199
    const bookSubtotal = unitPrice * qty;
    const shippingFee = BOOK_CATALOG.shippingFee; // 50
    const totalAmount = bookSubtotal + shippingFee; // 249 for 1 copy

    // Deduplicate rapid retries within 30 mins for the same 10-digit phone & quantity
    const phone10 = normalizePhone10(cleanPhone);
    let bookOrder = null;
    if (phone10.length === 10) {
      const recentWindow = new Date(Date.now() - THIRTY_MINUTES_MS);
      const recentDraft = await BookOrder.findOne({
        phone: { $regex: `${escapeRegex(phone10)}$` },
        'pricing.quantity': qty,
        'payment.status': { $in: ['created', 'failed'] },
        createdAt: { $gte: recentWindow }
      }).sort({ createdAt: -1 });

      if (recentDraft) {
        const reconciled = await reconcileOrderWithRazorpay(recentDraft).catch(() => null);
        if (reconciled && reconciled.payment?.status === 'captured') {
          return {
            success: true,
            alreadyPaid: true,
            orderId: reconciled.orderId,
            trackingUrl: `/book/track/${reconciled.orderId}`
          };
        }

        // Reuse draft and update latest shipping details instead of creating a duplicate order row
        recentDraft.customerName = customerName.trim();
        recentDraft.phone = cleanPhone;
        recentDraft.alternatePhone = alternatePhone ? String(alternatePhone).trim() : '';
        recentDraft.email = email ? String(email).trim().toLowerCase() : '';
        recentDraft.shippingAddress = {
          addressLine1: addressLine1.trim(),
          addressLine2: addressLine2 ? addressLine2.trim() : '',
          landmark: landmark ? landmark.trim() : '',
          city: city.trim(),
          state: state.trim() || 'Gujarat',
          pincode: pincode.trim()
        };
        if (recentDraft.payment?.razorpayOrderId) {
          await recentDraft.save();
          return {
            success: true,
            reusedDraft: true,
            orderId: recentDraft.orderId,
            razorpayOrderId: recentDraft.payment.razorpayOrderId,
            amount: totalAmount,
            currency: 'INR',
            keyId: getRazorpayKeyId(),
            customer: {
              name: recentDraft.customerName,
              phone: recentDraft.phone,
              email: recentDraft.email
            }
          };
        }
        bookOrder = recentDraft;
      }
    }

    const orderId = bookOrder?.orderId || `EDK-BK-${10000 + Number(await getNextSequence('book_orders'))}`;

    // Create Razorpay standard checkout order
    const razorpayOrder = await createRazorpayOrder({
      inquiryId: orderId,
      amount: totalAmount,
      currency: 'INR',
      notes: {
        orderId,
        type: 'book_order',
        customerName: customerName.trim(),
        phone: cleanPhone,
        city: city.trim(),
        pincode: pincode.trim()
      }
    });

    if (bookOrder) {
      bookOrder.payment = {
        ...(bookOrder.payment || {}),
        provider: 'razorpay',
        razorpayOrderId: razorpayOrder.id,
        status: 'created'
      };
      await bookOrder.save();
    } else {
      bookOrder = await BookOrder.create({
        orderId,
        customerName: customerName.trim(),
        phone: cleanPhone,
        alternatePhone: alternatePhone ? String(alternatePhone).trim() : '',
        email: email ? String(email).trim().toLowerCase() : '',
        shippingAddress: {
          addressLine1: addressLine1.trim(),
          addressLine2: addressLine2 ? addressLine2.trim() : '',
          landmark: landmark ? landmark.trim() : '',
          city: city.trim(),
          state: state.trim() || 'Gujarat',
          pincode: pincode.trim()
        },
        pricing: {
          quantity: qty,
          unitPrice,
          bookSubtotal,
          shippingFee,
          totalAmount,
          currency: 'INR'
        },
        payment: {
          provider: 'razorpay',
          razorpayOrderId: razorpayOrder.id,
          status: 'created'
        },
        fulfillment: {
          status: 'pending_packing'
        }
      });
    }

    return {
      success: true,
      orderId: bookOrder.orderId,
      razorpayOrderId: razorpayOrder.id,
      amount: totalAmount,
      currency: 'INR',
      keyId: getRazorpayKeyId(),
      customer: {
        name: bookOrder.customerName,
        phone: bookOrder.phone,
        email: bookOrder.email
      }
    };
  },

  /**
   * Verify Razorpay payment signature and capture order
   */
  async verifyPayment({ orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature }) {
    if (!razorpay_order_id || !razorpay_payment_id) {
      throw new Error('Missing payment verification details');
    }

    const cleanOrderId = orderId ? String(orderId).trim().toUpperCase() : '';
    const order = await BookOrder.findOne(
      cleanOrderId
        ? {
            $or: [
              { orderId: cleanOrderId },
              { 'payment.razorpayOrderId': razorpay_order_id }
            ]
          }
        : { 'payment.razorpayOrderId': razorpay_order_id }
    );

    if (!order) {
      throw new Error(`Book order with ID ${orderId || razorpay_order_id} not found`);
    }

    if (cleanOrderId && order.orderId !== cleanOrderId) {
      throw new Error(`Razorpay order ${razorpay_order_id} does not belong to order ${cleanOrderId}`);
    }

    // Idempotent: If already captured, return immediately
    if (order.payment.status === 'captured') {
      return {
        success: true,
        alreadyCaptured: true,
        orderId: order.orderId,
        status: order.fulfillment.status,
        trackingUrl: `/book/track/${order.orderId}`
      };
    }

    // Verify signature
    const isValid = verifyCheckoutSignature({
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    });

    if (!isValid) {
      // Preserve retry eligibility (do not hide order from pending/retry flows)
      await BookOrder.updateOne(
        { _id: order._id, 'payment.status': { $ne: 'captured' } },
        {
          $set: {
            'payment.rawResponse': {
              ...(order.payment?.rawResponse || {}),
              lastVerifyError: 'Razorpay signature verification failed',
              lastFailedPaymentId: razorpay_payment_id,
              lastVerifyFailedAt: new Date().toISOString()
            }
          }
        }
      );
      throw new Error('Razorpay signature verification failed');
    }

    const capRes = await captureBookOrderPayment(order, {
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
      verifiedVia: 'checkout_verify',
      sendWhatsApp: true
    });

    const finalOrder = capRes.order || order;
    return {
      success: true,
      alreadyCaptured: capRes.alreadyCaptured,
      orderId: finalOrder.orderId,
      paymentId: razorpay_payment_id,
      amount: finalOrder.pricing.totalAmount,
      trackingUrl: `/book/track/${finalOrder.orderId}`
    };
  },

  /**
   * Public tracking lookup (sanitized, safe for unauthenticated queries)
   * Self-heals pending Razorpay orders against Razorpay before returning status.
   */
  async getOrderTracking(orderId) {
    if (!orderId) {
      throw new Error('Order ID is required');
    }

    let order = await BookOrder.findOne({
      orderId: String(orderId).trim().toUpperCase()
    });

    if (!order) {
      return { success: false, error: 'Order not found' };
    }

    // Self-heal: if still unpaid, verify direct razorpayOrderId AND recent feed automatically
    if (order.payment?.status !== 'captured' && order.payment?.status !== 'refunded') {
      let healed = false;
      if (order.payment?.razorpayOrderId) {
        const reconciled = await reconcileOrderWithRazorpay(order);
        if (reconciled) {
          order = reconciled;
          healed = order.payment?.status === 'captured';
        }
      }
      if (!healed) {
        await autoSyncBookOrdersWithRazorpay({ scanPages: 1, timeoutMs: 2000 }).catch(() => null);
        const refreshed = await BookOrder.findOne({ orderId: order.orderId });
        if (refreshed) {
          order = refreshed;
        }
      }
    }

    // First name only for privacy
    const firstName = order.customerName.split(' ')[0] || order.customerName;
    const destinationAddress = [
      order.shippingAddress?.addressLine1,
      order.shippingAddress?.addressLine2,
      order.shippingAddress?.landmark ? `(Near ${order.shippingAddress.landmark})` : ''
    ].filter(Boolean).join(', ');

    return {
      success: true,
      order: {
        orderId: order.orderId,
        firstName,
        customerName: order.customerName,
        phone: order.phone,
        destinationAddress,
        destinationCity: order.shippingAddress.city,
        destinationState: order.shippingAddress.state,
        pincode: order.shippingAddress.pincode,
        quantity: order.pricing.quantity,
        totalAmount: order.pricing.totalAmount,
        paymentStatus: order.payment.status,
        paidAt: order.payment.capturedAt,
        hasFeedback: Boolean(order.feedback?.rating),
        createdAt: order.createdAt,
        fulfillment: {
          status: order.fulfillment.status,
          courierName: order.fulfillment.courierName,
          trackingNumber: order.fulfillment.trackingNumber,
          trackingUrl: order.fulfillment.trackingUrl,
          shippedAt: order.fulfillment.shippedAt,
          deliveredAt: order.fulfillment.deliveredAt
        }
      }
    };
  },

  /**
   * Public: Resume or initialize Razorpay checkout for an existing draft order
   */
  async initiatePayment(orderId) {
    if (!orderId) {
      throw new Error('Order ID is required');
    }

    const cleanOrderId = String(orderId).trim().toUpperCase();
    let order = await BookOrder.findOne({ orderId: cleanOrderId });
    if (!order) {
      throw new Error(`Book order with ID ${orderId} not found`);
    }

    if (order.payment?.status !== 'captured' && order.payment?.razorpayOrderId) {
      const reconciled = await reconcileOrderWithRazorpay(order);
      if (reconciled) {
        order = reconciled;
      }
    }

    if (order.payment.status === 'captured') {
      return {
        success: true,
        alreadyPaid: true,
        orderId: order.orderId,
        trackingUrl: `/book/track/${order.orderId}`
      };
    }

    const expectedPaise = Math.round(Number(order.pricing?.totalAmount || 0) * 100);
    let razorpayOrderId = order.payment.razorpayOrderId;
    let shouldCreateFresh = !razorpayOrderId;

    if (razorpayOrderId && env.RAZORPAY_MODE !== 'mock' && !String(razorpayOrderId).startsWith('order_mock_')) {
      try {
        const existingRzpOrder = await fetchOrder(razorpayOrderId);
        const isPending = existingRzpOrder && (existingRzpOrder.status === 'created' || existingRzpOrder.status === 'attempted');
        const isAmountMatch = existingRzpOrder && Number(existingRzpOrder.amount) === expectedPaise;
        if (!isPending || !isAmountMatch) {
          shouldCreateFresh = true;
        }
      } catch {
        // Keep existing order on transient network issue unless explicitly missing
      }
    }

    if (shouldCreateFresh) {
      const razorpayOrder = await createRazorpayOrder({
        inquiryId: order.orderId,
        amount: order.pricing.totalAmount,
        currency: 'INR',
        notes: {
          orderId: order.orderId,
          type: 'book_order_retry',
          customerName: order.customerName,
          phone: order.phone
        }
      });
      razorpayOrderId = razorpayOrder.id;
      order.payment.razorpayOrderId = razorpayOrderId;
      await order.save();
    }

    return {
      success: true,
      orderId: order.orderId,
      razorpayOrderId,
      amount: order.pricing.totalAmount,
      currency: 'INR',
      keyId: getRazorpayKeyId(),
      customer: {
        name: order.customerName,
        phone: order.phone,
        email: order.email || ''
      }
    };
  },

  /**
   * Admin: List book orders with filters & summary statistics
   */
  async getAdminOrders({ status, search, dateRange, startDate, endDate, sortBy = 'createdAt', sortOrder = 'desc', page = 1, limit = 25, isSuperAdmin = false }) {
    const parsedPage = parseInt(page, 10);
    const parsedLimit = parseInt(limit, 10);
    const pageNum = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
    const limitNum = Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.min(1000, parsedLimit) : 25;
    const skip = (pageNum - 1) * limitNum;

    // Silent auto-sync with Razorpay on primary list load (20s cooldown, bounded to 2.5s so admin never waits)
    if (pageNum === 1) {
      await autoSyncBookOrdersWithRazorpay({
        scanPages: 1,
        timeoutMs: 2500
      }).catch(() => null);
    }

    const query = buildAdminOrdersQuery({ status, search, dateRange, startDate, endDate });

    // Aggregate stats respecting the active date range filter if specified
    const statsPipeline = [];
    if (query.createdAt) {
      statsPipeline.push({ $match: { createdAt: query.createdAt } });
    }
    statsPipeline.push({
      $group: {
        _id: null,
        totalOrders: {
          $sum: { $cond: [{ $ne: ['$fulfillment.status', 'cancelled'] }, 1, 0] }
        },
        archivedDrafts: {
          $sum: { $cond: [{ $eq: ['$fulfillment.status', 'cancelled'] }, 1, 0] }
        },
        totalCapturedOrders: {
          $sum: { $cond: [{ $eq: ['$payment.status', 'captured'] }, 1, 0] }
        },
        paymentPending: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $in: ['$payment.status', ['created', 'failed']] },
                  { $ne: ['$fulfillment.status', 'cancelled'] }
                ]
              },
              1,
              0
            ]
          }
        },
        unprinted: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ['$payment.status', 'captured'] },
                  { $ne: ['$fulfillment.isPrinted', true] },
                  { $not: [{ $in: ['$fulfillment.status', ['shipped', 'delivered', 'cancelled']] }] }
                ]
              },
              1,
              0
            ]
          }
        },
        printed: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ['$payment.status', 'captured'] },
                  { $eq: ['$fulfillment.isPrinted', true] }
                ]
              },
              1,
              0
            ]
          }
        },
        totalRevenue: {
          $sum: {
            $cond: [
              { $eq: ['$payment.status', 'captured'] },
              '$pricing.totalAmount',
              0
            ]
          }
        },
        needsDispatch: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ['$payment.status', 'captured'] },
                  { $in: ['$fulfillment.status', ['pending_packing', 'packed']] }
                ]
              },
              1,
              0
            ]
          }
        },
        shipped: {
          $sum: {
            $cond: [{ $eq: ['$fulfillment.status', 'shipped'] }, 1, 0]
          }
        },
        delivered: {
          $sum: {
            $cond: [{ $eq: ['$fulfillment.status', 'delivered'] }, 1, 0]
          }
        }
      }
    });

    const dir = String(sortOrder || '').toLowerCase() === 'asc' ? 1 : -1;
    const SORT_SPEC_MAP = {
      createdAt: { createdAt: dir },
      orderId: { orderId: dir },
      customerName: { customerName: dir, createdAt: -1 },
      city: { 'shippingAddress.city': dir, createdAt: -1 },
      amount: { 'pricing.totalAmount': dir, 'pricing.quantity': dir, createdAt: -1 },
      status: { 'fulfillment.status': dir, createdAt: -1 },
      print: { 'fulfillment.isPrinted': dir, createdAt: -1 }
    };
    const resolvedSortKey = Object.prototype.hasOwnProperty.call(SORT_SPEC_MAP, sortBy) ? sortBy : 'createdAt';
    const sortSpec = SORT_SPEC_MAP[resolvedSortKey];

    let ordersQuery = BookOrder.find(query).sort(sortSpec).skip(skip).limit(limitNum);
    if (['customerName', 'city', 'orderId', 'status'].includes(resolvedSortKey)) {
      ordersQuery = ordersQuery.collation({ locale: 'en', strength: 2 });
    }

    const [rawOrders, total, stats] = await Promise.all([
      ordersQuery.lean(),
      BookOrder.countDocuments(query),
      BookOrder.aggregate(statsPipeline)
    ]);

    // Annotate unpaid draft attempts whose customer phone already has a confirmed/captured order
    let orders = rawOrders;
    const unpaidPhones = Array.from(
      new Set(
        rawOrders
          .filter((o) => o.payment?.status !== 'captured' && o.payment?.status !== 'refunded')
          .map((o) => normalizePhone10(o.phone))
          .filter((p) => p.length === 10)
      )
    );

    if (unpaidPhones.length > 0) {
      const capturedMatches = await BookOrder.find({
        'payment.status': 'captured',
        phone: { $in: unpaidPhones.map((p) => new RegExp(`${escapeRegex(p)}$`)) }
      })
        .select('orderId phone createdAt')
        .sort({ createdAt: -1 })
        .lean();

      const paidByPhone = new Map();
      for (const cap of capturedMatches) {
        const p10 = normalizePhone10(cap.phone);
        if (p10 && !paidByPhone.has(p10)) {
          paidByPhone.set(p10, cap);
        }
      }

      orders = rawOrders.map((o) => {
        if (o.payment?.status === 'captured' || o.payment?.status === 'refunded') return o;
        const p10 = normalizePhone10(o.phone);
        const match = paidByPhone.get(p10);
        if (!match) return o;
        return {
          ...o,
          supersededByOrderId: match.orderId
        };
      });
    }

    const statSummary = stats[0] || {
      totalOrders: 0,
      totalCapturedOrders: 0,
      paymentPending: 0,
      unprinted: 0,
      printed: 0,
      totalRevenue: 0,
      needsDispatch: 0,
      shipped: 0,
      delivered: 0
    };

    // Rule 07 & Role-Based Financial Redaction:
    // Only Super Admin can view total financial income / revenue
    if (!isSuperAdmin) {
      delete statSummary.totalRevenue;
    }

    return {
      success: true,
      orders,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1
      },
      stats: statSummary
    };
  },

  /**
   * Admin: Fulfill an order (update status, assign courier and AWB, trigger WhatsApp)
   */
  async fulfillOrder(orderId, {
    status,
    courierName = '',
    trackingNumber = '',
    trackingUrl = '',
    internalNotes = '',
    sendWhatsApp = true,
    forceWhatsApp = false
  }) {
    const cleanOrderId = String(orderId || '').trim().toUpperCase();
    const order = await BookOrder.findOne({ orderId: cleanOrderId });
    if (!order) {
      throw new Error(`Order ${orderId} not found`);
    }

    if (status && ['packed', 'shipped', 'delivered'].includes(status) && order.payment?.status !== 'captured') {
      throw new Error('પેમેન્ટ કન્ફર્મ થયા વગર ઓર્ડર પેક કે ડિસ્પેચ કરી શકાશે નહીં. કૃપા કરીને પહેલા પેમેન્ટ કન્ફર્મ થવાની રાહ જુઓ.');
    }

    const prevTrackingNumber = String(order.fulfillment?.trackingNumber || '').trim();
    const resolvedLogistics = resolveFulfillmentCourierFields({
      courierName,
      trackingNumber,
      trackingUrl,
      existingCourier: order.fulfillment?.courierName || ''
    });
    const trackingNumberChanged = Boolean(
      resolvedLogistics.trackingNumber &&
      resolvedLogistics.trackingNumber !== prevTrackingNumber
    );

    if (status) {
      order.fulfillment.status = status;
      if (status === 'shipped' && !order.fulfillment.shippedAt) {
        order.fulfillment.shippedAt = new Date();
      }
      if (status === 'delivered' && !order.fulfillment.deliveredAt) {
        order.fulfillment.deliveredAt = new Date();
      }
    }

    if (resolvedLogistics.courierName) {
      order.fulfillment.courierName = resolvedLogistics.courierName;
    }
    if (resolvedLogistics.trackingNumber !== undefined && resolvedLogistics.trackingNumber !== '') {
      order.fulfillment.trackingNumber = resolvedLogistics.trackingNumber;
    } else if (trackingNumber === '') {
      // Preserve existing tracking number unless caller explicitly submits a non-empty update;
      // allow clearing only when explicitly switching status back without number if needed
    }
    if (resolvedLogistics.trackingUrl) {
      order.fulfillment.trackingUrl = resolvedLogistics.trackingUrl;
    } else if (order.fulfillment?.trackingNumber && !order.fulfillment?.trackingUrl) {
      const autoPortalUrl = resolveTrackingPortalUrl(resolvedLogistics.courierName);
      if (autoPortalUrl) {
        order.fulfillment.trackingUrl = autoPortalUrl;
      }
    }
    if (internalNotes !== undefined) order.fulfillment.internalNotes = internalNotes;

    await order.save();

    // Trigger WhatsApp notification synchronously so admin UI receives true delivery status
    let whatsappResult = null;
    const shouldForceWa = Boolean(forceWhatsApp || trackingNumberChanged);
    if (sendWhatsApp) {
      if (status === 'shipped') {
        try {
          whatsappResult = await bookWhatsAppService.sendMessage('ORDER_DISPATCHED', order, { forced: shouldForceWa });
        } catch (err) {
          console.error(`[BookOrder Dispatch WhatsApp Error] Order ${order.orderId}:`, err.message);
          whatsappResult = { success: false, error: err.message };
        }
      } else if (status === 'delivered') {
        try {
          whatsappResult = await bookWhatsAppService.sendMessage('ORDER_DELIVERED', order, { forced: Boolean(forceWhatsApp) });
        } catch (err) {
          console.error(`[BookOrder Delivered Feedback WhatsApp Error] Order ${order.orderId}:`, err.message);
          whatsappResult = { success: false, error: err.message };
        }
      }
    }

    return {
      success: true,
      order,
      trackingNumberChanged,
      ...(whatsappResult ? { whatsappResult } : {})
    };
  },

  /**
   * Admin (Krishna): Bulk Nandan Courier dispatch or fulfillment status update
   */
  async bulkFulfillOrders(items = [], {
    defaultCourierName = DEFAULT_COURIER_NAME,
    defaultStatus = 'shipped',
    sendWhatsApp = true
  } = {}) {
    if (!Array.isArray(items) || items.length === 0) {
      throw new Error('At least one order item is required for bulk dispatch.');
    }

    const updatedOrders = [];
    const errors = [];

    for (const rawItem of items.slice(0, 200)) {
      const cleanOrderId = String(rawItem?.orderId || '').trim().toUpperCase();
      if (!cleanOrderId) continue;

      try {
        const res = await this.fulfillOrder(cleanOrderId, {
          status: rawItem?.status || defaultStatus,
          courierName: rawItem?.courierName || defaultCourierName,
          trackingNumber: rawItem?.trackingNumber ?? '',
          trackingUrl: rawItem?.trackingUrl ?? '',
          internalNotes: rawItem?.internalNotes,
          sendWhatsApp: false
        });
        if (res?.order) {
          updatedOrders.push({ order: res.order, forceWa: Boolean(res.trackingNumberChanged) });
        }
      } catch (err) {
        errors.push({
          orderId: cleanOrderId,
          error: err.message
        });
      }
    }

    const whatsappSummary = {
      attempted: 0,
      sent: 0,
      failed: 0,
      errors: []
    };

    if (sendWhatsApp && updatedOrders.length > 0) {
      const targetStatus = defaultStatus;
      const runBatchDispatches = async () => {
        const BATCH_SIZE = 5;
        for (let i = 0; i < updatedOrders.length; i += BATCH_SIZE) {
          const batch = updatedOrders.slice(i, i + BATCH_SIZE);
          const settled = await Promise.allSettled(
            batch.map(async ({ order: ord, forceWa }) => {
              const ordStatus = ord.fulfillment?.status || targetStatus;
              if (ordStatus === 'shipped') {
                return { orderId: ord.orderId, res: await bookWhatsAppService.sendMessage('ORDER_DISPATCHED', ord, { forced: forceWa }) };
              }
              if (ordStatus === 'delivered') {
                return { orderId: ord.orderId, res: await bookWhatsAppService.sendMessage('ORDER_DELIVERED', ord) };
              }
              return null;
            })
          );
          for (const item of settled) {
            if (item.status === 'fulfilled' && item.value) {
              whatsappSummary.attempted++;
              if (item.value.res?.success) {
                whatsappSummary.sent++;
              } else {
                whatsappSummary.failed++;
                whatsappSummary.errors.push({
                  orderId: item.value.orderId,
                  error: item.value.res?.error || 'WhatsApp send failed'
                });
              }
            } else if (item.status === 'rejected') {
              whatsappSummary.attempted++;
              whatsappSummary.failed++;
            }
          }
          if (i + BATCH_SIZE < updatedOrders.length) {
            await new Promise((r) => setTimeout(r, 150));
          }
        }
      };

      if (updatedOrders.length <= 50) {
        await runBatchDispatches();
      } else {
        void runBatchDispatches();
      }
    }

    return {
      success: updatedOrders.length > 0 || errors.length === 0,
      updatedCount: updatedOrders.length,
      updatedOrders: updatedOrders.map((u) => u.order),
      errors,
      whatsappSummary
    };
  },

  /**
   * Super Admin (Krishna): Match parsed Nandan Courier Word (.docx) manifest rows to paid BookOrders
   */
  async matchCourierManifest(entries = []) {
    if (!Array.isArray(entries) || entries.length === 0) {
      throw new Error('At least one manifest row is required for matching.');
    }

    const paidOrders = await BookOrder.find({
      'payment.status': 'captured',
      'fulfillment.status': { $ne: 'cancelled' }
    })
      .select('orderId customerName phone alternatePhone shippingAddress.addressLine1 shippingAddress.addressLine2 shippingAddress.city shippingAddress.state shippingAddress.pincode fulfillment.status fulfillment.trackingNumber fulfillment.courierName createdAt')
      .sort({ createdAt: -1 })
      .lean();

    const indexedOrders = paidOrders.map((ord) => {
      const normName = normalizeMatchText(ord.customerName);
      const rawTokens = normName.split(' ').filter(Boolean);
      const cleanTokens = stripIndianAffixes(rawTokens);
      const phoneticTokens = cleanTokens.map(phoneticToken);
      const sortedClean = sortedMatchTokens(cleanTokens);
      const sortedPhonetic = sortedMatchTokens(phoneticTokens);
      const compactName = normName.replace(/\s+/g, '');
      const normCity = normalizeMatchText(ord.shippingAddress?.city).replace(/\s+/g, '');
      const normAddressBlob = normalizeMatchText([
        ord.shippingAddress?.addressLine1,
        ord.shippingAddress?.addressLine2,
        ord.shippingAddress?.state
      ].filter(Boolean).join(' ')).replace(/\s+/g, '');
      const cleanPhone10 = String(ord.phone || '').replace(/\D/g, '').slice(-10);
      const altPhone10 = String(ord.alternatePhone || '').replace(/\D/g, '').slice(-10);
      const isPendingDispatch = !['shipped', 'delivered'].includes(ord.fulfillment?.status || '');
      return {
        ord,
        normName,
        rawTokens,
        cleanTokens,
        phoneticTokens,
        sortedClean,
        sortedPhonetic,
        compactName,
        normCity,
        normAddressBlob,
        cleanPhone10,
        altPhone10,
        isPendingDispatch
      };
    });

    const matched = [];
    const ambiguous = [];
    const unmatched = [];
    const usedOrderIds = new Set();

    const scoreCandidate = (entry, item) => {
      // Deterministic match if manifest includes EDK-BK Order ID or 10-digit Phone
      if (entry.explicitOrderId && item.ord.orderId === entry.explicitOrderId) {
        return 200;
      }
      if (entry.explicitPhone10 && (item.cleanPhone10 === entry.explicitPhone10 || item.altPhone10 === entry.explicitPhone10)) {
        return 190 + (item.isPendingDispatch ? 5 : 0);
      }

      if (!entry.normName || !item.normName) return 0;
      let score = 0;

      if (entry.normName === item.normName || entry.compactName === item.compactName) {
        score = 100;
      } else if (entry.sortedClean && entry.sortedClean === item.sortedClean) {
        score = 94;
      } else if (entry.sortedPhonetic && entry.sortedPhonetic === item.sortedPhonetic) {
        score = 90;
      } else if (
        entry.cleanTokens.length >= 2 &&
        entry.cleanTokens.every((t, i) =>
          item.cleanTokens.includes(t) ||
          item.phoneticTokens.some((pt) => pt === entry.phoneticTokens[i])
        )
      ) {
        score = 86;
      } else if (
        item.cleanTokens.length >= 2 &&
        item.cleanTokens.every((t, i) =>
          entry.cleanTokens.includes(t) ||
          entry.phoneticTokens.some((pt) => pt === item.phoneticTokens[i])
        )
      ) {
        score = 84;
      } else if (
        entry.phoneticTokens.length >= 2 &&
        entry.phoneticTokens.every((pt) => item.phoneticTokens.some((ipt) => tokensFuzzyMatch(pt, ipt)))
      ) {
        score = 80;
      } else if (
        entry.cleanTokens.length === 1 &&
        entry.cleanTokens[0].length >= 3
      ) {
        const ep = entry.phoneticTokens[0];
        if (item.cleanTokens[0] === entry.cleanTokens[0] || item.cleanTokens.includes(entry.cleanTokens[0])) {
          score = 72;
        } else if (item.phoneticTokens.some((ipt) => tokensFuzzyMatch(ep, ipt))) {
          score = 68;
        }
      } else if (
        item.cleanTokens.length === 1 &&
        item.cleanTokens[0].length >= 3 &&
        entry.phoneticTokens.some((ep) => tokensFuzzyMatch(ep, item.phoneticTokens[0]))
      ) {
        score = 70;
      } else if (
        entry.compactName.length >= 5 &&
        (item.compactName.includes(entry.compactName) || entry.compactName.includes(item.compactName))
      ) {
        score = 66;
      }

      if (score === 0) return 0;

      if (entry.cityCompact) {
        if (item.normCity && item.normCity === entry.cityCompact) score += 14;
        else if (item.normCity && (item.normCity.includes(entry.cityCompact) || entry.cityCompact.includes(item.normCity))) score += 10;
        else if (item.normAddressBlob && item.normAddressBlob.includes(entry.cityCompact)) score += 8;
      }
      if (item.isPendingDispatch) score += 5;
      else score -= 12;

      return score;
    };

    const toCandidateSummary = (item, score) => ({
      orderId: item.ord.orderId,
      customerName: item.ord.customerName,
      phone: item.ord.phone,
      city: item.ord.shippingAddress?.city || '',
      pincode: item.ord.shippingAddress?.pincode || '',
      currentStatus: item.ord.fulfillment?.status || 'pending_packing',
      existingTrackingNumber: item.ord.fulfillment?.trackingNumber || '',
      score
    });

    for (const rawEntry of entries.slice(0, 500)) {
      const rowNo = String(rawEntry?.rowNo || '').trim();
      const receiverName = String(rawEntry?.receiverName || '').trim();
      const centerCity = String(rawEntry?.centerCity || '').trim();
      const refNo = String(rawEntry?.refNo || '').trim();
      const trackingNumber = normalizeTrackingNumber(rawEntry?.trackingNumber) || '';
      if (!receiverName || !trackingNumber) continue;

      const combinedText = `${refNo} ${receiverName}`;
      const orderMatch = combinedText.match(/\b(EDK-BK-[A-Z0-9-]+)\b/i);
      const phoneMatch = combinedText.match(/(?:\+?91[\s-]?)?([6-9]\d{9})\b/);

      const normName = normalizeMatchText(receiverName);
      const rawTokens = normName.split(' ').filter(Boolean);
      const cleanTokens = stripIndianAffixes(rawTokens);
      const phoneticTokens = cleanTokens.map(phoneticToken);
      const entry = {
        explicitOrderId: orderMatch ? orderMatch[1].toUpperCase() : '',
        explicitPhone10: phoneMatch ? phoneMatch[1] : '',
        normName,
        cleanTokens,
        phoneticTokens,
        sortedClean: sortedMatchTokens(cleanTokens),
        sortedPhonetic: sortedMatchTokens(phoneticTokens),
        compactName: normName.replace(/\s+/g, ''),
        cityCompact: normalizeMatchText(centerCity).replace(/\s+/g, '')
      };

      const scored = indexedOrders
        .map((item) => ({
          item,
          score: scoreCandidate(entry, item)
        }))
        .filter((x) => x.score > 0 && !usedOrderIds.has(x.item.ord.orderId))
        .sort((a, b) => b.score - a.score);

      if (scored.length === 0) {
        // Fallback suggestions by same city so admin can still 1-click link in modal
        const citySuggestions = entry.cityCompact
          ? indexedOrders
              .filter((it) => !usedOrderIds.has(it.ord.orderId) && it.normCity && it.normCity.includes(entry.cityCompact))
              .slice(0, 5)
              .map((it) => toCandidateSummary(it, 10))
          : [];
        unmatched.push({
          rowNo,
          manifestName: receiverName,
          manifestCenter: centerCity,
          trackingNumber,
          candidates: citySuggestions
        });
        continue;
      }

      const topScore = scored[0].score;
      const topTied = scored.filter((x) => x.score === topScore);
      const isSingleNameLowConfidence = entry.cleanTokens.length === 1 && !entry.cityCompact && topTied.length > 1;

      if (topTied.length === 1 && (topScore >= 84 || (topScore >= 68 && !isSingleNameLowConfidence))) {
        const winner = scored[0].item;
        usedOrderIds.add(winner.ord.orderId);
        matched.push({
          rowNo,
          manifestName: receiverName,
          manifestCenter: centerCity,
          trackingNumber,
          orderId: winner.ord.orderId,
          customerName: winner.ord.customerName,
          phone: winner.ord.phone,
          city: winner.ord.shippingAddress?.city || '',
          pincode: winner.ord.shippingAddress?.pincode || '',
          currentStatus: winner.ord.fulfillment?.status || 'pending_packing',
          existingTrackingNumber: winner.ord.fulfillment?.trackingNumber || '',
          matchType: topScore >= 190 ? 'exact_id' : topScore >= 100 ? 'exact' : topScore >= 90 ? 'exact_tokens' : 'partial'
        });
      } else {
        ambiguous.push({
          rowNo,
          manifestName: receiverName,
          manifestCenter: centerCity,
          trackingNumber,
          candidates: scored.slice(0, 6).map((s) => toCandidateSummary(s.item, s.score))
        });
      }
    }

    const availableOrders = indexedOrders
      .filter((it) => !usedOrderIds.has(it.ord.orderId))
      .slice(0, 200)
      .map((it) => toCandidateSummary(it, 0));

    return {
      matched,
      ambiguous,
      unmatched,
      availableOrders,
      summary: {
        totalRows: matched.length + ambiguous.length + unmatched.length,
        matchedCount: matched.length,
        ambiguousCount: ambiguous.length,
        unmatchedCount: unmatched.length
      }
    };
  },

  finalizeWebhookPayment: finalizeBookOrderWebhook,
  reconcilePendingBookOrders,
  reconcileAllWithRazorpay,
  verifyOrderManuallyWithRazorpay,

  /**
   * Admin: Trigger manual WhatsApp message for an order
   */
  async sendManualWhatsApp(orderId, messageType) {
    const cleanOrderId = String(orderId || '').trim().toUpperCase();
    const order = await BookOrder.findOne({ orderId: cleanOrderId });
    if (!order) {
      throw new Error(`Order ${orderId} not found`);
    }

    const result = await bookWhatsAppService.sendMessage(messageType, order, { forced: true });
    return result;
  },

  /**
   * Public: Submit book feedback / review
   */
  async submitFeedback({
    orderId,
    customerName,
    phone,
    rating,
    favoriteTopic = '',
    reviewText,
    recommendAsGift = 'yes'
  }) {
    if (!rating || rating < 1 || rating > 5) {
      throw new Error('Rating between 1 and 5 is required');
    }
    if (!reviewText || !reviewText.trim()) {
      throw new Error('Review text is required');
    }

    let resolvedName = customerName?.trim();
    let resolvedPhone = phone?.trim();
    let resolvedCity = '';

    // If orderId is provided, associate and fetch customer info
    if (orderId) {
      const order = await BookOrder.findOne({ orderId: String(orderId).trim().toUpperCase() });
      if (order) {
        if (!resolvedName) resolvedName = order.customerName;
        if (!resolvedPhone) resolvedPhone = order.phone;
        resolvedCity = order.shippingAddress?.city || '';

        order.feedback = {
          rating: Number(rating),
          favoriteTopic: favoriteTopic.trim(),
          reviewText: reviewText.trim(),
          recommendAsGift: String(recommendAsGift).trim(),
          submittedAt: new Date()
        };
        await order.save();
      }
    }

    if (!resolvedName) {
      resolvedName = 'વાંચક (Reader)';
    }

    const feedback = await BookFeedback.create({
      orderId: orderId ? String(orderId).trim().toUpperCase() : '',
      customerName: resolvedName,
      phone: resolvedPhone || '',
      city: resolvedCity,
      rating: Number(rating),
      favoriteTopic: favoriteTopic.trim(),
      reviewText: reviewText.trim(),
      recommendAsGift: String(recommendAsGift).trim(),
      isApprovedForPublic: true
    });

    return {
      success: true,
      feedbackId: feedback._id,
      message: 'તમારો પ્રતિભાવ સફળતાપૂર્વક સબમિટ થયો છે. આભાર!'
    };
  },

  /**
   * Public: Get approved book reviews / testimonials
   */
  async getPublicFeedbacks(limit = 10) {
    const feedbacks = await BookFeedback.find({ isApprovedForPublic: true })
      .sort({ createdAt: -1 })
      .limit(Math.min(50, Number(limit) || 10))
      .select('customerName city rating favoriteTopic reviewText recommendAsGift createdAt')
      .lean();

    return {
      success: true,
      feedbacks
    };
  },

  /**
   * Admin: Update shipping slip print status for one or multiple orders
   */
  async updatePrintStatus(orderIds, isPrinted) {
    if (!Array.isArray(orderIds) || orderIds.length === 0) {
      throw new Error('At least one orderId is required');
    }
    const cleanIds = orderIds.map(id => String(id).trim().toUpperCase());
    const updateData = {
      'fulfillment.isPrinted': Boolean(isPrinted),
      'fulfillment.printedAt': isPrinted ? new Date() : null
    };
    const result = await BookOrder.updateMany(
      { orderId: { $in: cleanIds } },
      { $set: updateData }
    );
    return {
      success: true,
      modifiedCount: result.modifiedCount,
      isPrinted: Boolean(isPrinted),
      orderIds: cleanIds
    };
  },

  /**
   * Admin: Export orders to CSV formatted for courier pickup manifest
   */
  async exportOrdersToCsv({ status, search, dateRange, startDate, endDate }) {
    const query = buildAdminOrdersQuery({ status, search, dateRange, startDate, endDate });
    if (status !== 'payment_pending') {
      query['payment.status'] = 'captured';
    }

    const orders = await BookOrder.find(query).sort({ createdAt: -1 }).lean();

    const headers = [
      'Order ID',
      'Order Date (IST)',
      'Customer Name',
      'Mobile Phone',
      'Alternate Phone',
      'Email',
      'Address Line 1',
      'Address Line 2 / Area',
      'Landmark',
      'City',
      'State',
      'PIN Code',
      'Quantity',
      'Book MRP',
      'Shipping Fee',
      'Total Amount (INR)',
      'Payment Status',
      'Razorpay Payment ID',
      'Label Printed',
      'Printed At (IST)',
      'Fulfillment Status',
      'Courier Partner',
      'Tracking / AWB Number',
      'Shipped Date'
    ];

    const rows = orders.map(o => [
      sanitizeCsvCell(o.orderId),
      sanitizeCsvCell(o.createdAt ? new Date(o.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : ''),
      sanitizeCsvCell(o.customerName),
      sanitizeCsvCell(o.phone),
      sanitizeCsvCell(o.alternatePhone || ''),
      sanitizeCsvCell(o.email || ''),
      sanitizeCsvCell(o.shippingAddress?.addressLine1 || ''),
      sanitizeCsvCell(o.shippingAddress?.addressLine2 || ''),
      sanitizeCsvCell(o.shippingAddress?.landmark || ''),
      sanitizeCsvCell(o.shippingAddress?.city || ''),
      sanitizeCsvCell(o.shippingAddress?.state || ''),
      sanitizeCsvCell(o.shippingAddress?.pincode || ''),
      sanitizeCsvCell(o.pricing?.quantity || 1),
      sanitizeCsvCell(o.pricing?.bookSubtotal || 199),
      sanitizeCsvCell(o.pricing?.shippingFee || 50),
      sanitizeCsvCell(o.pricing?.totalAmount || 249),
      sanitizeCsvCell(o.payment?.status || ''),
      sanitizeCsvCell(o.payment?.razorpayPaymentId || ''),
      sanitizeCsvCell(o.fulfillment?.isPrinted ? 'YES' : 'NO'),
      sanitizeCsvCell(o.fulfillment?.printedAt ? new Date(o.fulfillment.printedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : ''),
      sanitizeCsvCell(o.fulfillment?.status || ''),
      sanitizeCsvCell(o.fulfillment?.courierName || ''),
      sanitizeCsvCell(o.fulfillment?.trackingNumber || ''),
      sanitizeCsvCell(o.fulfillment?.shippedAt ? new Date(o.fulfillment.shippedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : '')
    ]);

    const csvContent = [
      headers.map(h => `"${h}"`).join(','),
      ...rows.map(r => r.map(c => `"${c}"`).join(','))
    ].join('\r\n');

    return csvContent;
  }
};
