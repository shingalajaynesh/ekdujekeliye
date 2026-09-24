import { env } from '../../config/env.js';

/**
 * PhonePe Dynamic UPI QR Gateway Integration Service (TrueUPI prod.trueupi.me)
 * Implements TrueUPI API Specification: https://prod.trueupi.me/docs
 */
export class PhonePeService {
  constructor() {
    this.baseUrl = (env.PHONEPE_BASE_URL || 'https://prod.trueupi.me').replace(/\/+$/, '');
    this.apiKey = env.PHONEPE_API_KEY || 'cmuca482w0001nsmkilt7tpiu';

    this.phone = env.PHONEPE_PHONE || '9924904555';
    this.merchantId = env.PHONEPE_MERCHANT_ID || 'M23S03VHZSCXE';
    this.groupId = env.PHONEPE_GROUP_ID || '19148660';
    this.storeId = env.PHONEPE_STORE_ID || 'MS2601291440429724675776';
    this.vpa = env.PHONEPE_VPA || 'Q240427916@ybl';
    this.merchantName = env.PHONEPE_MERCHANT_NAME || 'SEVEN HEAVEN SUPER MART';

    this._txCache = null;
    this._txCacheExpiry = 0;
    this._mockTransactions = null;
  }

  get apiBase() {
    return this.baseUrl;
  }

  /**
   * For testing & hermetic test suites: allows setting mock transactions
   */
  setMockTransactions(list) {
    this._mockTransactions = Array.isArray(list) ? list : null;
  }

