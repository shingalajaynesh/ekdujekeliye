import crypto from 'crypto';
import { BookOrder } from '../../models/BookOrder.js';
import { BookFeedback } from '../../models/BookFeedback.js';
import { getNextSequence } from '../../models/Counter.js';
import { createRazorpayOrder, verifyCheckoutSignature, getRazorpayKeyId } from '../../integrations/razorpay/razorpay.service.js';
import { bookWhatsAppService } from './bookWhatsApp.service.js';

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
  const s = String(value).trim();
  if (/^[=+\-@]/.test(s)) {
    return `'${s}`;
  }
  return s.replace(/"/g, '""');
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

    // Generate unique, sequential Order ID
    const seq = await getNextSequence('book_orders');
    const orderId = `EDK-BK-${10000 + Number(seq)}`;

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

    const bookOrder = await BookOrder.create({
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
    if (!orderId || !razorpay_order_id || !razorpay_payment_id) {
      throw new Error('Missing payment verification details');
    }

    const order = await BookOrder.findOne({ orderId });
    if (!order) {
      throw new Error(`Book order with ID ${orderId} not found`);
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
      order.payment.status = 'failed';
      order.payment.rawResponse = { razorpay_order_id, razorpay_payment_id, failedAt: new Date() };
      await order.save();
      throw new Error('Razorpay signature verification failed');
    }

    order.payment.razorpayPaymentId = razorpay_payment_id;
    order.payment.razorpaySignature = razorpay_signature;
    order.payment.status = 'captured';
    order.payment.capturedAt = new Date();
    await order.save();

    // Trigger bilingual WhatsApp confirmation asynchronously
    bookWhatsAppService.sendMessage('ORDER_CONFIRMED', order).catch(err => {
      console.error(`[BookOrder WhatsApp Confirm Error] Order ${order.orderId}:`, err.message);
    });

    return {
      success: true,
      orderId: order.orderId,
      paymentId: razorpay_payment_id,
      amount: order.pricing.totalAmount,
      trackingUrl: `/book/track/${order.orderId}`
    };
  },

  /**
   * Public tracking lookup (sanitized, safe for unauthenticated queries)
   */
  async getOrderTracking(orderId) {
    if (!orderId) {
      throw new Error('Order ID is required');
    }

    const order = await BookOrder.findOne({
      orderId: String(orderId).trim().toUpperCase()
    }).select('orderId customerName phone shippingAddress pricing fulfillment payment.status payment.capturedAt feedback createdAt');

    if (!order) {
      return { success: false, error: 'Order not found' };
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
    const order = await BookOrder.findOne({ orderId: cleanOrderId });
    if (!order) {
      throw new Error(`Book order with ID ${orderId} not found`);
    }

    if (order.payment.status === 'captured') {
      return {
        success: true,
        alreadyPaid: true,
        orderId: order.orderId,
        trackingUrl: `/book/track/${order.orderId}`
      };
    }

    // Check if existing Razorpay order exists or create fresh
    let razorpayOrderId = order.payment.razorpayOrderId;
    if (!razorpayOrderId) {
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
  async getAdminOrders({ status, search, dateRange, startDate, endDate, page = 1, limit = 25, isSuperAdmin = false }) {
    const query = {};

    // Canonical IST Date Range Filter
    if (startDate || endDate || (dateRange && dateRange !== 'all')) {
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
          dateCondition.$gte = new Date(`${sDate}T00:00:00+05:30`);
        }
        if (endDate) {
          const eDate = String(endDate).split('T')[0];
          dateCondition.$lte = new Date(`${eDate}T23:59:59.999+05:30`);
        }
      }

      if (Object.keys(dateCondition).length > 0) {
        query.createdAt = dateCondition;
      }
    }

    if (status && status !== 'all') {
      if (status === 'unprinted') {
        // Ready for packing slips: captured payment, not yet printed, and not already shipped/delivered/cancelled
        query['payment.status'] = 'captured';
        query['fulfillment.isPrinted'] = { $ne: true };
        query['fulfillment.status'] = { $nin: ['shipped', 'delivered', 'cancelled'] };
      } else if (status === 'printed') {
        query['payment.status'] = 'captured';
        query['fulfillment.isPrinted'] = true;
      } else if (status === 'needs_dispatch') {
        query['payment.status'] = 'captured';
        query['fulfillment.status'] = { $in: ['pending_packing', 'packed'] };
      } else if (status === 'shipped') {
        query['fulfillment.status'] = 'shipped';
      } else if (status === 'delivered') {
        query['fulfillment.status'] = 'delivered';
      } else if (status === 'payment_pending') {
        query['payment.status'] = 'created';
      } else {
        query['fulfillment.status'] = status;
      }
    }

    if (search && search.trim()) {
      const s = search.trim();
      const regex = new RegExp(s, 'i');
      query.$or = [
        { orderId: regex },
        { customerName: regex },
        { phone: regex },
        { alternatePhone: regex },
        { 'shippingAddress.city': regex },
        { 'shippingAddress.pincode': regex },
        { 'fulfillment.trackingNumber': regex },
        { 'payment.razorpayPaymentId': regex }
      ];
    }

    const skip = (Math.max(1, parseInt(page, 10)) - 1) * Math.min(1000, Math.max(1, parseInt(limit, 10)));
    const limitNum = Math.min(1000, Math.max(1, parseInt(limit, 10)));

    // Aggregate stats respecting the active date range filter if specified
    const statsPipeline = [];
    if (query.createdAt) {
      statsPipeline.push({ $match: { createdAt: query.createdAt } });
    }
    statsPipeline.push({
      $group: {
        _id: null,
        totalOrders: { $sum: 1 },
        totalCapturedOrders: {
          $sum: { $cond: [{ $eq: ['$payment.status', 'captured'] }, 1, 0] }
        },
        paymentPending: {
          $sum: { $cond: [{ $eq: ['$payment.status', 'created'] }, 1, 0] }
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

    const [orders, total, stats] = await Promise.all([
      BookOrder.find(query).sort({ createdAt: -1 }).skip(skip).limit(limitNum).lean(),
      BookOrder.countDocuments(query),
      BookOrder.aggregate(statsPipeline)
    ]);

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
        page: parseInt(page, 10),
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
    sendWhatsApp = true
  }) {
    const order = await BookOrder.findOne({ orderId });
    if (!order) {
      throw new Error(`Order ${orderId} not found`);
    }

    if (status) {
      order.fulfillment.status = status;
      if (status === 'shipped' && !order.fulfillment.shippedAt) {
        order.fulfillment.shippedAt = new Date();
      }
      if (status === 'delivered' && !order.fulfillment.deliveredAt) {
        order.fulfillment.deliveredAt = new Date();
      }
    }

    if (courierName) order.fulfillment.courierName = courierName.trim();
    if (trackingNumber) order.fulfillment.trackingNumber = trackingNumber.trim();
    if (trackingUrl) order.fulfillment.trackingUrl = trackingUrl.trim();
    if (internalNotes !== undefined) order.fulfillment.internalNotes = internalNotes;

    await order.save();

    // Trigger WhatsApp notification on dispatch or delivery
    if (sendWhatsApp) {
      if (status === 'shipped') {
        bookWhatsAppService.sendMessage('ORDER_DISPATCHED', order).catch(err => {
          console.error(`[BookOrder Dispatch WhatsApp Error] Order ${order.orderId}:`, err.message);
        });
      } else if (status === 'delivered') {
        bookWhatsAppService.sendMessage('ORDER_DELIVERED', order).catch(err => {
          console.error(`[BookOrder Delivered Feedback WhatsApp Error] Order ${order.orderId}:`, err.message);
        });
      }
    }

    return {
      success: true,
      order
    };
  },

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
  async exportOrdersToCsv({ status, dateRange, startDate, endDate }) {
    const query = { 'payment.status': 'captured' };

    // Canonical IST Date range filter
    if (startDate || endDate || (dateRange && dateRange !== 'all')) {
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
          dateCondition.$gte = new Date(`${sDate}T00:00:00+05:30`);
        }
        if (endDate) {
          const eDate = String(endDate).split('T')[0];
          dateCondition.$lte = new Date(`${eDate}T23:59:59.999+05:30`);
        }
      }

      if (Object.keys(dateCondition).length > 0) {
        query.createdAt = dateCondition;
      }
    }

    if (status && status !== 'all') {
      if (status === 'unprinted') {
        query['fulfillment.isPrinted'] = { $ne: true };
        query['fulfillment.status'] = { $nin: ['shipped', 'delivered', 'cancelled'] };
      } else if (status === 'printed') {
        query['fulfillment.isPrinted'] = true;
      } else if (status === 'needs_dispatch') {
        query['fulfillment.status'] = { $in: ['pending_packing', 'packed'] };
      } else {
        query['fulfillment.status'] = status;
      }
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
