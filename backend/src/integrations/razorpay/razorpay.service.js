import Razorpay from 'razorpay';
import crypto from 'crypto';
import { env } from '../../config/env.js';

export const isOct25Event = (eventOrId = null) => {
  if (!eventOrId) return false;
  if (typeof eventOrId === 'string') {
    const s = eventOrId.trim();
    return (
      s === env.OCT25_DB_NAME ||
      s === 'oct25' ||
      s === 'prog-25oct-mega-seminar-2026' ||
      s === 'couple-seminar-25-october-2026' ||
      s.includes('25oct') ||
      s.includes('oct25')
    );
  }
  if (typeof eventOrId === 'object') {
    if (eventOrId.razorpayAccount === 'oct25' || eventOrId.paymentAccount === 'oct25') return true;
    if ((env.OCT25_DB_NAME && eventOrId.targetDatabase === env.OCT25_DB_NAME) || eventOrId.isOct25 === true || eventOrId.isMegaEvent === true) return true;
    if (eventOrId.id && isOct25Event(eventOrId.id)) return true;
    if (eventOrId.slug && isOct25Event(eventOrId.slug)) return true;
    if (eventOrId.programId && isOct25Event(eventOrId.programId)) return true;
  }
  return false;
};

export const getRazorpayInstance = (eventOrId = null) => {
  let key_id = process.env.RAZORPAY_KEY_ID || env.RAZORPAY_KEY_ID;
  let key_secret = process.env.RAZORPAY_KEY_SECRET || env.RAZORPAY_KEY_SECRET;

  if (isOct25Event(eventOrId) && env.OCT25_RAZORPAY_KEY_ID && env.OCT25_RAZORPAY_KEY_SECRET) {
    key_id = env.OCT25_RAZORPAY_KEY_ID;
    key_secret = env.OCT25_RAZORPAY_KEY_SECRET;
  }

  if (!key_id || !key_secret) {
    throw new Error('Razorpay credentials (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are not configured.');
  }
  return new Razorpay({
    key_id,
    key_secret
  });
};

export const getRazorpayKeyId = (eventOrId = null) => {
  if (isOct25Event(eventOrId) && env.OCT25_RAZORPAY_KEY_ID) {
    return env.OCT25_RAZORPAY_KEY_ID;
  }

  return process.env.RAZORPAY_KEY_ID || env.RAZORPAY_KEY_ID || '';
};

