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

    // Standard NPCI UPI URI Specification with locked/fixed amount
    // 1. Exclude 'mam' (minimum amount) because apps like Google Pay interpret 'mam' as an editable amount with a minimum floor.
    // 2. Include 'tr' (transaction reference) and 'mode=02' (dynamic merchant checkout) which instructs UPI apps to freeze the amount field.
    let uri = `upi://pay?pa=${encodeURIComponent(cleanVpa)}&pn=${encodeURIComponent(cleanPayee)}&am=${formattedAmount}&cu=INR&tr=${encodeURIComponent(cleanInquiryId)}&tn=${encodeURIComponent(cleanInquiryId)}`;
    if (cleanVpa.includes('equitas')) {
      uri += '&mode=02&orgid=159756&purpose=00&medium=03&mid=9265378494&mtid=9265378494&mc=5411';
    } else {
      uri += '&mode=02';
    }
    return uri;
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
   * Scans recent PhonePe transactions to locate a completed transaction matching the inquiry ID and amount.
   * Supports:
   * 1. Direct UTR / Bank Reference match (when provided or detected)
   * 2. Exact note match (PhonePe app, BHIM, etc.)
   * 3. Intelligent auto-match for UPI apps that strip notes (Google Pay, Paytm, etc.)
   */
  async findMatchingTransaction({
    inquiryId,
    expectedAmount,
    minTimestamp = 0,
    utr = null,
    claimedTxIds = new Set()
  }) {
    if (!inquiryId || expectedAmount === undefined || expectedAmount === null) return null;

    const cleanInquiry = String(inquiryId).trim().toUpperCase();
    const cleanUtr = utr ? String(utr).trim().toUpperCase() : null;
    const expectedPaise = Math.round(Number(expectedAmount) * 100);

    let transactions = [];
    try {
      // Fetch transactions from the last 24 hours
      transactions = await this.fetchRecentTransactions({ limit: 50 });
    } catch (err) {
      console.warn('[PhonePe Service] Notice during transaction polling:', err.message);
      return null;
    }

    // Pass 1: Explicit UTR match (Strict Verification when provided by user)
    if (cleanUtr) {
      for (const t of transactions) {
        if (t.paymentState !== 'COMPLETED' && t.paymentState !== 'SUCCESS') continue;
        const txId = String(t.transactionId || t.unitId || '').trim();
        if (claimedTxIds.has(txId)) continue;

        const candidateUtrs = [
          t.utr,
          t.bankReferenceNo,
          t.customerReferenceId,
          t.transactionId,
          t.providerReferenceId,
          t.merchantTransactionId,
          t.merchantOrderId,
          ...(Array.isArray(t.instrumentDetails) ? t.instrumentDetails.map((d) => d.utr || d.bankReferenceNo) : [])
        ]
          .filter(Boolean)
          .map((u) => String(u).replace(/[^A-Za-z0-9]/g, '').toUpperCase());

        if (candidateUtrs.some((u) => u === cleanUtr || u.endsWith(cleanUtr) || cleanUtr.endsWith(u))) {
          const paidPaise = Number(t.amount || 0);
          if (paidPaise < expectedPaise) {
            return {
              insufficientAmount: true,
              amount: paidPaise,
              expectedAmount: expectedPaise / 100,
              transaction: t
            };
          }
          return t;
        }
      }
      // CRITICAL: When user enters a specific UTR, do NOT fall back to auto-matching someone else's payment!
      return null;
    }

    // Pass 2: Transaction Note / Merchant Order ID match (PhonePe App, Web, etc.)
    for (const t of transactions) {
      if (t.paymentState !== 'COMPLETED' && t.paymentState !== 'SUCCESS') continue;
      const txId = String(t.transactionId || t.unitId || '').trim();
      if (claimedTxIds.has(txId)) continue;
      if (Number(t.amount) < expectedPaise) continue;

      const note = String(t.transactionNote || t.merchantTransactionId || t.merchantOrderId || '').toUpperCase();
      if (note.includes(cleanInquiry)) {
        return t;
      }
    }

    // Pass 3: Smart Auto-Match for Google Pay (GPay) & UPI Apps that strip custom notes
    // GPay hardcodes transactionNote: "UPI", or leaves it blank.
    const earliestAllowed = (minTimestamp ? minTimestamp : Date.now()) - (30 * 60 * 1000); // 30 min window

    for (const t of transactions) {
      if (t.paymentState !== 'COMPLETED' && t.paymentState !== 'SUCCESS') continue;
      const txId = String(t.transactionId || t.unitId || '').trim();
      if (claimedTxIds.has(txId)) continue;
      if (Number(t.amount) < expectedPaise) continue;

      if (t.transactionDate && t.transactionDate < earliestAllowed) continue;

      const rawNote = String(t.transactionNote || '').trim().toUpperCase();
      // Guard: If the transaction note clearly contains ANOTHER registration inquiry ID (e.g. EKDL-), do NOT match
      const containsOtherInquiry = /EKDL-[A-Z0-9-]+/.test(rawNote) && !rawNote.includes(cleanInquiry);
      if (containsOtherInquiry) continue;

      // Match unclaimed completed transaction with exact expected amount
      return t;
    }

    return null;
  }
}

export const phonePeService = new PhonePeService();
