'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import QRCode from 'qrcode';
import toast from 'react-hot-toast';
import { API_BASE_URL } from '../../../config';
import {
  CheckCircleIcon,
  ShieldCheckIcon,
  ClockIcon
} from '../../../components/Icons';

interface PhonePeQrModalProps {
  isOpen: boolean;
  onClose: () => void;
  inquiryId: string;
  customerToken?: string | null;
  coupleName: string;
  phoneNumber?: string;
  eventName?: string;
  initialAmount: number;
  initialZoneName?: string;
  initialGate?: string;
  onPaymentSuccess: () => void;
  onFallbackRazorpay?: () => void;
}

export function PhonePeQrModal({
  isOpen,
  onClose,
  inquiryId,
  customerToken,
  coupleName,
  phoneNumber,
  eventName = 'Ek Duje Ke Liye - 25 Oct Mega Seminar 2026',
  initialAmount,
  initialZoneName,
  initialGate,
  onPaymentSuccess,
  onFallbackRazorpay
}: PhonePeQrModalProps) {
  const [loadingQr, setLoadingQr] = useState(true);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [upiUri, setUpiUri] = useState<string>('');
  const [amount, setAmount] = useState<number>(initialAmount);
  const [originalPrice, setOriginalPrice] = useState<number>(initialAmount);
  const [vpa, setVpa] = useState<string>('Q240427916@ybl');
  const [merchantName, setMerchantName] = useState<string>('SEVEN HEAVEN SUPER MART');
  const [zoneName, setZoneName] = useState<string>(initialZoneName || '');
  const [gate, setGate] = useState<string>(initialGate || '');

  // Promo Code State
  const [promoInput, setPromoInput] = useState<string>('');
  const [promoLoading, setPromoLoading] = useState<boolean>(false);
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    discountType: string;
    discountValue: number;
    discountAmount: number;
  } | null>(null);
  const [promoMessage, setPromoMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Verification & Polling State
  const [verifying, setVerifying] = useState<boolean>(false);
  const [isPaidSuccess, setIsPaidSuccess] = useState<boolean>(false);
  const [verifyNotice, setVerifyNotice] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(900); // 15 mins countdown

  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // 1. Fetch QR Details from Backend
  const loadQrData = useCallback(async () => {
    if (!inquiryId) return;
    try {
      setLoadingQr(true);
      const res = await fetch(`${API_BASE_URL}/api/payments/phonepe/create-qr`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inquiryId, customerToken })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to initialize PhonePe QR');
      }

      setUpiUri(data.upiUri);
      setAmount(data.amount);
      if (data.vpa) setVpa(data.vpa);
      if (data.merchantName) setMerchantName(data.merchantName);
      if (data.zoneName) setZoneName(data.zoneName);
      if (data.gate) setGate(data.gate);

      if (data.promoCode && data.promoCode.code) {
        setAppliedPromo(data.promoCode);
        setOriginalPrice(data.amount + (data.promoCode.discountAmount || 0));
      } else {
        setOriginalPrice(data.amount);
      }

      // Generate Crisp QR Data URL
      const dataUrl = await QRCode.toDataURL(data.upiUri, {
        width: 380,
        margin: 1,
        color: {
          dark: '#1c1917',
          light: '#ffffff'
        },
        errorCorrectionLevel: 'M'
      });
      setQrDataUrl(dataUrl);
    } catch (err: any) {
      console.error('[PhonePe Modal] Error creating QR:', err);
      toast.error(err.message || 'Error generating QR code.');
    } finally {
      setLoadingQr(false);
    }
  }, [inquiryId, customerToken]);

  // 2. Verification Function (Silent or Manual)
  const checkPaymentStatus = useCallback(async (isManual = false) => {
    if (!inquiryId || isPaidSuccess) return;
    try {
      if (isManual) setVerifying(true);
      const res = await fetch(`${API_BASE_URL}/api/payments/phonepe/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inquiryId })
      });

      const data = await res.json();
      if (data.isPaid || data.success) {
        setIsPaidSuccess(true);
        if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
        if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
        toast.success('🎉 પેમેન્ટ સફળતાપૂર્વક કન્ફર્મ થયું છે! (Payment confirmed!)');
        setTimeout(() => {
          onPaymentSuccess();
        }, 1200);
      } else if (isManual) {
        setVerifyNotice(
          data.message ||
            'પેમેન્ટ હજી મળ્યું નથી. જો તમારા બેંક ખાતામાંથી રકમ કપાઈ ગઈ હોય, તો કૃપા કરીને 15-30 સેકન્ડ રાહ જુઓ. સિસ્ટમ આપોઆપ ચકાસશે.'
        );
      }
    } catch (err) {
      if (isManual) {
        setVerifyNotice('ચકાસણી કરવામાં ક્ષતિ આવી છે. થોડી વાર પછી ફરી પ્રયાસ કરો.');
      }
    } finally {
      if (isManual) setVerifying(false);
    }
  }, [inquiryId, isPaidSuccess, onPaymentSuccess]);

  // 3. Mount / Unmount lifecycle
  useEffect(() => {
    if (isOpen && inquiryId) {
      setIsPaidSuccess(false);
      setVerifyNotice(null);
      setSecondsLeft(900);
      loadQrData();

      // Start 4-second auto-polling for payment arrival (friendly to rate limits)
      pollIntervalRef.current = setInterval(() => {
        checkPaymentStatus(false);
      }, 4000);

      // Start 15-minute countdown
      timerIntervalRef.current = setInterval(() => {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    };
  }, [isOpen, inquiryId, loadQrData, checkPaymentStatus]);

  // Format MM:SS
  const formatTimer = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  // 4. Apply Promo Code
  const handleApplyPromo = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanCode = promoInput.trim().toUpperCase();
    if (!cleanCode) {
      setPromoMessage({ type: 'error', text: 'કૃપા કરીને પ્રોમો કોડ દાખલ કરો.' });
      return;
    }

    setPromoLoading(true);
    setPromoMessage(null);
    try {
      const res = await fetch(`${API_BASE_URL}/api/payments/promo/apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inquiryId, code: cleanCode })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'પ્રોમો કોડ અમાન્ય છે.');
      }

      setAppliedPromo(data.promo);
      setAmount(data.newAmount);
      setOriginalPrice(data.originalPrice);
      setPromoInput('');
      setPromoMessage({
        type: 'success',
        text: `✓ ${data.promo.code} લાગુ થયો! બચત: ₹${data.discountAmount}`
      });
      toast.success(`પ્રોમો કોડ સફળતાપૂર્વક લાગુ થયો! બચત: ₹${data.discountAmount}`);

      // Refresh QR for updated amount
      await loadQrData();
    } catch (err: any) {
      setPromoMessage({ type: 'error', text: err.message || 'Invalid promo code.' });
    } finally {
      setPromoLoading(false);
    }
  };

  // 5. Remove Promo Code
  const handleRemovePromo = async () => {
    setPromoLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/payments/promo/remove`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inquiryId })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to remove promo code');
      }

      setAppliedPromo(null);
      setAmount(data.newAmount);
      setPromoMessage(null);
      toast.success('પ્રોમો કોડ હટાવવામાં આવ્યો.');

      // Refresh QR
      await loadQrData();
    } catch (err: any) {
      toast.error(err.message || 'Error removing promo code');
    } finally {
      setPromoLoading(false);
    }
  };

  // Copy to Clipboard with Feedback
  const copyToClipboard = (text: string, fieldName: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedField(fieldName);
      toast.success(`Copied: ${text}`);
      setTimeout(() => setCopiedField(null), 2000);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden border border-stone-200 my-auto animate-in fade-in zoom-in-95 duration-200">
        {/* TOP BRAND HEADER */}
        <div className="bg-gradient-to-r from-purple-900 via-indigo-900 to-purple-800 text-white p-5 relative overflow-hidden">
          {/* Subtle Background Glow */}
          <div className="absolute -top-10 -right-10 w-40 h-40 bg-purple-500/20 rounded-full blur-2xl pointer-events-none" />

          <div className="flex items-center justify-between gap-3 relative z-10">
            <div className="flex items-center gap-3">
              {/* PhonePe Inspired Icon */}
              <div className="w-10 h-10 rounded-2xl bg-white flex items-center justify-center text-purple-700 font-black shadow-md flex-shrink-0 text-xl tracking-tighter">
                Pe
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-purple-200">
                  <ShieldCheckIcon className="w-3.5 h-3.5 text-amber-300" />
                  <span>PhonePe Business QR Gateway</span>
                </div>
                <h3 className="text-base sm:text-lg font-black tracking-tight text-white leading-tight">
                  UPI Instant Payment
                </h3>
              </div>
            </div>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-lg font-bold transition-all"
              title="Close payment window"
            >
              &times;
            </button>
          </div>

          {/* Attendee Strip */}
          <div className="mt-3 pt-3 border-t border-purple-700/50 flex items-center justify-between text-xs text-purple-100 flex-wrap gap-2">
            <span className="font-medium truncate max-w-[240px]">
              {coupleName}
            </span>
            <span className="font-mono bg-purple-950/60 px-2 py-0.5 rounded text-[11px] font-bold text-amber-300 border border-purple-700/60">
              {inquiryId}
            </span>
          </div>
        </div>

        {/* MODAL BODY */}
        <div className="p-4 sm:p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {isPaidSuccess ? (
            /* SUCCESS CELEBRATION VIEW */
            <div className="text-center py-8 space-y-4">
              <div className="w-20 h-20 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto text-4xl shadow-inner animate-bounce">
                ✓
              </div>
              <h3 className="text-2xl font-black text-stone-900">પેમેન્ટ સફળતાપૂર્વક પૂર્ણ થયું!</h3>
              <p className="text-sm text-stone-600 max-w-sm mx-auto font-medium">
                તમારું રજિસ્ટ્રેશન કન્ફર્મ થઈ ગયું છે અને VIP ડિજિટલ પાસ જનરેટ થઈ ગયો છે.
              </p>
              <div className="inline-block bg-emerald-50 text-emerald-800 border border-emerald-300 px-4 py-2 rounded-xl text-xs font-bold">
                Redirecting to Digital Pass...
              </div>
            </div>
          ) : (
            <>
              {/* 15-MINUTE EXPIRY TIMER & AUTO DETECTION BANNER */}
              <div className="bg-amber-50/90 border border-amber-200/90 rounded-2xl p-3 flex items-center justify-between gap-3 text-xs shadow-xs">
                <div className="flex items-center gap-2">
                  <ClockIcon className="w-4 h-4 text-amber-700 flex-shrink-0 animate-pulse" />
                  <div>
                    <span className="font-bold text-amber-900 block leading-tight">
                      સ્વચાલિત પેમેન્ટ ચકાસણી (Auto-Check Active)
                    </span>
                    <span className="text-[11px] text-amber-700">
                      કોઈપણ UPI એપથી સ્કેન કરો, સિસ્ટમ જાતે જ પકડી લેશે.
                    </span>
                  </div>
                </div>
                <div className="font-mono font-black text-sm bg-white px-2.5 py-1 rounded-lg border border-amber-200 text-amber-900 shadow-2xs">
                  {formatTimer(secondsLeft)}
                </div>
              </div>

              {/* DYNAMIC QR CODE CARD */}
              <div className="bg-gradient-to-b from-stone-50 to-stone-100/80 border border-stone-200/90 rounded-3xl p-4 sm:p-5 text-center shadow-inner relative">
                {/* Amount Display */}
                <div className="mb-3">
                  <div className="text-[11px] font-bold text-stone-500 uppercase tracking-widest">
                    કુલ ચૂકવવાપાત્ર રકમ (Total Payable)
                  </div>
                  <div className="flex items-center justify-center gap-2 mt-0.5">
                    {appliedPromo && (
                      <span className="text-base text-stone-400 line-through font-bold">
                        ₹{originalPrice}
                      </span>
                    )}
                    <span className="text-3xl sm:text-4xl font-black text-stone-900 tracking-tight">
                      ₹{amount}
                    </span>
                  </div>
                  {appliedPromo && (
                    <span className="inline-block mt-1 text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full border border-emerald-300">
                      🎉 ₹{appliedPromo.discountAmount} ની બચત થઈ! ({appliedPromo.code})
                    </span>
                  )}
                </div>

                {/* QR Canvas Box */}
                <div className="relative inline-block bg-white p-3 rounded-2xl border-2 border-dashed border-purple-300 shadow-md">
                  {loadingQr ? (
                    <div className="w-[200px] h-[200px] flex flex-col items-center justify-center gap-2">
                      <div className="w-8 h-8 border-3 border-purple-600/30 border-t-purple-600 rounded-full animate-spin" />
                      <span className="text-[11px] font-semibold text-purple-800">
                        Generating Dynamic QR...
                      </span>
                    </div>
                  ) : qrDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={qrDataUrl}
                      alt="PhonePe UPI Dynamic QR Code"
                      className="w-[200px] h-[200px] rounded-xl mx-auto block object-contain"
                    />
                  ) : (
                    <div className="w-[200px] h-[200px] flex items-center justify-center text-xs text-rose-600 font-bold">
                      QR Load Failed
                    </div>
                  )}

                  {/* PhonePe Micro Badge Overlay in Center */}
                  {!loadingQr && qrDataUrl && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="w-8 h-8 rounded-full bg-white shadow-md border border-stone-200 flex items-center justify-center text-[10px] font-black text-purple-700">
                        Pe
                      </div>
                    </div>
                  )}
                </div>

                <div className="text-[11px] font-bold text-stone-600 mt-2.5 flex items-center justify-center gap-1.5">
                  <span>કોઈપણ UPI એપ વડે સ્કેન કરો</span>
                  <span className="text-stone-400">&bull;</span>
                  <span className="text-purple-700 font-black">PhonePe &bull; GPay &bull; Paytm</span>
                </div>
              </div>

              {/* MOBILE 1-TAP PAY BUTTONS (Very prominent on phones) */}
              <div className="space-y-2">
                <a
                  href={upiUri}
                  className="w-full py-3.5 px-4 bg-gradient-to-r from-purple-700 via-indigo-600 to-purple-800 hover:from-purple-800 hover:to-indigo-700 text-white font-bold rounded-2xl text-center flex items-center justify-center gap-2 shadow-lg shadow-purple-600/25 transition-all active:scale-[0.98] text-sm sm:text-base cursor-pointer"
                >
                  <span className="text-lg">📱</span>
                  <span>Pay Now via PhonePe / Any UPI App</span>
                </a>

                {/* Sub App Buttons */}
                <div className="grid grid-cols-3 gap-2">
                  <a
                    href={`phonepe://pay?${upiUri.replace('upi://pay?', '')}`}
                    className="py-2 px-2 bg-purple-50 hover:bg-purple-100 text-purple-900 border border-purple-200 rounded-xl text-center text-xs font-bold transition-colors flex items-center justify-center gap-1"
                  >
                    <span className="w-2 h-2 rounded-full bg-purple-600" />
                    <span>PhonePe</span>
                  </a>
                  <a
                    href={`gpay://upi/pay?${upiUri.replace('upi://pay?', '')}`}
                    className="py-2 px-2 bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 rounded-xl text-center text-xs font-bold transition-colors flex items-center justify-center gap-1"
                  >
                    <span className="w-2 h-2 rounded-full bg-blue-600" />
                    <span>GPay</span>
                  </a>
                  <a
                    href={`paytmmp://pay?${upiUri.replace('upi://pay?', '')}`}
                    className="py-2 px-2 bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 rounded-xl text-center text-xs font-bold transition-colors flex items-center justify-center gap-1"
                  >
                    <span className="w-2 h-2 rounded-full bg-sky-600" />
                    <span>Paytm</span>
                  </a>
                </div>
              </div>

              {/* STEP 1: PAYMENT NOTE (PASTE IN REMARK / NOTE) */}
              <div className="bg-gradient-to-br from-rose-50/60 to-amber-50/70 border border-dashed border-rose-300 rounded-2xl p-3.5 text-left">
                <div className="text-[10px] font-black text-rose-700 uppercase tracking-widest">
                  અગત્યનું: UPI Note / Remark માં આ ID લખો
                </div>
                <div className="flex items-center justify-between gap-2 mt-1">
                  <div className="font-mono text-base font-black text-stone-900 tracking-wide">
                    {inquiryId}
                  </div>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(inquiryId, 'inquiryId')}
                    className="px-3 py-1 bg-stone-900 hover:bg-stone-800 text-white rounded-lg text-xs font-bold transition-all active:scale-95 cursor-pointer"
                  >
                    {copiedField === 'inquiryId' ? '✓ Copied!' : 'Copy Note'}
                  </button>
                </div>
                <p className="text-[11px] text-stone-600 mt-1 leading-snug">
                  પેમેન્ટ કરતી વખતે તમારા UPI એપમાં <strong>&ldquo;Add a Note&rdquo;</strong> અથવા{' '}
                  <strong>&ldquo;Remark&rdquo;</strong> ના ખાનામાં આ કોડ <strong>{inquiryId}</strong> જરૂર પેસ્ટ કરો.
                </p>
              </div>

              {/* PROMO / COUPON CODE SECTION */}
              <div className="bg-stone-50 border border-stone-200/90 rounded-2xl p-3.5">
                <div className="text-[10px] font-black text-stone-500 uppercase tracking-widest mb-1.5">
                  પ્રોમો / કુપન કોડ (Promo Code)
                </div>

                {appliedPromo ? (
                  <div className="flex items-center justify-between bg-emerald-50 border border-emerald-300 rounded-xl p-2.5 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-black text-emerald-800 text-sm">
                        {appliedPromo.code}
                      </span>
                      <span className="text-emerald-700 font-semibold">
                        (-₹{appliedPromo.discountAmount} OFF)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleRemovePromo}
                      disabled={promoLoading}
                      className="text-xs font-bold text-rose-600 hover:text-rose-800 underline cursor-pointer"
                    >
                      {promoLoading ? '...' : 'Remove'}
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleApplyPromo} className="flex gap-2">
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                      placeholder="e.g. EDKL500, COUPLE10"
                      className="flex-1 px-3 py-2 text-xs font-mono font-bold uppercase bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-600 text-stone-900"
                    />
                    <button
                      type="submit"
                      disabled={promoLoading || !promoInput.trim()}
                      className="px-4 py-2 bg-stone-900 hover:bg-stone-800 disabled:bg-stone-400 text-white text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap"
                    >
                      {promoLoading ? 'Checking...' : 'Apply'}
                    </button>
                  </form>
                )}

                {promoMessage && (
                  <div
                    className={`mt-2 text-[11px] font-bold ${
                      promoMessage.type === 'success' ? 'text-emerald-700' : 'text-rose-600'
                    }`}
                  >
                    {promoMessage.text}
                  </div>
                )}
              </div>

              {/* MERCHANT UPI DETAILS (FALLBACK) */}
              <div className="bg-stone-50 border border-stone-200/90 rounded-2xl p-3 flex items-center justify-between gap-2 text-xs text-left">
                <div>
                  <div className="text-[9px] font-bold text-stone-400 uppercase tracking-wider">
                    PhonePe Merchant UPI ID
                  </div>
                  <div className="font-mono font-bold text-stone-800 text-xs mt-0.5">
                    {vpa}
                  </div>
                  <div className="text-[10px] text-stone-500">{merchantName}</div>
                </div>
                <button
                  type="button"
                  onClick={() => copyToClipboard(vpa, 'vpa')}
                  className="px-2.5 py-1 bg-white hover:bg-stone-100 border border-stone-300 text-stone-700 rounded-lg text-[11px] font-bold transition-colors cursor-pointer"
                >
                  {copiedField === 'vpa' ? '✓ Copied' : 'Copy UPI ID'}
                </button>
              </div>

              {/* MANUAL VERIFY BUTTON & STATUS NOTICE */}
              <div className="pt-1 space-y-2">
                <button
                  type="button"
                  onClick={() => checkPaymentStatus(true)}
                  disabled={verifying}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white font-bold rounded-2xl text-xs sm:text-sm transition-all shadow-md shadow-emerald-600/20 cursor-pointer flex items-center justify-center gap-2"
                >
                  {verifying ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                      <span>પેમેન્ટ સ્ટેટસ ચકાસી રહ્યું છે...</span>
                    </>
                  ) : (
                    <span>હું પેમેન્ટ કરી ચૂક્યો છું (Check Payment Status)</span>
                  )}
                </button>

                {verifyNotice && (
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs text-center font-medium leading-relaxed">
                    {verifyNotice}
                  </div>
                )}
              </div>

              {/* FALLBACK RAZORPAY / CARD PAYMENT */}
              {onFallbackRazorpay && (
                <div className="pt-2 border-t border-stone-200 text-center">
                  <button
                    type="button"
                    onClick={onFallbackRazorpay}
                    className="text-xs text-purple-700 hover:text-purple-900 font-bold transition-colors cursor-pointer"
                  >
                    Debit Card, Credit Card અથવા NetBanking થી ચૂકવવું છે? અહીં ક્લિક કરો &rarr;
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
