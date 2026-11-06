'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { bookApi } from '../../services/bookApi';
import { BookOrderTrackingView } from '../../types/book';
import {
  CheckCircleIcon,
  TruckIcon,
  ShieldCheckIcon,
  PackageCheckIcon,
  ExternalLinkIcon,
  PhoneIcon,
  WhatsappIcon,
  ClockIcon,
  AlertTriangleIcon
} from '../../components/Icons';

export const BookOrderTrackingPage: React.FC = () => {
  const params = useParams();
  const rawOrderId = params?.orderId as string;
  const orderId = rawOrderId ? decodeURIComponent(rawOrderId).trim().toUpperCase() : '';

  const [loading, setLoading] = useState(true);
  const [order, setOrder] = useState<BookOrderTrackingView | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orderId) {
      setError('ઓર્ડર નંબર ઉપલબ્ધ નથી');
      setLoading(false);
      return;
    }

    let isMounted = true;
    setLoading(true);

    bookApi
      .getOrderTracking(orderId)
      .then((res) => {
        if (!isMounted) return;
        if (res.success && res.order) {
          setOrder(res.order);
          setError(null);
        } else {
          setError('આ ઓર્ડર નંબર પ્રાપ્ત થયો નથી. કૃપા કરીને ઓર્ડર નંબર ચકાસો.');
        }
      })
      .catch((err) => {
        if (!isMounted) return;
        setError(err.message || 'ઓર્ડર શોધવામાં સમસ્યા આવી છે.');
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [orderId]);

  const getStepStatus = (step: 'payment' | 'packing' | 'shipped' | 'delivered') => {
    if (!order) return 'upcoming';
    const status = order.fulfillment.status;

    if (step === 'payment') {
      return order.paymentStatus === 'captured' ? 'completed' : 'current';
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
            {/* Top Success Badge & Order Header */}
            <div className="p-6 bg-white border border-stone-200/90 rounded-3xl shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-100 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-extrabold uppercase tracking-wider">
                      ઓર્ડર કન્ફર્મ
                    </span>
                    <span className="text-xs text-stone-400 font-mono">
                      {order.paidAt
                        ? new Date(order.paidAt).toLocaleDateString('en-IN', {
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
                  <p className="text-xs sm:text-sm text-stone-500 font-medium">
                    તમારા 'એક દૂજે કે લિયે' પુસ્તકનો ઓર્ડર સફળતાપૂર્વક સ્વીકારાયો છે.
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
                <div className="text-rose-700 font-bold">
                  કુલ રકમ: ₹{order.totalAmount} ({order.quantity} નકલ)
                </div>
              </div>
            </div>

            {/* Live Progress Stepper */}
            <div className="p-6 bg-white border border-stone-200/90 rounded-3xl shadow-xs space-y-6">
              <h2 className="text-sm font-bold text-stone-900 uppercase tracking-wider">
                લાઈવ ઓર્ડર પ્રગતિ (Tracking Timeline)
              </h2>

              <div className="space-y-6 relative before:absolute before:left-[19px] before:top-3 before:bottom-3 before:w-0.5 before:bg-stone-200">
                {/* Step 1: Payment Captured */}
                <div className="flex items-start gap-4 relative">
                  <div className="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0 z-10 shadow-xs">
                    <CheckCircleIcon className="w-5 h-5" />
                  </div>
                  <div className="pt-1">
                    <h3 className="text-sm font-bold text-stone-900">ઓર્ડર સ્વીકૃત અને પેમેન્ટ સફળ</h3>
                    <p className="text-xs text-stone-500 mt-0.5">
                      Razorpay દ્વારા સુરક્ષિત વ્યવહાર પૂર્ણ થયો છે. ઓર્ડર પેકિંગ લાઇન માટે તૈયાર છે.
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
                      પુસ્તકને બબલ રેપ અને વોટરપ્રૂફ કવરમાં સુરક્ષિત રીતે પેક કરવામાં આવી રહ્યું છે.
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
                  <div className="pt-1 flex-1">
                    <h3 className="text-sm font-bold text-stone-900">કુરિયર રવાના (In Transit)</h3>
                    {order.fulfillment.courierName ? (
                      <div className="mt-2 p-3 bg-stone-50 border border-stone-200 rounded-xl space-y-1.5 text-xs text-stone-700">
                        <div className="flex justify-between">
                          <span className="text-stone-500">કુરિયર પાર્ટનર:</span>
                          <span className="font-bold">{order.fulfillment.courierName}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-stone-500">ટ્રેકિંગ / AWB નંબર:</span>
                          <span className="font-mono font-bold text-stone-900">
                            {order.fulfillment.trackingNumber || 'જનરેટ થઈ રહ્યો છે'}
                          </span>
                        </div>
                        {order.fulfillment.trackingUrl && (
                          <div className="pt-1.5">
                            <a
                              href={order.fulfillment.trackingUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-700 text-white font-bold rounded-lg text-xs hover:bg-rose-800 transition-colors"
                            >
                              <span>કુરિયર પોર્ટલ પર ટ્રેક કરો</span>
                              <ExternalLinkIcon className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-stone-500 mt-0.5">
                        આગામી 24 કલાકમાં કુરિયર રવાના થશે અને તમને WhatsApp પર ટ્રેકિંગ નંબર મળશે.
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
                  href="tel:+918866632835"
                  className="px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <PhoneIcon className="w-3.5 h-3.5 text-stone-600" />
                  <span>88666 32835</span>
                </a>
                <a
                  href={`https://wa.me/919213532835?text=${encodeURIComponent(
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

