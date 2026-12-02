import crypto from 'crypto';
import { env, normalizePhoneNumber } from '../../config/env.js';
import { BookOrder } from '../../models/BookOrder.js';
import { WhatsappMessage } from '../../models/WhatsappMessage.js';
import { sendFreeTextMessage, sendUtilityTemplate } from '../../integrations/whatsapp/whatsapp.service.js';
import { OFFICIAL_HELPLINE } from '../../config/helpline.js';

const DEFAULT_COURIER_NAME = 'Nandan Courier Limited';
const NANDAN_TRACKING_URL = 'https://shreenandancourier.com/';
const LEGACY_DTDC_TRACKING_URL = 'https://www.dtdc.com/track-your-shipment/';

function resolvePortalTrackingUrl(courierName, explicitUrl, orderId) {
  if (explicitUrl) return explicitUrl;
  const upper = String(courierName || '').toUpperCase();
  if (upper.includes('NANDAN')) return NANDAN_TRACKING_URL;
  if (upper === 'DTDC') return LEGACY_DTDC_TRACKING_URL;
  return `https://ekdujekeliye.in/book/track/${orderId}`;
}

function maskPhoneNumber(phone) {
  if (!phone || phone.length < 5) return '***';
  return String(phone).slice(0, 3) + '****' + String(phone).slice(-3);
}