  /**
   * Internal helper to make authorized POST requests to TrueUPI gateway
   */
  async _postGateway(endpoint, payload, { timeoutMs = 8000 } = {}) {
    if (!this.baseUrl || !this.apiKey) {
      throw new Error('[PhonePe Service] TrueUPI credentials (PHONEPE_BASE_URL, PHONEPE_API_KEY) are not configured.');
    }

    const res = await fetch(`${this.baseUrl}${endpoint}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout ? AbortSignal.timeout(timeoutMs) : undefined
    });

    const data = await res.json().catch(() => null);

    if (res.status === 429) {
      return { ok: false, rateLimited: true, status: 429 };
    }

    if (res.ok && data && (data.ok || Array.isArray(data) || Array.isArray(data.transactions))) {
      return { ok: true, data };
    }

    const err = new Error(data?.error || `TrueUPI gateway returned HTTP ${res.status}`);
    err.status = res.status;
    err.data = data;
    throw err;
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

    // Standard NPCI UPI URI Specification with strictly locked/fixed amount and note:
    // 1. Exclude 'mam' (minimum amount) because Google Pay/PhonePe treat 'mam' as an editable amount.
    // 2. Include 'tr' (transaction reference) and 'mode=02' (dynamic merchant checkout) which instructs UPI apps to freeze both amount and note.
    let uri = `upi://pay?pa=${encodeURIComponent(cleanVpa)}&pn=${encodeURIComponent(cleanPayee)}&mc=5411&tr=${encodeURIComponent(cleanInquiryId)}&tn=${encodeURIComponent(cleanInquiryId)}&am=${formattedAmount}&cu=INR&mode=02&purpose=00`;
    return uri;
  }

  /**
   * Direct Transaction Status Verification via TrueUPI (POST /api/v1/status)
   */
  async fetchTransactionStatus({ transactionId, phoneNumber = this.phone } = {}) {
    if (!transactionId) return null;
    const payload = {
      transactionId: String(transactionId).trim(),
      phoneNumber: String(phoneNumber || this.phone).trim()
    };

    try {
      const result = await this._postGateway('/api/v1/status', payload);
      if (result.ok && result.data && result.data.ok) {
        return result.data;
      }
    } catch {
      return null;
    }
    return null;
  }

  /**
   * Lists merchants linked to a PhonePe account (POST /api/v1/merchants)
   */
  async fetchMerchants({ phoneNumber = this.phone } = {}) {
    const payload = { phoneNumber: String(phoneNumber || this.phone).trim() };
    const result = await this._postGateway('/api/v1/merchants', payload);
    return result.data;
  }

  /**
   * Lists stores linked to a merchant (POST /api/v1/stores)
   */
  async fetchStores({ phoneNumber = this.phone, merchantId = this.merchantId, size = 50, offset = 0 } = {}) {
    const payload = {
      phoneNumber: String(phoneNumber || this.phone).trim(),
      merchantId: String(merchantId || this.merchantId).trim(),
      size: Math.min(Number(size) || 50, 200),
      offset: Number(offset) || 0
    };
    const result = await this._postGateway('/api/v1/stores', payload);
    return result.data;
  }

  /**
   * Fetches recent transactions for the configured PhonePe business merchant store (POST /api/v1/transactions)
   */
  async fetchRecentTransactions({ limit = 50, from, to } = {}) {
    if (this._mockTransactions) {
      return this._mockTransactions;
    }

    if (!this.phone || !this.merchantId) {
      throw new Error('PhonePe credentials (PHONEPE_PHONE, PHONEPE_MERCHANT_ID) are not configured.');
    }

    const now = Date.now();
    if (this._txCache && now < this._txCacheExpiry && !from && !to) {
      return this._txCache;
    }

    const payload = {
      phoneNumber: this.phone,
      merchantId: this.merchantId,
      ...(this.storeId ? { storeId: this.storeId } : {}),
      size: Math.min(limit, 100),
      ...(from ? { from } : {}),
      ...(to ? { to } : {})
    };

    try {
      const result = await this._postGateway('/api/v1/transactions', payload);
      if (result.rateLimited) {
        console.warn('[PhonePe Service] Rate limit hit on gateway, using cached/empty list.');
        return this._txCache || [];
      }

      const list = Array.isArray(result.data) ? result.data : (result.data?.transactions || []);
      this._txCache = list;
      this._txCacheExpiry = Date.now() + 5000; // 5s cache from time of receipt
      return list;
    } catch (err) {
      if (this._txCache) {
        return this._txCache;
      }
      throw err;
    }
  }

  /**
   * Scans recent PhonePe transactions or queries transaction status to locate a completed
   * transaction matching the inquiry ID and amount.
   * Supports:
   * 0. Real-time direct status check via TrueUPI /api/v1/status (when UTR/txId provided)
   * 1. Direct UTR / Bank Reference match (when provided or detected in recent list)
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

    // Pass 0: Direct TrueUPI /api/v1/status lookup ONLY when identifier is a PhonePe internal transaction ID (e.g. starts with T26... or OM...)
    // NOTE: TrueUPI /api/v1/status proxies to PhonePe /apis/merchant-insights/v3/transactions/transaction/{id}/details which returns HTTP 404 for 12-digit bank UTRs.
    const isPhonePeInternalId = cleanUtr && /^[A-Z][A-Z0-9]{15,}$/i.test(cleanUtr);
    if (cleanUtr && isPhonePeInternalId) {
      try {
        const statusRes = await this.fetchTransactionStatus({ transactionId: cleanUtr, phoneNumber: this.phone });
        if (statusRes && statusRes.ok && statusRes.status === 'COMPLETED' && statusRes.transaction) {
          const t = statusRes.transaction;
          const txId = String(t.transactionId || t.unitId || cleanUtr).trim();

          const candidateUtrs = [
            t.utr,
            t.bankReferenceNo,
            t.customerReferenceId,
            t.transactionId,
            t.providerReferenceId,
            t.merchantTransactionId,
            t.merchantOrderId
          ].filter(Boolean).map((u) => String(u).trim().toUpperCase());

          const isClaimed = claimedTxIds.has(txId) ||
            claimedTxIds.has(cleanUtr) ||
            (t.utr && claimedTxIds.has(String(t.utr).trim().toUpperCase())) ||
            candidateUtrs.some((u) => claimedTxIds.has(u));

          if (!isClaimed) {
            let paidPaise = Number(t.amount || 0);
            if (t.amountMoney?.currency === 'INR' && t.amountMoney?.amount) {
              const moneyAmt = Number(t.amountMoney.amount);
              paidPaise = (moneyAmt === expectedAmount || paidPaise === expectedAmount) ? Math.round(expectedAmount * 100) : paidPaise;
            }
            if (paidPaise < 1000 && expectedPaise >= 1000) {
              paidPaise = Math.round(paidPaise * 100);
            }

            if (paidPaise < expectedPaise) {
              return {
                insufficientAmount: true,
                amount: paidPaise,
                expectedAmount: expectedPaise / 100,
                transaction: t
              };
            }

            return {
              ...t,
              amount: paidPaise,
              transactionId: txId,
              utr: t.utr || cleanUtr
            };
          }
        }
      } catch (statusErr) {
        console.warn('[PhonePe Service] Direct status lookup notice:', statusErr.message);
      }
    }

    let transactions = [];
    try {
      transactions = await this.fetchRecentTransactions({ limit: cleanUtr ? 100 : 50 });
    } catch (err) {
      console.warn('[PhonePe Service] Notice during transaction polling:', err.message);
      return null;
    }

    // Pass 1: Explicit UTR match (Strict Verification when provided by user)
    if (cleanUtr) {
      for (const t of transactions) {
        if (t.paymentState !== 'COMPLETED' && t.paymentState !== 'SUCCESS') continue;
        const txId = String(t.transactionId || t.unitId || '').trim();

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

        if (claimedTxIds.has(txId) || claimedTxIds.has(cleanUtr) || candidateUtrs.some((u) => claimedTxIds.has(u))) continue;

        if (candidateUtrs.some((u) => u === cleanUtr || u.endsWith(cleanUtr) || cleanUtr.endsWith(u))) {
          let paidPaise = Number(t.amount || 0);
          if (t.amountMoney?.currency === 'INR' && t.amountMoney?.amount) {
            const moneyAmt = Number(t.amountMoney.amount);
            paidPaise = (moneyAmt === expectedAmount || paidPaise === expectedAmount) ? Math.round(expectedAmount * 100) : paidPaise;
          }
          if (paidPaise < 1000 && expectedPaise >= 1000) {
            paidPaise = Math.round(paidPaise * 100);
          }

          if (paidPaise < expectedPaise) {
            return {
              insufficientAmount: true,
              amount: paidPaise,
              expectedAmount: expectedPaise / 100,
              transaction: t
            };
          }
          return {
            ...t,
            amount: paidPaise,
            transactionId: txId || cleanUtr,
            utr: t.utr || cleanUtr
          };
        }
      }
      // CRITICAL: When user enters a specific UTR, do NOT fall back to auto-matching someone else's payment!
      return null;
    }

    // Pass 2: Transaction Note / Merchant Order ID match (PhonePe App, Web, etc.)
    for (const t of transactions) {
      if (t.paymentState !== 'COMPLETED' && t.paymentState !== 'SUCCESS') continue;
      const txId = String(t.transactionId || t.unitId || '').trim();
      const candidateUtrs = [
        t.utr,
        t.bankReferenceNo,
        t.customerReferenceId,
        t.transactionId,
        t.providerReferenceId,
        t.merchantTransactionId,
        t.merchantOrderId
      ].filter(Boolean).map((u) => String(u).replace(/[^A-Za-z0-9]/g, '').toUpperCase());
      if (claimedTxIds.has(txId) || candidateUtrs.some((u) => claimedTxIds.has(u))) continue;
      if (Number(t.amount) < expectedPaise) continue;

      const note = String(t.transactionNote || t.merchantTransactionId || t.merchantOrderId || '').toUpperCase();
      if (note.includes(cleanInquiry)) {
        return t;
      }
    }

    // Pass 3: Smart Auto-Match for Google Pay (GPay) & UPI Apps that strip custom notes
    const earliestAllowed = (minTimestamp ? minTimestamp : Date.now()) - (30 * 60 * 1000); // 30 min window

    for (const t of transactions) {
      if (t.paymentState !== 'COMPLETED' && t.paymentState !== 'SUCCESS') continue;
      const txId = String(t.transactionId || t.unitId || '').trim();
      const candidateUtrs = [
        t.utr,
        t.bankReferenceNo,
        t.customerReferenceId,
        t.transactionId,
        t.providerReferenceId,
        t.merchantTransactionId,
        t.merchantOrderId
      ].filter(Boolean).map((u) => String(u).replace(/[^A-Za-z0-9]/g, '').toUpperCase());
      if (claimedTxIds.has(txId) || candidateUtrs.some((u) => claimedTxIds.has(u))) continue;
      if (Number(t.amount) < expectedPaise) continue;

      if (t.transactionDate && t.transactionDate < earliestAllowed) continue;

      const rawNote = String(t.transactionNote || '').trim().toUpperCase();
      const containsOtherInquiry = /EKDL-[A-Z0-9-]+/.test(rawNote) && !rawNote.includes(cleanInquiry);
      if (containsOtherInquiry) continue;

      return t;
    }

    return null;
  }
}

export const phonePeService = new PhonePeService();
