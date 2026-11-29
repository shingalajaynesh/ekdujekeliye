'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { bookApi } from '../../../services/bookApi';
import { loadRazorpayScript } from '../../../components/RazorpayModal';
import {
  XIcon,
  ShieldCheckIcon,
  TruckIcon,
  AlertTriangleIcon,
  RefreshCwIcon
} from '../../../components/Icons';

interface BookCheckoutDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  initialQuantity?: number;
}

const INDIAN_STATES = [
  'Gujarat',
  'Maharashtra',
  'Rajasthan',
  'Madhya Pradesh',
  'Delhi',
  'Karnataka',
  'Uttar Pradesh',
  'Punjab',
  'Haryana',
  'Goa',
  'Telangana',
  'Tamil Nadu',
  'West Bengal',
  'Other'
];

export const BookCheckoutDrawer: React.FC<BookCheckoutDrawerProps> = ({
  isOpen,
  onClose,
  initialQuantity = 1
}) => {
  const router = useRouter();

  const [quantity, setQuantity] = useState<number>(initialQuantity);
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [alternatePhone, setAlternatePhone] = useState('');
  const [email, setEmail] = useState('');

  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [landmark, setLandmark] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('Gujarat');
  const [pincode, setPincode] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [draftOrder, setDraftOrder] = useState<{ orderId: string; signatureKey: string } | null>(null);
  const [checkingPayment, setCheckingPayment] = useState(false);

  // Lock body scroll when drawer is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') onClose();
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        document.body.style.overflow = 'unset';
        window.removeEventListener('keydown', handleKeyDown);
      };
    } else {
      document.body.style.overflow = 'unset';
    }
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const unitPrice = 199;
  const shippingFee = 50;
  const bookSubtotal = unitPrice * quantity;
  const totalAmount = bookSubtotal + shippingFee;

  const checkExistingOrderPayment = async (orderId: string): Promise<boolean> => {
    try {
      setCheckingPayment(true);
      const trackRes = await bookApi.getOrderTracking(orderId);
      if (trackRes.success && trackRes.order?.paymentStatus === 'captured') {
        onClose();
        router.push(`/book/track/${orderId}`);
        return true;
      }
    } catch {
      // Ignore silent reconcile lookup error
    } finally {
      setCheckingPayment(false);
    }
    return false;
  };

  const handleProceedToPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!customerName.trim()) {
      setErrorMessage('કૃપા કરીને તમારું પૂરું નામ લખો (Please enter your full name).');
      return;
    }
    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      setErrorMessage('કૃપા કરીને માન્ય 10 અંકનો મોબાઈલ નંબર લખો (Valid 10-digit mobile required).');
      return;
    }
    if (!addressLine1.trim()) {
      setErrorMessage('ઘર / ફ્લેટ / સોસાયટીનું સરનામું લખો (House / Society address required).');
      return;
    }
    if (!city.trim()) {
      setErrorMessage('શહેરનું નામ લખો (City is required).');
      return;
    }
    const cleanPin = pincode.trim();
    if (!/^\d{6}$/.test(cleanPin)) {
      setErrorMessage('માન્ય 6 અંકનો PIN કોડ લખો (Valid 6-digit PIN code required).');
      return;
    }

    const currentSigKey = JSON.stringify({
      customerName: customerName.trim(),
      cleanPhone,
      alternatePhone: alternatePhone.trim(),
      email: email.trim(),
      addressLine1: addressLine1.trim(),
      addressLine2: addressLine2.trim(),
      landmark: landmark.trim(),
      city: city.trim(),
      state: state.trim(),
      cleanPin,
      quantity
    });

    setSubmitting(true);

    try {
      // 1. Ensure Razorpay SDK is loaded
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        throw new Error('Payment gateway failed to load. Check your internet connection.');
      }

      // 2. Reuse existing session draft order if user didn't change details (prevents duplicate drafts)
      let activeOrderId = '';
      let activeRazorpayOrderId = '';
      let activeAmount = totalAmount;
      let activeKeyId = '';

      if (draftOrder && draftOrder.signatureKey === currentSigKey) {
        const retryRes = await bookApi.retryPayment(draftOrder.orderId);
        if (retryRes.alreadyPaid) {
          onClose();
          router.push(`/book/track/${draftOrder.orderId}`);
          return;
        }
        if (retryRes.success && retryRes.razorpayOrderId && retryRes.keyId) {
          activeOrderId = retryRes.orderId;
          activeRazorpayOrderId = retryRes.razorpayOrderId;
          activeAmount = retryRes.amount || totalAmount;
          activeKeyId = retryRes.keyId;
        }
      }

      if (!activeRazorpayOrderId) {
        const res = await bookApi.createOrder({
          customerName: customerName.trim(),
          phone: cleanPhone,
          alternatePhone: alternatePhone.trim(),
          email: email.trim(),
          addressLine1: addressLine1.trim(),
          addressLine2: addressLine2.trim(),
          landmark: landmark.trim(),
          city: city.trim(),
          state: state.trim(),
          pincode: cleanPin,
          quantity
        });

        if (!res.success) {
          throw new Error('Order creation failed. Please try again.');
        }

        if (res.alreadyPaid) {
          onClose();
          router.push(`/book/track/${res.orderId}`);
          return;
        }

        if (!res.razorpayOrderId || !res.keyId || !res.amount) {
          throw new Error('Order creation failed. Please try again.');
        }

        activeOrderId = res.orderId;
        activeRazorpayOrderId = res.razorpayOrderId;
        activeAmount = res.amount;
        activeKeyId = res.keyId;
        setDraftOrder({ orderId: activeOrderId, signatureKey: currentSigKey });
      }

      // 3. Launch Razorpay Checkout Modal
      const options = {
        key: activeKeyId,
        amount: activeAmount * 100, // paise
        currency: 'INR',
        name: 'Ek Duje Ke Liye',
        description: `પુસ્તક ઓર્ડર (#${activeOrderId}) - ${quantity} નકલ`,
        image: '/images/book/front-cover.jpg',
        order_id: activeRazorpayOrderId,
        prefill: {
          name: customerName,
          contact: cleanPhone,
          email: email || ''
        },
        theme: {
          color: '#BE123C'
        },
        handler: async (response: any) => {
          try {
            const verifyRes = await bookApi.verifyPayment({
              orderId: activeOrderId,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature
            });

            if (verifyRes.success) {
              onClose();
              router.push(`/book/track/${activeOrderId}`);
              return;
            }
          } catch (verErr: any) {
            // Fallback self-heal lookup in case webhook captured or network fluctuated after UPI switch
            const healed = await checkExistingOrderPayment(activeOrderId);
            if (healed) return;
            setErrorMessage(
              verErr.message ||
                `પેમેન્ટ કન્ફર્મ કરવામાં વિલંબ થયો. તમારો ઓર્ડર નંબર ${activeOrderId} સુરક્ષિત છે.`
            );
            setSubmitting(false);
            return;
          }

          const healed = await checkExistingOrderPayment(activeOrderId);
          if (!healed) {
            setErrorMessage('Payment verification pending. Please check your Order Tracking page.');
          }
          setSubmitting(false);
        },
        modal: {
          ondismiss: async () => {
            setSubmitting(false);
            // Mobile UPI apps often complete payment just as modal closes; auto-check once
            await checkExistingOrderPayment(activeOrderId);
          }
        }
      };

      const rzp = new (window as any).Razorpay(options);
      rzp.on('payment.failed', async (failRes: any) => {
        setSubmitting(false);
        const healed = await checkExistingOrderPayment(activeOrderId);
        if (!healed) {
          setErrorMessage(failRes.error?.description || 'Payment was cancelled or failed. You can retry safely.');
        }
      });
      rzp.open();
    } catch (err: any) {
      setErrorMessage(err.message || 'Something went wrong. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex justify-end bg-black/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-200">
      {/* Backdrop overlay */}
      <div className="absolute inset-0" onClick={onClose} />

      {/* Drawer Container */}
      <div className="relative w-full max-w-lg bg-white h-full shadow-2xl flex flex-col z-10 overflow-hidden animate-in slide-in-from-right duration-300">
        {/* Drawer Header */}
        <div className="p-4 sm:p-5 border-b border-stone-200/90 flex items-center justify-between bg-stone-50/80">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-extrabold uppercase tracking-wider">
                ઓર્ડર ફોર્મ
              </span>
              <span className="text-xs text-stone-500 font-medium">સુરક્ષિત ડિલિવરી</span>
            </div>
            <h2 className="text-base sm:text-lg font-bold text-stone-900 mt-0.5">
              'એક દૂજે કે લિયે' પુસ્તક ઓર્ડર
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white border border-stone-200 text-stone-500 hover:text-stone-900 hover:bg-stone-100 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Close"
          >
            <XIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleProceedToPayment} className="flex-1 overflow-y-auto touch-scroll p-4 sm:p-6 pb-safe space-y-5">
          {errorMessage && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl space-y-2 text-xs text-rose-800 font-medium">
              <div className="flex items-start gap-2.5">
                <AlertTriangleIcon className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
              {draftOrder && (
                <div className="flex flex-wrap items-center gap-2 pt-1 pl-6">
                  <button
                    type="button"
                    disabled={checkingPayment}
                    onClick={() => checkExistingOrderPayment(draftOrder.orderId)}
                    className="px-3 py-1.5 bg-white border border-rose-300 text-rose-800 font-bold rounded-lg inline-flex items-center gap-1 cursor-pointer hover:bg-rose-100/60"
                  >
                    <RefreshCwIcon className={`w-3 h-3 ${checkingPayment ? 'animate-spin' : ''}`} />
                    <span>{checkingPayment ? 'Checking...' : 'પેમેન્ટ સ્ટેટસ ચકાસો'}</span>
                  </button>
                  <Link
                    href={`/book/track/${draftOrder.orderId}`}
                    onClick={onClose}
                    className="px-3 py-1.5 bg-rose-700 text-white font-bold rounded-lg"
                  >
                    Order #{draftOrder.orderId} ખોલો &rarr;
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* Book Summary & Quantity Selector */}
          <div className="p-3.5 bg-stone-50 border border-stone-200/90 rounded-2xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-16 rounded-md bg-stone-200 overflow-hidden shrink-0 shadow-xs border border-stone-300">
                <img
                  src="/images/book/front-cover.jpg"
                  alt="Book Cover"
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <h4 className="text-sm font-bold text-stone-900">એક દૂજે કે લિયે</h4>
                <p className="text-xs text-stone-500 font-medium">લેખક: મનીષ વઘાસિયા (માનસ)</p>
                <p className="text-xs font-bold text-rose-700 mt-0.5">₹199 / પ્રતિ પુસ્તક</p>
              </div>
            </div>

            {/* Quantity stepper */}
            <div className="flex items-center border border-stone-300 rounded-lg bg-white overflow-hidden shrink-0">
              <button
                type="button"
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                className="w-8 h-8 text-stone-600 hover:bg-stone-100 flex items-center justify-center font-bold text-sm cursor-pointer disabled:opacity-40"
                disabled={quantity <= 1}
              >
                &minus;
              </button>
              <span className="w-8 text-center text-xs font-bold text-stone-900">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity(Math.min(10, quantity + 1))}
                className="w-8 h-8 text-stone-600 hover:bg-stone-100 flex items-center justify-center font-bold text-sm cursor-pointer"
              >
                &#43;
              </button>
            </div>
          </div>

          {/* Contact Details */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-stone-700 uppercase tracking-wider">
              ૧. તમારો સંપર્ક (Contact Details)
            </h3>

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                પૂરું નામ (Full Name) <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="દા.ત. રાહુલ અને પ્રિયા પટેલ"
                className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-sm focus:outline-none focus:border-rose-600 focus:ring-1 focus:ring-rose-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  WhatsApp મોબાઈલ નંબર <span className="text-rose-600">*</span>
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-3.5 flex items-center text-xs text-stone-400 font-semibold pointer-events-none">+91</span>
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                    placeholder="9876543210"
                    className="w-full pl-12 pr-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-sm focus:outline-none focus:border-rose-600 focus:ring-1 focus:ring-rose-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  વૈકલ્પિક નંબર (Alternate Phone)
                </label>
                <input
                  type="tel"
                  maxLength={10}
                  value={alternatePhone}
                  onChange={(e) => setAlternatePhone(e.target.value.replace(/\D/g, ''))}
                  placeholder="કુરિયર કોલ માટે"
                  className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-sm focus:outline-none focus:border-rose-600 focus:ring-1 focus:ring-rose-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                ઈમેઇલ એડ્રેસ (Email - Optional)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e-receipt મેળવવા માટે"
                className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-sm focus:outline-none focus:border-rose-600 focus:ring-1 focus:ring-rose-600"
              />
            </div>
          </div>

          {/* Delivery Address */}
          <div className="space-y-3 pt-2">
            <h3 className="text-xs font-bold text-stone-700 uppercase tracking-wider">
              ૨. પુસ્તક ડિલિવરીનું સરનામું (Shipping Address)
            </h3>

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                ફ્લેટ / મકાન નં. / સોસાયટીનું નામ <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={addressLine1}
                onChange={(e) => setAddressLine1(e.target.value)}
                placeholder="દા.ત. B-402, રત્નદીપ એપાર્ટમેન્ટ, યોગીચોક"
                className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-sm focus:outline-none focus:border-rose-600 focus:ring-1 focus:ring-rose-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  વિસ્તાર / શેરી (Street / Area)
                </label>
                <input
                  type="text"
                  value={addressLine2}
                  onChange={(e) => setAddressLine2(e.target.value)}
                  placeholder="દા.ત. વરાછા મેઈન રોડ"
                  className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-sm focus:outline-none focus:border-rose-600 focus:ring-1 focus:ring-rose-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  લેન્ડમાર્ક (Landmark)
                </label>
                <input
                  type="text"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder="દા.ત. પટેલ સમાજની સામે"
                  className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-sm focus:outline-none focus:border-rose-600 focus:ring-1 focus:ring-rose-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  શહેર (City) <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="સુરત / અમદાવાદ"
                  className="w-full px-3 py-2.5 bg-white border border-stone-300 rounded-xl text-sm focus:outline-none focus:border-rose-600 focus:ring-1 focus:ring-rose-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  રાજ્ય (State) <span className="text-rose-600">*</span>
                </label>
                <select
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="w-full px-2 py-2.5 bg-white border border-stone-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-rose-600 focus:ring-1 focus:ring-rose-600"
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  PIN કોડ <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                  placeholder="395006"
                  className="w-full px-3 py-2.5 bg-white border border-stone-300 rounded-xl text-sm focus:outline-none focus:border-rose-600 focus:ring-1 focus:ring-rose-600 font-mono"
                />
              </div>
            </div>
          </div>

          {/* Transparent Price Breakdown */}
          <div className="p-4 bg-stone-50 border border-stone-200/90 rounded-2xl space-y-2 text-xs">
            <div className="flex justify-between text-stone-600 font-medium">
              <span>પુસ્તક કિંમત ({quantity} x ₹{unitPrice})</span>
              <span>₹{bookSubtotal}.00</span>
            </div>
            <div className="flex justify-between text-stone-600 font-medium">
              <span className="flex items-center gap-1.5">
                <TruckIcon className="w-3.5 h-3.5 text-stone-500" />
                <span>કુરિયર & સુરક્ષિત પેકિંગ ચાર્જ (Flat)</span>
              </span>
              <span>₹{shippingFee}.00</span>
            </div>
            <div className="pt-2 border-t border-stone-200 flex justify-between items-center text-sm font-extrabold text-stone-900">
              <span>કુલ ચૂકવવાપાત્ર રકમ:</span>
              <span className="text-base text-rose-700">₹{totalAmount}.00</span>
            </div>
          </div>

          {/* Trust Guarantees */}
          <div className="grid grid-cols-2 gap-2 text-[11px] text-stone-500">
            <div className="flex items-center gap-1.5 p-2 bg-stone-50 rounded-lg border border-stone-200/60">
              <ShieldCheckIcon className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Razorpay સુરક્ષિત પેમેન્ટ</span>
            </div>
            <div className="flex items-center gap-1.5 p-2 bg-stone-50 rounded-lg border border-stone-200/60">
              <TruckIcon className="w-4 h-4 text-rose-600 shrink-0" />
              <span>લાઈવ કુરિયર ટ્રેકિંગ</span>
            </div>
          </div>

          {/* Submit CTA Button */}
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 bg-gradient-to-r from-[#BE123C] to-[#E11D48] hover:from-[#E11D48] hover:to-[#F43F5E] text-white font-extrabold text-sm sm:text-base rounded-xl shadow-md hover:shadow-lg transition-all transform active:scale-98 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>પેમેન્ટ તૈયાર થઈ રહ્યું છે...</span>
              </>
            ) : (
              <>
                <span>ચૂકવણી કરો (Pay ₹{totalAmount}) &bull; UPI / Cards</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