export const bookWhatsAppService = {
  /**
   * Build bilingual Gujarati + English message text
   */
  buildMessageText(type, order) {
    const customerName = order.customerName || 'સાથી';
    const orderId = order.orderId;
    const totalAmount = order.pricing?.totalAmount || 249;
    const quantity = order.pricing?.quantity || 1;
    const city = order.shippingAddress?.city || 'તમારું શહેર';
    const state = order.shippingAddress?.state || 'Gujarat';
    const pincode = order.shippingAddress?.pincode || '';
    const courierName = order.fulfillment?.courierName || DEFAULT_COURIER_NAME;
    const trackingNumber = order.fulfillment?.trackingNumber || '';
    const portalTrackingUrl = resolvePortalTrackingUrl(courierName, order.fulfillment?.trackingUrl, orderId);
    const orderPageUrl = `https://ekdujekeliye.in/book/track/${orderId}`;
    const feedbackUrl = `https://ekdujekeliye.in/book/feedback?orderId=${orderId}`;

    switch (type) {
      case 'PAYMENT_PENDING':
        return [
          `નમસ્તે ${customerName}! 🙏`,
          ``,
          `'એક દૂજે કે લિયે' પુસ્તક ખરીદવા માટે તમારી વિગતો પ્રાપ્ત થઈ છે, પરંતુ ઓર્ડર પેમેન્ટ હજુ બાકી છે.`,
          `(We received your details for 'Ek Duje Ke Liye' book, but your payment of ₹${totalAmount} is currently pending.)`,
          ``,
          `📋 ઓર્ડર વિગતો (Order Details):`,
          `• Order ID: ${orderId}`,
          `• પુસ્તક (Book): એક દૂજે કે લિયે (${quantity} નકલ)`,
          `• કુલ ચૂકવવાપાત્ર (Total): ₹${totalAmount}`,
          ``,
          `તમારો ઓર્ડર કન્ફર્મ કરવા અને સુરક્ષિત હોમ ડિલિવરી મેળવવા માટે નીચેની લિંક પર ક્લિક કરીને ચૂકવણી પૂર્ણ કરો:`,
          `(To confirm your order and receive doorstep delivery, please complete your payment via the link below):`,
          `👉 https://ekdujekeliye.in/book/track/${orderId}`,
          ``,
          `સહાય હેલ્પલાઇન (Support): ${OFFICIAL_HELPLINE.display}`,
          `એક દૂજે કે લિયે (Ek Duje Ke Liye)`
        ].join('\n');

      case 'ORDER_CONFIRMED':
        return [
          `નમસ્તે ${customerName}! 🎉`,
          ``,
          `અભિનંદન! 'એક દૂજે કે લિયે' પુસ્તકનો તમારો ઓર્ડર સફળતાપૂર્વક સ્વીકારાઈ ગયો છે.`,
          `(Congratulations! Your order for 'Ek Duje Ke Liye' book has been successfully confirmed.)`,
          ``,
          `📋 ઓર્ડર વિગતો (Order Summary):`,
          `• Order ID: ${orderId}`,
          `• કુલ ચૂકવેલ રકમ (Amount Paid): ₹${totalAmount} (Prepaid via Razorpay)`,
          `• ડિલિવરી સરનામું (Address): ${city}, ${state} - ${pincode}`,
          ``,
          `તમારું પુસ્તક વોટરપ્રૂફ પેકિંગ સાથે આગામી 24 કલાકમાં કુરિયર દ્વારા રવાના કરવામાં આવશે.`,
          `(Your book is being securely packed and will be dispatched via courier within 24 hours.)`,
          ``,
          `🔍 લાઈવ ટ્રેકિંગ (Live Order Tracking):`,
          `👉 https://ekdujekeliye.in/book/track/${orderId}`,
          ``,
          `આભાર (Thank You),`,
          `એક દૂજે કે લિયે (Ek Duje Ke Liye)`
        ].join('\n');

      case 'ORDER_DISPATCHED':
        return [
          `નમસ્તે ${customerName}! 🚚`,
          ``,
          `ખુશખબર! તમારા 'એક દૂજે કે લિયે' પુસ્તકનો ઓર્ડર કુરિયર દ્વારા રવાના (Shipped) કરી દેવામાં આવ્યો છે.`,
          `(Great news! Your book order #${orderId} has been dispatched and is on its way to you.)`,
          ``,
          `📦 શિપિંગ વિગતો (Shipping Details):`,
          `• Order ID: ${orderId}`,
          `• કુરિયર પાર્ટનર (Courier): ${courierName}`,
          `• ટ્રેકિંગ નંબર (AWB No): ${trackingNumber || 'જનરેટ થઈ રહ્યો છે'}`,
          `• અંદાજિત સમય (Est. Delivery): 2-3 દિવસ (Business Days)`,
          ``,
          `🌐 ઓર્ડર પેજ & 1-ક્લિક AWB ટ્રેકિંગ:`,
          `👉 ${orderPageUrl}`,
          `🚚 ${courierName} પોર્ટલ: ${portalTrackingUrl}`,
          ``,
          `કુરિયર એક્ઝિક્યુટિવ તમારા આપેલા મોબાઈલ નંબર પર સંપર્ક કરશે.`,
          `(The courier delivery executive will contact you on your phone upon arrival.)`,
          ``,
          `એક દૂજે કે લિયે (Ek Duje Ke Liye)`
        ].join('\n');

      case 'ORDER_DELIVERED':
        return [
          `નમસ્તે ${customerName}! 📖✨`,
          ``,
          `તમારા સરનામે 'એક દૂજે કે લિયે' પુસ્તક સફળતાપૂર્વક ડિલિવર થઈ ગયું છે.`,
          `(Your 'Ek Duje Ke Liye' book has been successfully delivered to your doorstep.)`,
          ``,
          `આશા છે કે આ પુસ્તક તમારા દાંપત્ય જીવનમાં પ્રેમ, સમજણ અને આત્મીયતાનો નવો રંગ ભરશે.`,
          `(We hope this book brings new love, romance, and deep trust into your married life.)`,
          ``,
          `⭐ તમારો કિંમતી પ્રતિભાવ (Share Your Feedback):`,
          `પુસ્તક વિશે તમારો રિવ્યુ અમારા માટે અત્યંત મૂલ્યવાન છે. કૃપા કરીને ૧ મિનિટ ફાળવીને તમારો પ્રતિભાવ આપો:`,
          `(Please take 1 minute to share your review and feedback with us):`,
          `👉 ${feedbackUrl}`,
          ``,
          `શુભેચ્છાઓ સહિત (Warm Regards),`,
          `મનીષ વઘાસિયા (માનસ) & ટીમ એક દૂજે કે લિયે`
        ].join('\n');

      default:
        throw new Error(`Unknown book WhatsApp message type: ${type}`);
    }
  },

  /**
   * Get direct 1-click wa.me URL for an order with full pre-filled text
   */
  getWhatsAppWebUrl(type, order) {
    if (!order || !order.phone) return null;
    const cleanPhone = String(order.phone).replace(/\D/g, '').slice(-10);
    if (!cleanPhone || cleanPhone.length < 10) return null;
    const text = this.buildMessageText(type, order);
    return `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(text)}`;
  },

  /**
   * Dispatch a bilingual WhatsApp message for a book order
   */
  async sendMessage(type, order, { forced = false } = {}) {
    if (!order || !order.phone) {
      console.warn(`[Book WhatsApp] Skipped send: missing phone number on order ${order?.orderId}`);
      return { success: false, reason: 'MISSING_PHONE', error: 'ગ્રાહકનો મોબાઈલ નંબર ઉપલબ્ધ નથી.' };
    }

    const normalizedPhone = normalizePhoneNumber(order.phone);
    if (!normalizedPhone || normalizedPhone.length < 10) {
      return { success: false, reason: 'INVALID_PHONE', error: 'અમાન્ય મોબાઈલ નંબર (+91 10 અંક જરૂરી).' };
    }

    // Check if already sent (unless forced)
    if (!forced) {
      if (type === 'PAYMENT_PENDING' && order.whatsapp?.paymentReminderSent) {
        return { success: true, alreadySent: true };
      }
      if (type === 'ORDER_CONFIRMED' && order.whatsapp?.orderConfirmationSent) {
        return { success: true, alreadySent: true };
      }
      if (type === 'ORDER_DISPATCHED' && order.whatsapp?.shippingUpdateSent) {
        return { success: true, alreadySent: true };
      }
      if (type === 'ORDER_DELIVERED' && order.whatsapp?.deliveryFeedbackSent) {
        return { success: true, alreadySent: true };
      }
    }

    const text = this.buildMessageText(type, order);
    const idempotencyKey = `book_wa:${type}:${order.orderId}:${Date.now()}`;
    const providerMode = env.WHATSAPP_MODE === 'production' ? 'META' : 'MOCK';

    try {
      let result;
      if (type === 'ORDER_DISPATCHED') {
        const courierName = order.fulfillment?.courierName || DEFAULT_COURIER_NAME;
        const trackingNumber = order.fulfillment?.trackingNumber || 'જનરેટ થઈ રહ્યો છે';
        result = await sendUtilityTemplate({
          templateKey: 'edkl_book_dispatched_nandan_v1',
          languageCode: 'gu',
          recipientPhone: normalizedPhone,
          inquiryId: order.orderId,
          customerId: order.orderId,
          trigger: 'book_order_dispatched',
          messageType: 'custom',
          executionSource: 'NORMAL',
          providerMode,
          idempotencyKey,
          variables: {
            customerName: order.customerName || 'સાથી',
            orderId: order.orderId,
            courierName,
            trackingNumber
          }
        });

        // Fallback to free text only if Meta template is not yet approved (132001)
        const errText = String(result?.rawError || result?.error || '');
        if (!result?.success && (String(result?.code) === '132001' || errText.includes('132001'))) {
          result = await sendFreeTextMessage({
            recipientPhone: normalizedPhone,
            text,
            inquiryId: order.orderId,
            adminName: 'Ek Duje Ke Liye Book Center',
            executionSource: 'BOOK_ORDER_LIFECYCLE',
            providerMode
          });
        }
      } else {
        // Dispatch using sendFreeTextMessage which handles both test/mock mode and live Meta Graph API
        result = await sendFreeTextMessage({
          recipientPhone: normalizedPhone,
          text,
          inquiryId: order.orderId,
          adminName: 'Ek Duje Ke Liye Book Center',
          executionSource: 'BOOK_ORDER_LIFECYCLE',
          providerMode
        });
      }

      if (!result.success) {
        console.warn(`[Book WhatsApp] Dispatch failed for ${order.orderId}:`, result.error, result.code);
        let userFriendlyError = result.error || 'WhatsApp મોકલવામાં સમસ્યા આવી.';
        if (result.code === '131047' || (result.error && result.error.includes('24 hours'))) {
          userFriendlyError = 'Meta WhatsApp ની 24 કલાકની સમય મર્યાદા (Customer Window Expired). કૃપા કરીને wa.me લિંક પરથી સીધો મેસેજ મોકલો.';
        } else if (result.code === '190' || (result.error && result.error.includes('token'))) {
          userFriendlyError = 'Meta WhatsApp Access Token એક્સપાયર થયેલ છે. કૃપા કરીને wa.me લિંક વાપરો.';
        }
        return {
          success: false,
          error: userFriendlyError,
          code: result.code,
          rawError: result.error
        };
      }

      // Update flag on order document ONLY WHEN DISPATCH SUCCEEDED
      if (!order.whatsapp) order.whatsapp = {};
      if (type === 'PAYMENT_PENDING') {
        order.whatsapp.paymentReminderSent = true;
        order.whatsapp.paymentReminderSentAt = new Date();
      } else if (type === 'ORDER_CONFIRMED') {
        order.whatsapp.orderConfirmationSent = true;
        order.whatsapp.orderConfirmationSentAt = new Date();
      } else if (type === 'ORDER_DISPATCHED') {
        order.whatsapp.shippingUpdateSent = true;
        order.whatsapp.shippingUpdateSentAt = new Date();
      } else if (type === 'ORDER_DELIVERED') {
        order.whatsapp.deliveryFeedbackSent = true;
        order.whatsapp.deliveryFeedbackSentAt = new Date();
      }
      if (typeof order.save === 'function') {
        await order.save();
      } else if (order.orderId) {
        await BookOrder.updateOne({ orderId: order.orderId }, { $set: { whatsapp: order.whatsapp } });
      }

      return {
        success: true,
        type,
        orderId: order.orderId,
        recipient: maskPhoneNumber(normalizedPhone),
        result
      };
    } catch (err) {
      console.error(`[Book WhatsApp Dispatch Error] ${type} for ${order.orderId}:`, err.message);
      return {
        success: false,
        error: err.message || 'WhatsApp મોકલવામાં સમસ્યા આવી.'
      };
    }
  }
};
