import { apiClient } from './apiClient';
import { BookCatalog, BookOrderTrackingView, BookFeedback, BookFeedbackSubmission } from '../types/book';

export const bookApi = {
  /**
   * Get public book catalog and pricing metadata
   */
  async getCatalog(): Promise<{ success: boolean; catalog: BookCatalog }> {
    return apiClient('/api/book/catalog');
  },

  /**
   * Create draft order and initiate Razorpay checkout
   */
  async createOrder(payload: {
    customerName: string;
    phone: string;
    alternatePhone?: string;
    email?: string;
    addressLine1: string;
    addressLine2?: string;
    landmark?: string;
    city: string;
    state?: string;
    pincode: string;
    quantity?: number;
  }): Promise<{
    success: boolean;
    alreadyPaid?: boolean;
    reusedDraft?: boolean;
    trackingUrl?: string;
    orderId: string;
    razorpayOrderId?: string;
    amount?: number;
    currency?: string;
    keyId?: string;
    customer?: {
      name: string;
      phone: string;
      email?: string;
    };
  }> {
    return apiClient('/api/book/checkout/create-order', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  /**
   * Resume or initialize Razorpay payment for an existing draft book order
   */
  async retryPayment(orderId: string): Promise<{
    success: boolean;
    alreadyPaid?: boolean;
    orderId: string;
    razorpayOrderId?: string;
    amount?: number;
    currency?: string;
    keyId?: string;
    customer?: {
      name: string;
      phone: string;
      email?: string;
    };
    trackingUrl?: string;
    error?: string;
  }> {
    return apiClient('/api/book/checkout/retry-payment', {
      method: 'POST',
      body: JSON.stringify({ orderId })
    });
  },

  /**
   * Verify Razorpay payment signature
   */
  async verifyPayment(payload: {
    orderId: string;
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }): Promise<{
    success: boolean;
    orderId: string;
    paymentId: string;
    amount: number;
    trackingUrl: string;
  }> {
    return apiClient('/api/book/checkout/verify', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  /**
   * Public live order tracking lookup
   */
  async getOrderTracking(orderId: string): Promise<{
    success: boolean;
    order: BookOrderTrackingView;
  }> {
    return apiClient(`/api/book/track/${encodeURIComponent(orderId)}`, {
      skipCache: true
    });
  },

  /**
   * Submit reader feedback & review
   */
  async submitFeedback(payload: BookFeedbackSubmission): Promise<{
    success: boolean;
    feedbackId?: string;
    message: string;
  }> {
    return apiClient('/api/book/feedback', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  /**
   * Get approved public book reviews
   */
  async getPublicFeedbacks(limit = 10): Promise<{
    success: boolean;
    feedbacks: BookFeedback[];
  }> {
    return apiClient(`/api/book/feedbacks?limit=${limit}`);
  }
};

