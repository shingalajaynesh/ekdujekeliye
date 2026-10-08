/**
 * Centralized Analytics and DataLayer Utility
 * Compatible with Google Tag Manager (GTM), GA4, and Meta Pixel.
 */

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
    fbq?: (...args: unknown[]) => void;
  }
}

/**
 * Push an event safely to window.dataLayer
 */
export function pushToDataLayer(payload: Record<string, unknown>) {
  if (typeof window === 'undefined') return;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push(payload);
}

/**
 * Event: view_event
 * Triggered when a user lands on and views an event's details/registration page.
 */
export function trackViewEvent(params: {
  event_id?: string;
  event_slug?: string;
  event_name?: string;
  event_city?: string;
  price?: number;
}) {
  pushToDataLayer({
    event: 'view_event',
    ...params
  });

  if (typeof window !== 'undefined' && typeof window.fbq === 'function') {
    window.fbq('track', 'ViewContent', {
      content_name: params.event_name || params.event_slug,
      content_ids: params.event_id ? [params.event_id] : undefined,
      content_type: 'product',
      value: params.price,
      currency: 'INR'
    });
  }
}

/**
 * Event: begin_registration
 * Triggered when a user initiates the registration process (e.g., selects a tier or starts filling the form).
 */
export function trackBeginRegistration(params: {
  event_id?: string;
  event_slug?: string;
  ticket_tier?: string;
}) {
  pushToDataLayer({
    event: 'begin_registration',
    ...params
  });
}

/**
 * Event: registration_complete
 * Triggered after successful submission of the couple registration form to the backend.
 */
export function trackRegistrationComplete(params: {
  event_id?: string;
  event_slug?: string;
  event_city?: string;
  ticket_tier?: string;
  inquiry_id?: string;
}) {
  pushToDataLayer({
    event: 'registration_complete',
    ...params
  });

  if (typeof window !== 'undefined' && typeof window.fbq === 'function') {
    window.fbq('track', 'CompleteRegistration', {
      content_name: params.ticket_tier || 'Registration',
      status: true
    });
  }
}

/**
 * Event: begin_checkout
 * Triggered when the payment modal/gateway checkout is opened for an inquiry.
 */
export function trackBeginCheckout(params: {
  event_id?: string;
  event_slug?: string;
  ticket_tier?: string;
  value?: number;
  currency?: string;
  inquiry_id?: string;
}) {
  const currency = params.currency || 'INR';
  pushToDataLayer({
    event: 'begin_checkout',
    currency,
    ...params
  });

  if (typeof window !== 'undefined' && typeof window.fbq === 'function') {
    window.fbq('track', 'InitiateCheckout', {
      value: params.value,
      currency,
      content_name: params.ticket_tier || params.event_slug
    });
  }
}

/**
 * Event: purchase
 * Triggered ONLY AFTER backend verifies the transaction and confirms payment captured.
 */
export function trackPurchase(params: {
  transaction_id: string;
  event_id?: string;
  event_slug?: string;
  ticket_tier?: string;
  value: number;
  currency?: string;
  payment_method?: string;
  inquiry_id?: string;
}) {
  const currency = params.currency || 'INR';
  const paymentMethod = params.payment_method || 'razorpay';

  pushToDataLayer({
    event: 'purchase',
    payment_method: paymentMethod,
    currency,
    ...params
  });

  if (typeof window !== 'undefined' && typeof window.fbq === 'function') {
    window.fbq('track', 'Purchase', {
      value: params.value,
      currency,
      transaction_id: params.transaction_id,
      content_name: params.ticket_tier || params.event_slug
    });
  }
}

/**
 * Event: photo_upload_complete
 * Triggered when couple photo is successfully uploaded and stored.
 */
export function trackPhotoUploadComplete(params: {
  inquiry_id: string;
  event_id?: string;
}) {
  pushToDataLayer({
    event: 'photo_upload_complete',
    ...params
  });
}

/**
 * Event: view_pass
 * Triggered when attendee loads and views their digital entry pass.
 */
export function trackViewPass(params: {
  inquiry_id: string;
  event_id?: string;
  event_name?: string;
  ticket_tier?: string;
}) {
  pushToDataLayer({
    event: 'view_pass',
    ...params
  });
}

/**
 * Event: view_gallery
 * Triggered when couple visits their event photo gallery.
 */
export function trackViewGallery(params: {
  inquiry_id: string;
  event_id?: string;
  event_name?: string;
}) {
  pushToDataLayer({
    event: 'view_gallery',
    ...params
  });
}

/**
 * Event: feedback_complete
 * Triggered when couple completes and submits their seminar feedback.
 */
export function trackFeedbackComplete(params: {
  token: string;
  overall_rating?: number;
  would_recommend?: boolean;
}) {
  pushToDataLayer({
    event: 'feedback_complete',
    ...params
  });
}
