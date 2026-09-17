import { env } from '../../config/env.js';

const PPP_API_BASE = 'https://ppp.net.in';

/**
 * PhonePe PPP Merchant Console Integration Service
 */
export class PhonePeService {
  constructor() {
    this.apiKey = env.PHONEPE_PPP_API_KEY;
    this.phone = env.PHONEPE_PPP_PHONE;
    this.merchantId = env.PHONEPE_PPP_MERCHANT_ID;
    this.storeId = env.PHONEPE_PPP_STORE_ID;
    this.vpa = env.PHONEPE_PPP_VPA;
    this.merchantName = env.PHONEPE_PPP_MERCHANT_NAME;
  }

  /**
   * Generates a standard, universal UPI payment URI for scanning or mobile app deep-linking
   */
  generateUpiUri({ vpa = this.vpa, payeeName = this.merchantName, amount, inquiryId }) {
    if (!amount || amount <= 0) {
      throw new Error('Valid payable amount is required for UPI QR generation.');
    }
    if (!inquiryId) {
      throw new Error('Inquiry ID is required as payment reference.');
    }

    const cleanVpa = String(vpa || this.vpa).trim();
    const cleanPayee = String(payeeName || this.merchantName).trim();
    const cleanInquiryId = String(inquiryId).trim().toUpperCase();
    const formattedAmount = Number(amount).toFixed(2);

    // Standard NPCI UPI URI Specification
    return `upi://pay?pa=${encodeURIComponent(cleanVpa)}&pn=${encodeURIComponent(cleanPayee)}&am=${formattedAmount}&cu=INR&tn=${encodeURIComponent(cleanInquiryId)}`;
  }

  /**
   * Fetches recent transactions for the configured PhonePe business merchant store
   */
  async fetchRecentTransactions({ limit = 50, from, to } = {}) {
    if (!this.apiKey || !this.phone || !this.merchantId) {
      throw new Error('PhonePe PPP credentials (PHONEPE_PPP_API_KEY, PHONEPE_PPP_PHONE, PHONEPE_PPP_MERCHANT_ID) are not configured.');
    }

    const now = Date.now();
    if (this._txCache && now < this._txCacheExpiry && !from && !to) {
      return this._txCache;
    }

    const payload = {
      phoneNumber: this.phone,
      merchantId: this.merchantId,
      storeId: this.storeId,
      size: Math.min(limit, 100),
      ...(from ? { from } : {}),
      ...(to ? { to } : {})
    };

    try {
      const res = await fetch(`${PPP_API_BASE}/api/v1/transactions`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout ? AbortSignal.timeout(7000) : undefined
      });

      if (res.status === 429) {
        console.warn('[PhonePe Service] Rate limit hit on ppp.net.in, using cached/empty list.');
        return this._txCache || [];
      }

      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `PhonePe transaction lookup failed with status ${res.status}`);
      }

      const list = data.transactions || [];
      this._txCache = list;
      this._txCacheExpiry = now + 3500; // 3.5s cache to protect against rapid polling
      return list;
    } catch (err) {
      if (this._txCache) {
        return this._txCache;
      }
      throw err;
    }
  }

  /**
   * Scans recent PhonePe transactions to locate a completed transaction matching the inquiry ID and amount
   */
  async findMatchingTransaction({ inquiryId, expectedAmount, minTimestamp = 0 }) {
    if (!inquiryId || !expectedAmount) return null;

    const cleanInquiry = String(inquiryId).trim().toUpperCase();
    const expectedPaise = Math.round(Number(expectedAmount) * 100);

    let transactions = [];
    try {
      // Fetch transactions from the last 24 hours
      transactions = await this.fetchRecentTransactions({ limit: 50 });
    } catch (err) {
      console.warn('[PhonePe Service] Notice during transaction polling:', err.message);
      return null;
    }

    for (const t of transactions) {
      // 1. Payment status check
      if (t.paymentState !== 'COMPLETED') continue;

      // 2. Exact amount match (in paise)
      if (Number(t.amount) !== expectedPaise) continue;

      // 3. Time window check (allow up to 10 minutes clock drift before registration creation)
      if (minTimestamp && t.transactionDate) {
        const earliestAllowed = minTimestamp - (10 * 60 * 1000);
        if (t.transactionDate < earliestAllowed) continue;
      }

      // 4. Transaction Note / ID match
      const note = String(t.transactionNote || t.merchantTransactionId || t.merchantOrderId || '').toUpperCase();
      if (note.includes(cleanInquiry)) {
        return t;
      }
    }

    return null;
  }
}

export const phonePeService = new PhonePeService();
