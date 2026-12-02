'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { bookApi } from '../../services/bookApi';
import { BookOrderTrackingView } from '../../types/book';
import { loadRazorpayScript } from '../../components/RazorpayModal';
import {
  CheckCircleIcon,
  TruckIcon,
  ShieldCheckIcon,
  PackageCheckIcon,
  ExternalLinkIcon,
  PhoneIcon,
  WhatsappIcon,
  ClockIcon,
  AlertTriangleIcon,
  LockIcon,
  RefreshCwIcon,
  CopyIcon
} from '../../components/Icons';
import { OFFICIAL_HELPLINE } from '@/constants/helpline';

export const BookOrderTrackingPage: React.FC = () => {
  const params = useParams();
  const rawOrderId = params?.orderId as string;
  const orderId = rawOrderId ? decodeURIComponent(rawOrderId).trim().toUpperCase() : '';

  const [loading, setLoading] = useState(true);
  const [order, setOrder] = useState<BookOrderTrackingView | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Online Payment Retry States
  const [paying, setPaying] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [copiedAwb, setCopiedAwb] = useState(false);

  useEffect(() => {
    // Preload Razorpay Checkout SDK
    loadRazorpayScript().catch(() => {});
  }, []);

  const fetchOrderStatus = useCallback(async ({ silent = false }: { silent?: boolean } = {}) => {
    if (!orderId) {
      setError('ઓર્ડર નંબર ઉપલબ્ધ નથી');
      setLoading(false);
      return null;
    }

    if (!silent) {
      setLoading(true);
    }

    try {
      const res = await bookApi.getOrderTracking(orderId);
      if (res.success && res.order) {
        setOrder(res.order);
        setError(null);
        return res.order;
      } else if (!silent) {
        setError('આ ઓર્ડર નંબર પ્રાપ્ત થયો નથી. કૃપા કરીને ઓર્ડર નંબર ચકાસો.');
      }
    } catch (err: any) {
      if (!silent) {
        setError(err.message || 'ઓર્ડર શોધવામાં સમસ્યા આવી છે.');
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }

    return null;
  }, [orderId]);

  useEffect(() => {
    fetchOrderStatus();
  }, [fetchOrderStatus]);

  const isPaid = order?.paymentStatus === 'captured';
  const isRefunded = order?.paymentStatus === 'refunded';
  const isPendingPayment = Boolean(order && !isPaid && !isRefunded);

  const handleRefreshPaymentStatus = async () => {
    setCheckingStatus(true);
    setPaymentError(null);
    const updated = await fetchOrderStatus({ silent: true });
    setCheckingStatus(false);
    if (updated && updated.paymentStatus !== 'captured') {
      setPaymentError('પેમેન્ટ હજી Razorpay તરફથી કન્ફર્મ થયું નથી. જો રકમ કપાઈ ગઈ હોય તો થોડી ક્ષણોમાં ફરી ચકાસો અથવા સપોર્ટનો સંપર્ક કરો.');
    }
  };

  const handlePayNow = async () => {
    if (!order) return;
    setPaying(true);
    setPaymentError(null);

    try {
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        throw new Error('Payment gateway failed to load. Check your internet connection.');
      }

      const res = await bookApi.retryPayment(order.orderId);
      if (!res.success) {
        throw new Error(res.error || 'Failed to initialize payment.');
      }

      if (res.alreadyPaid) {
        const synced = await fetchOrderStatus({ silent: true });
        if (!synced) {
          setOrder((prev) => (prev ? { ...prev, paymentStatus: 'captured', paidAt: new Date().toISOString() } : null));
        }
        setPaying(false);
        return;
      }

      if (!res.keyId || !res.razorpayOrderId) {
        throw new Error('Incomplete payment details from gateway.');
      }

      const options = {
        key: res.keyId,
        amount: (res.amount || order.totalAmount) * 100, // paise
        currency: res.currency || 'INR',
        name: 'Ek Duje Ke Liye',
        description: `પુસ્તક ઓર્ડર (#${order.orderId}) - ${order.quantity} નકલ`,
        image: '/images/book/front-cover.jpg',
        order_id: res.razorpayOrderId,
        prefill: {
          name: res.customer?.name || order.customerName || order.firstName,
          contact: res.customer?.phone || order.phone || '',
          email: res.customer?.email || ''
        },
        theme: {
          color: '#BE123C'
        },
        handler: async (response: any) => {
          try {
            setPaying(true);
            const verifyRes = await bookApi.verifyPayment({
              orderId: order.orderId,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature
            });

            if (verifyRes.success) {
              const synced = await fetchOrderStatus({ silent: true });
              if (!synced) {
                setOrder((prev) => (prev ? { ...prev, paymentStatus: 'captured', paidAt: new Date().toISOString() } : null));
              }
            } else {
              const synced = await fetchOrderStatus({ silent: true });
              if (synced?.paymentStatus !== 'captured') {
                setPaymentError('Payment verification pending. Please check WhatsApp or tap Refresh Status.');
              }
            }
          } catch (verErr: any) {
            const synced = await fetchOrderStatus({ silent: true });
            if (synced?.paymentStatus !== 'captured') {
              setPaymentError(verErr.message || 'Payment confirmation failed. If debited, your order is safe.');
            }
          } finally {
            setPaying(false);
          }
        },
        modal: {
          ondismiss: () => {
            // UPI app switches can close checkout slightly before confirmation arrives; self-heal via backend
            fetchOrderStatus({ silent: true }).finally(() => setPaying(false));
          }
        }
      };

      const rzp = new (window as any).Razorpay(options);
      rzp.on('payment.failed', (failRes: any) => {
        fetchOrderStatus({ silent: true })
          .then((synced) => {
            if (synced?.paymentStatus !== 'captured') {
              setPaymentError(failRes.error?.description || 'Payment was cancelled or failed.');
            }
          })
          .finally(() => setPaying(false));
      });
      rzp.open();
    } catch (err: any) {
      setPaymentError(err.message || 'Something went wrong. Please try again.');
      setPaying(false);
    }
  };

  const getStepStatus = (step: 'payment' | 'packing' | 'shipped' | 'delivered') => {
    if (!order) return 'upcoming';
    const status = order.fulfillment.status;

    if (step === 'payment') {
      return isPaid ? 'completed' : 'current';
    }
    if (!isPaid) {
      return 'upcoming';
    }
    if (step === 'packing') {
      if (['packed', 'shipped', 'delivered'].includes(status)) return 'completed';
      if (status === 'pending_packing') return 'current';
      return 'upcoming';
    }
    if (step === 'shipped') {
      if (status === 'delivered') return 'completed';
      if (status === 'shipped') return 'current';
      return 'upcoming';
    }
    if (step === 'delivered') {
      if (status === 'delivered') return 'completed';
      return 'upcoming';
    }
    return 'upcoming';
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-stone-900 font-sans selection:bg-rose-500/20 selection:text-rose-900 pb-16">
      {/* Header */}
      <header className="bg-white border-b border-stone-200/90 px-4 sm:px-6 py-3.5 shadow-2xs">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 group">
            <img src="/logo.png" alt="Ek Duje Ke Liye" className="h-8 w-auto object-contain" />
            <span className="text-sm font-black tracking-tight text-stone-900 uppercase">
              Ek Duje Ke Liye
            </span>
          </Link>
          <Link
            href="/book"
            className="text-xs font-bold text-rose-700 hover:text-rose-800 transition-colors"
          >
            &larr; પુસ્તક પેજ પર પાછા જાઓ
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
        {loading ? (
          <div className="p-12 bg-white rounded-3xl border border-stone-200 text-center space-y-3">
            <div className="w-8 h-8 border-3 border-rose-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm font-semibold text-stone-600">ઓર્ડર માહિતી લોડ થઈ રહી છે...</p>
          </div>
        ) : error || !order ? (
          <div className="p-8 bg-white rounded-3xl border border-rose-200 text-center space-y-4 shadow-xs">
            <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <AlertTriangleIcon className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-stone-900">ઓર્ડર મળ્યો નથી</h2>
              <p className="text-xs sm:text-sm text-stone-500 font-medium">{error}</p>
            </div>
            <div className="pt-2">
              <Link
                href="/book"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-stone-900 text-white text-xs font-bold rounded-xl hover:bg-stone-800 transition-colors"
              >
                <span>નવો ઓર્ડર કરો</span>
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* Top Badge & Order Header */}
            <div className="p-6 bg-white border border-stone-200/90 rounded-3xl shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-100 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    {isPendingPayment ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-extrabold uppercase tracking-wider inline-flex items-center gap-1.5">
                        <ClockIcon className="w-3.5 h-3.5 text-amber-700" />
                        <span>પેમેન્ટ બાકી (Checkout Draft)</span>
                      </span>
                    ) : isRefunded ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-stone-200 text-stone-800 text-[11px] font-extrabold uppercase tracking-wider inline-flex items-center gap-1">
                        <AlertTriangleIcon className="w-3.5 h-3.5 text-stone-600" />
                        <span>રિફંડ / રદ (Refunded)</span>
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-extrabold uppercase tracking-wider inline-flex items-center gap-1">
                        <CheckCircleIcon className="w-3.5 h-3.5 text-emerald-700" />
                        <span>ઓર્ડર કન્ફર્મ</span>
                      </span>
                    )}
                    <span className="text-xs text-stone-400 font-mono">
                      {order.paidAt
                        ? new Date(order.paidAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric'
                          })
                        : order.createdAt
                        ? new Date(order.createdAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric'
                          })
                        : ''}
                    </span>
                  </div>
                  <h1 className="text-xl sm:text-2xl font-black text-stone-900 mt-1">
                    નમસ્તે, {order.firstName}!
                  </h1>
                  <p className="text-xs sm:text-sm text-stone-600 font-medium">
                    {isPendingPayment
                      ? "તમારા 'એક દૂજે કે લિયે' પુસ્તકનો ઓર્ડર કન્ફર્મ કરવા અને સુરક્ષિત હોમ ડિલિવરી મેળવવા નીચે ચૂકવણી પૂર્ણ કરો."
                      : isRefunded
                      ? 'આ ઓર્ડર માટે ચૂકવણી રિફંડ / રદ કરવામાં આવી છે.'
                      : "તમારા 'એક દૂજે કે લિયે' પુસ્તકનો ઓર્ડર સફળતાપૂર્વક સ્વીકારાયો છે."}
                  </p>
                </div>

                <div className="text-left sm:text-right">
                  <span className="text-xs text-stone-400 block font-medium">Order ID</span>
                  <span className="text-base sm:text-lg font-extrabold text-stone-900 font-mono tracking-wide">
                    {order.orderId}
                  </span>
                </div>
              </div>

              {/* Delivery Destination Pill */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-stone-50 p-3 rounded-xl border border-stone-200/60 font-medium text-stone-700">
                <div className="flex items-center gap-1.5">
                  <TruckIcon className="w-4 h-4 text-stone-500 shrink-0" />
                  <span>
                    ડિલિવરી સ્થળ: <strong>{order.destinationCity}</strong>, {order.destinationState} ({order.pincode})
                  </span>
                </div>
                <div className={isPendingPayment ? 'text-amber-800 font-extrabold' : 'text-rose-700 font-bold'}>
                  {isPendingPayment
                    ? `કુલ ચૂકવવાપાત્ર રકમ: ₹${order.totalAmount} (બાકી)`
                    : isRefunded
                    ? `કુલ રકમ: ₹${order.totalAmount} (Refunded)`
                    : `કુલ ચૂકવેલ રકમ: ₹${order.totalAmount}`}
                </div>
              </div>
            </div>

            {/* Pending Payment Action Card (Prominent Call to Action) */}
            {isPendingPayment && (
              <div className="p-4 sm:p-6 bg-gradient-to-br from-amber-50/90 via-rose-50/30 to-white border-2 border-amber-300 rounded-3xl shadow-sm space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs font-bold text-lg">
                    ₹
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-base sm:text-lg font-black text-stone-900">
                      ઓર્ડર કન્ફર્મ કરવા માટે ₹{order.totalAmount} ની ચૂકવણી પૂર્ણ કરો
                    </h2>
                    <p className="text-xs text-stone-600 leading-relaxed font-gujarati">
                      તમારું ડિલિવરી સરનામું સફળતાપૂર્વક નોંધાઈ ચૂક્યું છે. પુસ્તકની હોમ ડિલિવરી મેળવવા માટે નીચે આપેલા બટન પર ક્લિક કરીને Razorpay (UPI, GPay, PhonePe, Paytm કે કાર્ડ) દ્વારા ₹{order.totalAmount} ની ચૂકવણી પૂર્ણ કરો.
                    </p>
                  </div>
                </div>

                {paymentError && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-semibold flex items-center gap-2">
                    <AlertTriangleIcon className="w-4 h-4 shrink-0" />
                    <span>{paymentError}</span>
                  </div>
                )}

                {/* Price breakdown pill */}
                <div className="p-3.5 bg-white/95 rounded-2xl border border-stone-200/80 space-y-2 text-xs">
                  <div className="flex justify-between items-center text-stone-600">
                    <span>પુસ્તક ('એક દૂજે કે લિયે' x {order.quantity} નકલ):</span>
                    <span className="font-bold text-stone-900">₹{order.quantity * 199}</span>
                  </div>
                  <div className="flex justify-between items-center text-stone-600">
                    <span>કુરિયર અને વોટરપ્રૂફ પેકિંગ:</span>
                    <span className="font-bold text-stone-900">₹50</span>
                  </div>
                  <div className="border-t border-dashed border-stone-200 pt-2 flex justify-between items-center text-sm font-extrabold text-stone-900">
                    <span>કુલ ચૂકવવાપાત્ર રકમ (Total):</span>
                    <span className="text-base text-rose-700 font-black">₹{order.totalAmount}</span>
                  </div>
                </div>

                {/* Pay Now Button */}
                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    disabled={paying || checkingStatus}
                    onClick={handlePayNow}
                    className="w-full min-h-[48px] py-3.5 px-6 bg-gradient-to-r from-rose-700 via-rose-600 to-amber-600 hover:from-rose-800 hover:to-amber-700 text-white font-extrabold text-sm sm:text-base rounded-2xl shadow-md transition-all hover:scale-[1.01] active:scale-98 cursor-pointer flex items-center justify-center gap-2.5 disabled:opacity-60"
                  >
                    {paying ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>પેમેન્ટ ગેટવે ખુલી રહ્યો છે...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheckIcon className="w-5 h-5" />
                        <span>હમણાં ચૂકવણી કરો &bull; ₹{order.totalAmount} (Pay Now)</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={paying || checkingStatus}
                    onClick={handleRefreshPaymentStatus}
                    className="w-full min-h-[44px] py-2.5 px-4 bg-white hover:bg-stone-50 text-stone-700 border border-stone-300 font-bold text-xs sm:text-sm rounded-2xl transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                  >
                    <RefreshCwIcon className={`w-4 h-4 ${checkingStatus ? 'animate-spin text-rose-600' : 'text-stone-500'}`} />
                    <span>
                      {checkingStatus
                        ? 'Razorpay સ્ટેટસ ચકાસાઈ રહ્યું છે...'
                        : 'ચૂકવણી થઈ ગઈ છે? સ્ટેટસ ચકાસો (Refresh Status)'}
                    </span>
                  </button>
                  <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-stone-500 font-medium">
                    <span className="inline-flex items-center gap-1">
                      <LockIcon className="w-3.5 h-3.5 text-emerald-600" />
                      <span>100% સુરક્ષિત Razorpay Checkout</span>
                    </span>
                    <span>&bull;</span>
                    <span>UPI, GPay, PhonePe, Paytm, Cards, NetBanking</span>
                  </div>
                </div>
              </div>
            )}

            {/* Live Progress Stepper */}
            <div className="p-6 bg-white border border-stone-200/90 rounded-3xl shadow-xs space-y-6">
              <h2 className="text-sm font-bold text-stone-900 uppercase tracking-wider">
                {isPendingPayment ? 'ઓર્ડર પ્રક્રિયા (Next Steps)' : 'લાઈવ ઓર્ડર પ્રગતિ (Tracking Timeline)'}
              </h2>

              <div className="space-y-6 relative before:absolute before:left-[19px] before:top-3 before:bottom-3 before:w-0.5 before:bg-stone-200">
                {/* Step 1: Payment Captured or Pending */}
                <div className="flex items-start gap-4 relative">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 z-10 shadow-xs ${
                      isPaid
                        ? 'bg-emerald-600 text-white'
                        : 'bg-amber-500 text-white ring-4 ring-amber-100'
                    }`}
                  >
                    {isPaid ? (
                      <CheckCircleIcon className="w-5 h-5" />
                    ) : (
                      <ClockIcon className="w-5 h-5" />
                    )}
                  </div>
                  <div className="pt-1">
                    <h3 className="text-sm font-bold text-stone-900">
                      {isPaid ? 'ઓર્ડર સ્વીકૃત અને પેમેન્ટ સફળ' : isRefunded ? 'ઓર્ડર રદ / રિફંડ' : 'ઓર્ડર વિગતો નોંધાઈ (પેમેન્ટ બાકી)'}
                    </h3>
                    <p className="text-xs text-stone-500 mt-0.5">
                      {isPaid
                        ? 'Razorpay દ્વારા સુરક્ષિત વ્યવહાર પૂર્ણ થયો છે. ઓર્ડર પેકિંગ લાઇન માટે તૈયાર છે.'
                        : isRefunded
                        ? 'આ ઓર્ડર માટે ચૂકવેલ રકમ રિફંડ / રદ કરવામાં આવી છે.'
                        : "તમારો ઓર્ડર ડ્રાફ્ટ તરીકે સચવાયેલ છે. ઉપર આપેલા 'હમણાં ચૂકવણી કરો' બટન પરથી ચૂકવણી પૂર્ણ કરો."}
                    </p>
                  </div>
                </div>

                {/* Step 2: Packing in Progress */}
                <div className="flex items-start gap-4 relative">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 z-10 shadow-xs ${
                      getStepStatus('packing') === 'completed'
                        ? 'bg-emerald-600 text-white'
                        : getStepStatus('packing') === 'current'
                        ? 'bg-amber-500 text-white ring-4 ring-amber-100'
                        : 'bg-stone-200 text-stone-400'
                    }`}
                  >
                    <PackageCheckIcon className="w-5 h-5" />
                  </div>
                  <div className="pt-1">
                    <h3 className="text-sm font-bold text-stone-900">સુરક્ષિત પેકિંગ</h3>
                    <p className="text-xs text-stone-500 mt-0.5">
                      {isPaid
                        ? 'પુસ્તકને બબલ રેપ અને વોટરપ્રૂફ કવરમાં સુરક્ષિત રીતે પેક કરવામાં આવી રહ્યું છે.'
                        : 'પેમેન્ટ પૂર્ણ થયા પછી વોટરપ્રૂફ કવરમાં પુસ્તક પેક કરવામાં આવશે.'}
                    </p>
                  </div>
                </div>

                {/* Step 3: Dispatched & In Transit */}
                <div className="flex items-start gap-4 relative">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 z-10 shadow-xs ${
                      getStepStatus('shipped') === 'completed'
                        ? 'bg-emerald-600 text-white'
                        : getStepStatus('shipped') === 'current'
                        ? 'bg-rose-600 text-white ring-4 ring-rose-100'
                        : 'bg-stone-200 text-stone-400'
                    }`}
                  >
                    <TruckIcon className="w-5 h-5" />
                  </div>
                  <div className="pt-1 flex-1 min-w-0">
                    <h3 className="text-sm font-bold text-stone-900">કુરિયર રવાના (In Transit)</h3>
                    {(order.fulfillment.courierName || order.fulfillment.trackingNumber || order.fulfillment.status === 'shipped' || order.fulfillment.status === 'delivered') ? (
                      (() => {
                        const displayCourier = order.fulfillment.courierName || 'Nandan Courier Limited';
                        const awb = order.fulfillment.trackingNumber?.trim() || '';
                        const upperCourier = displayCourier.toUpperCase();
                        const trackPortalUrl =
                          order.fulfillment.trackingUrl?.trim() ||
                          (upperCourier.includes('NANDAN')
                            ? 'https://shreenandancourier.com/'
                            : upperCourier === 'DTDC'
                              ? 'https://www.dtdc.com/track-your-shipment/'
                              : '');
                        const handleCopyAwb = () => {
                          if (!awb || typeof navigator === 'undefined') return;
                          navigator.clipboard?.writeText(awb).catch(() => {});
                          setCopiedAwb(true);
                          setTimeout(() => setCopiedAwb(false), 2000);
                        };
                        return (
                          <div className="mt-2 p-3.5 bg-stone-50 border border-stone-200 rounded-2xl space-y-2.5 text-xs text-stone-700">
                            <div className="flex justify-between items-center gap-2">
                              <span className="text-stone-500">કુરિયર પાર્ટનર:</span>
                              <span className="font-extrabold text-stone-900">{displayCourier}</span>
                            </div>
                            <div className="flex flex-wrap justify-between items-center gap-2">
                              <span className="text-stone-500">ટ્રેકિંગ / AWB નંબર:</span>
                              {awb ? (
                                <button
                                  type="button"
                                  onClick={handleCopyAwb}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-stone-300 hover:border-rose-400 rounded-lg font-mono font-black text-stone-900 cursor-pointer"
                                  title="Tap to copy AWB number"
                                >
                                  <span>{awb}</span>
                                  <CopyIcon className="w-3.5 h-3.5 text-rose-700" />
                                  {copiedAwb && (
                                    <span className="text-[10px] font-sans font-bold text-emerald-700">કોપી થયું</span>
                                  )}
                                </button>
                              ) : (
                                <span className="font-mono font-bold text-stone-600">જનરેટ થઈ રહ્યો છે</span>
                              )}
                            </div>
                            {trackPortalUrl && (
                              <div className="pt-1 space-y-1.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  {awb && (
                                    <button
                                      type="button"
                                      onClick={handleCopyAwb}
                                      className="min-h-[38px] px-3 py-1.5 bg-white border border-stone-300 hover:bg-stone-100 text-stone-800 font-bold rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer"
                                    >
                                      <CopyIcon className="w-3.5 h-3.5 text-stone-600" />
                                      <span>{copiedAwb ? 'AWB નંબર કોપી થયો ✓' : 'AWB નંબર કોપી કરો'}</span>
                                    </button>
                                  )}
                                  <a
                                    href={trackPortalUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() => {
                                      if (awb) handleCopyAwb();
                                    }}
                                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-rose-700 text-white font-bold rounded-xl text-xs hover:bg-rose-800 transition-colors"
                                  >
                                    <span>{displayCourier} પર ટ્રેક કરો</span>
                                    <ExternalLinkIcon className="w-3.5 h-3.5" />
                                  </a>
                                </div>
                                {displayCourier.toUpperCase() === 'DTDC' && awb && (
                                  <p className="text-[11px] text-stone-500 font-medium">
                                    ટિપ: બટન દબાવતા જ AWB નંબર આપોઆપ કોપી થઈ જશે — DTDC પેજ પર પેસ્ટ કરીને લાઈવ લોકેશન જુઓ.
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })()
                    ) : (
                      <p className="text-xs text-stone-500 mt-0.5">
                        {!isPendingPayment
                          ? 'આગામી 24 કલાકમાં કુરિયર રવાના થશે અને તમને WhatsApp પર ટ્રેકિંગ નંબર મળશે.'
                          : 'પેકિંગ પૂર્ણ થયા પછી કુરિયર દ્વારા રવાના કરાશે.'}
                      </p>
                    )}
                  </div>
                </div>

                {/* Step 4: Delivered */}
                <div className="flex items-start gap-4 relative">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 z-10 shadow-xs ${
                      getStepStatus('delivered') === 'completed'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-stone-200 text-stone-400'
                    }`}
                  >
                    <ShieldCheckIcon className="w-5 h-5" />
                  </div>
                  <div className="pt-1 flex-1">
                    <h3 className="text-sm font-bold text-stone-900">ઘર સુધી ડિલિવરી (Delivered)</h3>
                    <p className="text-xs text-stone-500 mt-0.5">
                      {getStepStatus('delivered') === 'completed'
                        ? 'પુસ્તક તમારા સરનામે સફળતાપૂર્વક પહોંચી ગયું છે.'
                        : 'પુસ્તક તમારા સરનામે સફળતાપૂર્વક ડિલિવર થઈ જશે.'}
                    </p>

                    {getStepStatus('delivered') === 'completed' && (
                      <div className="mt-3 p-3.5 bg-gradient-to-r from-rose-50 to-amber-50 border border-rose-200 rounded-xl space-y-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-rose-900">
                          <CheckCircleIcon className="w-4 h-4 text-emerald-600" />
                          <span>પુસ્તક કેવું લાગ્યું? તમારો અનુભવ શેર કરો!</span>
                        </div>
                        <p className="text-[11px] text-stone-600 leading-relaxed font-gujarati">
                          "એક દૂજે કે લિયે" વાંચીને તમને કેવો અનુભવ થયો? માત્ર ૧ મિનિટમાં તમારો પ્રતિભાવ સબમિટ કરો.
                        </p>
                        <Link
                          href={`/book/feedback?orderId=${encodeURIComponent(order.orderId)}&name=${encodeURIComponent(
                            order.firstName || ''
                          )}`}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-rose-700 hover:bg-rose-800 text-white font-bold rounded-lg text-xs transition-colors shadow-2xs"
                        >
                          <span>પ્રતિભાવ આપો (Feedback Form)</span>
                          <ExternalLinkIcon className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Helpline Assistance */}
            <div className="p-4 sm:p-5 bg-white border border-stone-200/90 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div>
                <h4 className="font-bold text-stone-900">ડિલિવરી કે ઓર્ડર સહાય જોઈએ છે?</h4>
                <p className="text-stone-500 font-medium">અમારી હેલ્પલાઇન ટીમ તમારી સહાય માટે સવારે 10 થી સાંજે 8 હાજર છે.</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={OFFICIAL_HELPLINE.tel}
                  className="px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <PhoneIcon className="w-3.5 h-3.5 text-stone-600" />
                  <span>{OFFICIAL_HELPLINE.shortDisplay}</span>
                </a>
                <a
                  href={`${OFFICIAL_HELPLINE.waUrl}?text=${encodeURIComponent(
                    `નમસ્તે, મારો પુસ્તક Order ID: ${order.orderId} અંગે પૂછપરછ છે.`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <WhatsappIcon className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
};