export const createRazorpayOrder = async ({ inquiryId, amount, currency = 'INR', notes = {}, eventOrId = null }) => {
  const amountInPaise = Math.round(Number(amount) * 100);

  if (isNaN(amountInPaise) || amountInPaise <= 0) {
    throw new Error(`Invalid order amount: ${amount}`);
  }

  const options = {
    amount: amountInPaise,
    currency,
    receipt: String(inquiryId).slice(0, 40),
    payment_capture: 1,
    notes: {
      inquiryId: String(inquiryId),
      ...notes
    }
  };

  let key_id = process.env.RAZORPAY_KEY_ID || env.RAZORPAY_KEY_ID || '';
  let key_secret = process.env.RAZORPAY_KEY_SECRET || env.RAZORPAY_KEY_SECRET || '';
  if (isOct25Event(eventOrId) && env.OCT25_RAZORPAY_KEY_ID && env.OCT25_RAZORPAY_KEY_SECRET) {
    key_id = env.OCT25_RAZORPAY_KEY_ID;
    key_secret = env.OCT25_RAZORPAY_KEY_SECRET;
  }

  if (
    env.APP_ENV !== 'production' &&
    (key_id.includes('mock') || key_secret.includes('mock') || env.RAZORPAY_MODE === 'mock' || process.env.RAZORPAY_MODE === 'mock')
  ) {
    return {
      id: `order_mock_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
      entity: 'order',
      amount: amountInPaise,
      amount_paid: 0,
      amount_due: amountInPaise,
      currency,
      receipt: options.receipt,
      status: 'created',
      attempts: 0,
      notes: options.notes,
      created_at: Math.floor(Date.now() / 1000)
    };
  }

  const instance = getRazorpayInstance(eventOrId);
  return await instance.orders.create(options);
};

export const verifyCheckoutSignature = ({ razorpay_order_id, razorpay_payment_id, razorpay_signature, eventOrId = null }) => {
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return false;
  }

  // Account binding: select account secret based on event, falling back to primary secret if Oct25 secret is not configured
  const isOct = isOct25Event(eventOrId);
  let rawSecret = isOct
    ? (env.OCT25_RAZORPAY_KEY_SECRET || '')
    : (process.env.RAZORPAY_KEY_SECRET || env.RAZORPAY_KEY_SECRET || '');

  if (isOct && !rawSecret) {
    rawSecret = process.env.RAZORPAY_KEY_SECRET || env.RAZORPAY_KEY_SECRET || '';
  }

  if (!rawSecret) {
    console.error(`[Razorpay Service] Missing secret for account: ${isOct ? 'oct25 (and primary fallback)' : 'primary'}`);
    return false;
  }

  const secret = String(rawSecret).trim();
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  try {
    const expectedBuffer = Buffer.from(expectedSignature, 'utf8');
    const receivedBuffer = Buffer.from(razorpay_signature, 'utf8');

    if (expectedBuffer.length === receivedBuffer.length && crypto.timingSafeEqual(expectedBuffer, receivedBuffer)) {
      return true;
    }
  } catch {
    if (expectedSignature === razorpay_signature) return true;
  }

  return false;
};

const verifyHmacBuffer = (rawBody, signature, secret) => {
  try {
    const expectedSignature = crypto
      .createHmac('sha256', String(secret).trim())
      .update(rawBody)
      .digest('hex');

    const expectedBuffer = Buffer.from(expectedSignature, 'utf8');
    const receivedBuffer = Buffer.from(signature, 'utf8');

    if (expectedBuffer.length !== receivedBuffer.length) return false;
    return crypto.timingSafeEqual(expectedBuffer, receivedBuffer);
  } catch (err) {
    console.error('[Razorpay Service] Webhook buffer verification error:', err);
    return false;
  }
};

export const verifyWebhookSignature = ({ rawBody, signature, eventOrId = null }) => {
  if (!rawBody || !signature) {
    return false;
  }

  // If specific event/account context is supplied, bind to that account's secret,
  // falling back to primary secret if Oct25-specific secret is not configured.
  if (eventOrId !== null && eventOrId !== undefined) {
    const isOct = isOct25Event(eventOrId);
    let rawWebhookSecret = isOct
      ? (env.OCT25_RAZORPAY_WEBHOOK_SECRET || process.env.OCT25_RAZORPAY_WEBHOOK_SECRET)
      : (process.env.RAZORPAY_WEBHOOK_SECRET || env.RAZORPAY_WEBHOOK_SECRET);

    if (isOct && !rawWebhookSecret) {
      rawWebhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || env.RAZORPAY_WEBHOOK_SECRET;
    }

    if (!rawWebhookSecret) {
      console.error(`[Razorpay Service] Missing webhook secret for account: ${isOct ? 'oct25 (and primary fallback)' : 'primary'}`);
      return false;
    }
    return verifyHmacBuffer(rawBody, signature, rawWebhookSecret);
  }

  // If no account context could be resolved upfront, try primary first, then October if configured
  const primarySecret = process.env.RAZORPAY_WEBHOOK_SECRET || env.RAZORPAY_WEBHOOK_SECRET;
  if (primarySecret && verifyHmacBuffer(rawBody, signature, primarySecret)) {
    return true;
  }

  const octSecret = env.OCT25_RAZORPAY_WEBHOOK_SECRET || process.env.OCT25_RAZORPAY_WEBHOOK_SECRET;
  if (octSecret && verifyHmacBuffer(rawBody, signature, octSecret)) {
    return true;
  }

  return false;
};

export const fetchPayment = async (paymentId, eventOrId = null) => {
  let key_id = process.env.RAZORPAY_KEY_ID || env.RAZORPAY_KEY_ID || '';
  let key_secret = process.env.RAZORPAY_KEY_SECRET || env.RAZORPAY_KEY_SECRET || '';
  if (isOct25Event(eventOrId) && env.OCT25_RAZORPAY_KEY_ID && env.OCT25_RAZORPAY_KEY_SECRET) {
    key_id = env.OCT25_RAZORPAY_KEY_ID;
    key_secret = env.OCT25_RAZORPAY_KEY_SECRET;
  }

  if (
    env.APP_ENV !== 'production' &&
    (key_id.includes('mock') || key_secret.includes('mock') || env.RAZORPAY_MODE === 'mock' || process.env.RAZORPAY_MODE === 'mock' || String(paymentId).includes('mock') || String(paymentId).startsWith('pay_test_'))
  ) {
    return {
      id: paymentId,
      entity: 'payment',
      status: 'captured',
      created_at: Math.floor(Date.now() / 1000)
    };
  }

  const instance = getRazorpayInstance(eventOrId);
  return await instance.payments.fetch(paymentId);
};

export const fetchOrder = async (orderId, eventOrId = null) => {
  let key_id = process.env.RAZORPAY_KEY_ID || env.RAZORPAY_KEY_ID || '';
  let key_secret = process.env.RAZORPAY_KEY_SECRET || env.RAZORPAY_KEY_SECRET || '';
  if (isOct25Event(eventOrId) && env.OCT25_RAZORPAY_KEY_ID && env.OCT25_RAZORPAY_KEY_SECRET) {
    key_id = env.OCT25_RAZORPAY_KEY_ID;
    key_secret = env.OCT25_RAZORPAY_KEY_SECRET;
  }

  if (
    env.APP_ENV !== 'production' &&
    (key_id.includes('mock') || key_secret.includes('mock') || env.RAZORPAY_MODE === 'mock' || process.env.RAZORPAY_MODE === 'mock' || String(orderId).includes('mock') || String(orderId).startsWith('order_mock_'))
  ) {
    return {
      id: orderId,
      entity: 'order',
      amount: 100000,
      currency: 'INR',
      status: 'created',
      attempts: 0,
      created_at: Math.floor(Date.now() / 1000)
    };
  }

  const instance = getRazorpayInstance(eventOrId);
  return await instance.orders.fetch(orderId);
};

export const razorpayService = {
  getKeyId(eventOrId = null) {
    return getRazorpayKeyId(eventOrId);
  },
  get keyId() {
    return getRazorpayKeyId();
  },
  async createOrder({ amountInr, currency = 'INR', receipt, notes, eventOrId = null }) {
    return await createRazorpayOrder({ inquiryId: receipt, amount: amountInr, currency, notes, eventOrId });
  },
  verifyPaymentSignature({ orderId, paymentId, signature, eventOrId = null }) {
    return verifyCheckoutSignature({
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: signature,
      eventOrId
    });
  },
  verifyWebhookSignature,
  fetchPayment,
  fetchOrder,
  getRazorpayInstance,
  getRazorpayKeyId
};
