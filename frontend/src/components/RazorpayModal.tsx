'use client';

interface RazorpaySuccessResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayErrorResponse {
  error: {
    code?: string;
    description?: string;
    source?: string;
    step?: string;
    reason?: string;
    metadata?: Record<string, unknown>;
  };
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, handler: (response: RazorpayErrorResponse) => void) => void;
}

interface RazorpayConstructor {
  new (options: unknown): RazorpayInstance;
}

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor;
  }
}

/**
 * Utility to dynamically load the Razorpay Standard Checkout SDK script
 */
let razorpayScriptPromise: Promise<boolean> | null = null;

export const loadRazorpayScript = (): Promise<boolean> => {
  if (razorpayScriptPromise) return razorpayScriptPromise;
  razorpayScriptPromise = new Promise((resolve) => {
    if (typeof window === 'undefined') {
      return resolve(false);
    }
    if (window.Razorpay) {
      return resolve(true);
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    const timeout = window.setTimeout(() => {
      razorpayScriptPromise = null;
      resolve(false);
    }, 12000);
    script.onload = () => {
      window.clearTimeout(timeout);
      resolve(true);
    };
    script.onerror = () => {
      window.clearTimeout(timeout);
      razorpayScriptPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });
  return razorpayScriptPromise;
};

export interface RazorpayOptions {
  keyId: string;
  orderId: string;
  amount: number; // in paise
  currency?: string;
  name?: string;
  description?: string;
  prefill?: {
    name?: string;
    contact?: string;
    email?: string;
  };
  notes?: Record<string, string>;
  onSuccess: (response: RazorpaySuccessResponse) => void;
  onFailure?: (error: unknown) => void;
  onDismiss?: () => void;
}

import toast from 'react-hot-toast';

/**
 * Open Razorpay Standard Checkout modal
 */
export const openRazorpayModal = async (options: RazorpayOptions): Promise<boolean> => {
  if (!options.keyId || !options.orderId || !Number.isFinite(options.amount) || options.amount <= 0) {
    toast.error('Payment order is incomplete. Please refresh and try again.');
    return false;
  }
  const isLoaded = await loadRazorpayScript();
  if (!isLoaded || !window.Razorpay) {
    toast.error('Failed to load Razorpay Checkout SDK. Please check your internet connection.');
    return false;
  }

  const razorpayOptions = {
    key: options.keyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '',
    amount: options.amount,
    currency: options.currency || 'INR',
    name: options.name || 'Ek Duje Ke Liye',
    description: options.description || 'Couple Event Registration Pass',
    image: '/logo.png',
    order_id: options.orderId,
    prefill: {
      name: options.prefill?.name || '',
      contact: options.prefill?.contact || '',
      email: options.prefill?.email || ''
    },
    notes: options.notes || {},
    theme: {
      color: '#f43f5e' // Rose-500 luxury accent
    },
    modal: {
      confirm_close: true,
      ondismiss: () => {
        if (options.onDismiss) {
          options.onDismiss();
        }
      }
    },
    handler: (response: RazorpaySuccessResponse) => {
      if (options.onSuccess) {
        options.onSuccess({
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_order_id: response.razorpay_order_id,
          razorpay_signature: response.razorpay_signature
        });
      }
    }
  };

  try {
    const rzp = new window.Razorpay(razorpayOptions);
    rzp.on('payment.failed', (response: RazorpayErrorResponse) => {
      console.error('[Razorpay Checkout Error]:', response.error);
      if (options.onFailure) {
        options.onFailure(response.error);
      }
    });
    rzp.open();
    return true;
  } catch (err) {
    console.error('Error opening Razorpay modal:', err);
    if (options.onFailure) {
      options.onFailure(err);
    }
    return false;
  }
};
