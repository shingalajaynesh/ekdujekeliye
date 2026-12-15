import { BookOrder } from '../../../types/book';
import { OFFICIAL_HELPLINE } from '@/constants/helpline';

export const COURIER_PARTNERS = [
  { name: 'Nandan Courier Limited', trackingBaseUrl: 'https://shreenandancourier.com/', appendNumber: false }
];

export const NANDAN_PORTAL_URL = 'https://shreenandancourier.com/';

export type BookWhatsAppMessageType = 'PAYMENT_PENDING' | 'ORDER_CONFIRMED' | 'ORDER_DISPATCHED' | 'ORDER_DELIVERED';
export type PrintLayoutMode = '4x6';

export function buildBookWhatsAppText(type: BookWhatsAppMessageType, order: Partial<BookOrder>): string {
  const customerName = order.customerName || 'સાથી';
  const orderId = order.orderId || '';
  const totalAmount = order.pricing?.totalAmount || 249;
  const quantity = order.pricing?.quantity || 1;
  const city = order.shippingAddress?.city || 'તમારું શહેર';
  const state = order.shippingAddress?.state || 'Gujarat';
  const pincode = order.shippingAddress?.pincode || '';
  const courierName = order.fulfillment?.courierName || 'Nandan Courier Limited';
  const trackingNumber = order.fulfillment?.trackingNumber || '';
  const upperCourier = courierName.toUpperCase();
  const portalUrl =
    order.fulfillment?.trackingUrl ||
    (upperCourier.includes('NANDAN')
      ? NANDAN_PORTAL_URL
      : `https://ekdujekeliye.in/book/track/${orderId}`);
  const trackingUrl = `https://ekdujekeliye.in/book/track/${orderId}`;
  const feedbackUrl = `https://ekdujekeliye.in/book/feedback?orderId=${orderId}`;

  switch (type) {
    case 'PAYMENT_PENDING':
      return [
        `નમસ્તે ${customerName}!`,
        ``,
        `'એક દૂજે કે લિયે' પુસ્તક ખરીદવા માટે તમારી વિગતો પ્રાપ્ત થઈ છે, પરંતુ ઓર્ડર પેમેન્ટ હજુ બાકી છે.`,
        `(We received your details for 'Ek Duje Ke Liye' book, but your payment of ₹${totalAmount} is currently pending.)`,
        ``,
        `ઓર્ડર વિગતો (Order Details):`,
        `• Order ID: ${orderId}`,
        `• પુસ્તક: એક દૂજે કે લિયે (${quantity} નકલ)`,
        `• કુલ ચૂકવવાપાત્ર: ₹${totalAmount}`,
        ``,
        `તમારો ઓર્ડર કન્ફર્મ કરવા અને સુરક્ષિત હોમ ડિલિવરી મેળવવા માટે નીચેની લિંક પર ક્લિક કરીને ચૂકવણી પૂર્ણ કરો:`,
        `(To confirm your order and receive doorstep delivery, please complete your payment via the link below):`,
        `https://ekdujekeliye.in/book/track/${orderId}`,
        ``,
        `સહાય હેલ્પલાઇન: ${OFFICIAL_HELPLINE.display}`,
        `એક દૂજે કે લિયે (Ek Duje Ke Liye)`
      ].join('\n');

    case 'ORDER_CONFIRMED':
      return [
        `નમસ્તે ${customerName}!`,
        ``,
        `અભિનંદન! 'એક દૂજે કે લિયે' પુસ્તકનો તમારો ઓર્ડર સફળતાપૂર્વક સ્વીકારાઈ ગયો છે.`,
        `(Congratulations! Your order for 'Ek Duje Ke Liye' book has been successfully confirmed.)`,
        ``,
        `ઓર્ડર વિગતો (Order Summary):`,
        `• Order ID: ${orderId}`,
        `• કુલ ચૂકવેલ રકમ: ₹${totalAmount} (Prepaid via Razorpay)`,
        `• ડિલિવરી સરનામું: ${city}, ${state} - ${pincode}`,
        ``,
        `તમારું પુસ્તક વોટરપ્રૂફ પેકિંગ સાથે આગામી 24 કલાકમાં કુરિયર દ્વારા રવાના કરવામાં આવશે.`,
        `(Your book is being securely packed and will be dispatched via courier within 24 hours.)`,
        ``,
        `લાઈવ ઓર્ડર ટ્રેકિંગ:`,
        `https://ekdujekeliye.in/book/track/${orderId}`,
        ``,
        `આભાર,`,
        `એક દૂજે કે લિયે (Ek Duje Ke Liye)`
      ].join('\n');

    case 'ORDER_DISPATCHED':
      return [
        `નમસ્તે ${customerName}!`,
        ``,
        `તમારા 'એક દૂજે કે લિયે' પુસ્તકનો ઓર્ડર કુરિયર દ્વારા રવાના (Shipped) કરી દેવામાં આવ્યો છે.`,
        `(Great news! Your book order #${orderId} has been dispatched and is on its way to you.)`,
        ``,
        `શિપિંગ વિગતો (Shipping Details):`,
        `• Order ID: ${orderId}`,
        `• કુરિયર પાર્ટનર: ${courierName}`,
        `• ટ્રેકિંગ નંબર (AWB No): ${trackingNumber || 'જનરેટ થઈ રહ્યો છે'}`,
        `• અંદાજિત સમય: 2-3 દિવસ`,
        ``,
        `ઓર્ડર પેજ & 1-ક્લિક AWB ટ્રેકિંગ:`,
        `${trackingUrl}`,
        `કુરિયર પોર્ટલ: ${portalUrl}`,
        ``,
        `કુરિયર એક્ઝિક્યુટિવ તમારા આપેલા મોબાઈલ નંબર પર સંપર્ક કરશે.`,
        `એક દૂજે કે લિયે (Ek Duje Ke Liye)`
      ].join('\n');

    case 'ORDER_DELIVERED':
      return [
        `નમસ્તે ${customerName}!`,
        ``,
        `તમારા સરનામે 'એક દૂજે કે લિયે' પુસ્તક સફળતાપૂર્વક ડિલિવર થઈ ગયું છે.`,
        `(Your 'Ek Duje Ke Liye' book has been successfully delivered to your doorstep.)`,
        ``,
        `તમારો કિંમતી પ્રતિભાવ (Share Your Feedback):`,
        `પુસ્તક વિશે તમારો રિવ્યુ અમારા માટે અત્યંત મૂલ્યવાન છે:`,
        `${feedbackUrl}`,
        ``,
        `શુભેચ્છાઓ સહિત,`,
        `મનીષ વઘાસિયા (માનસ) & ટીમ એક દૂજે કે લિયે`
      ].join('\n');

    default:
      return '';
  }
}

export function buildBookWhatsAppUrl(type: BookWhatsAppMessageType, order: Partial<BookOrder>): string {
  const digits = (order.phone || '').replace(/\D/g, '').slice(-10);
  if (!digits || digits.length < 10) return '#';
  const text = buildBookWhatsAppText(type, order);
  return `https://wa.me/91${digits}?text=${encodeURIComponent(text)}`;
}
