import { env } from '../config/env.js';

/**
 * Server-Authoritative Transaction Readiness Gate
 * 
 * Enforces fail-closed validation on the complete registration-to-payment-to-pass
 * pipeline before any transactional mutation is permitted.
 */

export class TransactionReadinessPolicy {
  /**
   * Asserts whether an event is ready to accept couple registrations.
   * Fails closed if the event pipeline is partial, disconnected, or incomplete.
   * 
   * @param {Object} event - Event record
   * @param {Object} [options] - Options
   * @throws {Error} User-safe error if pipeline is not ready
   */
  static assertRegistrationReady(event, options = {}) {
    if (!event) {
      const err = new Error('Program/Event is required.');
      err.status = 400;
      throw err;
    }

    // Status checks
    if (event.status === 'registration_closed' || event.isRegistrationOpen === false || event.isInquiryClosed === true) {
      const err = new Error('Registrations for this seminar date are currently closed.');
      err.status = 400;
      err.code = 'REGISTRATION_CLOSED';
      throw err;
    }

    if (event.status === 'completed' || event.status === 'archived') {
      const err = new Error('This seminar has already concluded. Registrations are closed.');
      err.status = 400;
      err.code = 'EVENT_COMPLETED';
      throw err;
    }

    if (event.status === 'cancelled') {
      const err = new Error('This seminar has been cancelled.');
      err.status = 400;
      err.code = 'EVENT_CANCELLED';
      throw err;
    }

    if (event.status === 'housefull' || event.isHousefull === true) {
      const err = new Error('Housefull: This seminar is currently at full capacity.');
      err.status = 400;
      err.code = 'EVENT_HOUSEFULL';
      throw err;
    }

    return true;
  }

  /**
   * Asserts whether an event can initiate payment processing (order creation / checkout).
   * 
   * @param {Object} event
   * @param {Object} [options]
   * @throws {Error} User-safe error if payment cannot be accepted
   */
  static assertPaymentReady(event, options = {}) {
    this.assertRegistrationReady(event, options);

    // Guard: Early Registration Mode
    if (event.isPaymentEnabled === false || event.earlyRegistrationMode === true) {
      const err = new Error('Online payment for this event is not open yet. Registration is recorded, and you will receive a payment link on WhatsApp when payment opens.');
      err.status = 400;
      err.code = 'PAYMENT_NOT_OPEN';
      throw err;
    }

    // Check payment gateway readiness
    const isMega25Oct = Boolean(
      event.isMegaEvent ||
      event.id === 'prog-25oct-mega-seminar-2026' ||
      event.slug === 'couple-seminar-25-october-2026' ||
      (event.id && event.id.includes('25oct')) ||
      (event.targetDatabase && event.targetDatabase !== 'primary' && event.targetDatabase !== 'default')
    );

    if (isMega25Oct) {
      const isPhonePeReady = env.PHONEPE_PPP_ENABLED !== false && Boolean(env.PHONEPE_PPP_API_KEY);
      const isRazorpayReady = Boolean(
        (env.OCT25_RAZORPAY_KEY_ID && env.OCT25_RAZORPAY_KEY_SECRET) ||
        (env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET)
      );

      if (!isPhonePeReady && !isRazorpayReady) {
        const err = new Error('Online payment for this event is currently unavailable. Please contact support.');
        err.status = 400;
        err.code = 'GATEWAY_UNAVAILABLE';
        throw err;
      }
      return true;
    }

    if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
      const err = new Error('Payment gateway is not currently configured.');
      err.status = 400;
      err.code = 'GATEWAY_UNAVAILABLE';
      throw err;
    }

    return true;
  }
}
