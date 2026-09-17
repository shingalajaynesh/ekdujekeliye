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

/* =========================================================================
   OFFICIAL BRAND SVG ICONS FOR MAJOR UPI APPLICATIONS
   ========================================================================= */

const GooglePayIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none">
    <path
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      fill="#4285F4"
    />
    <path
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      fill="#34A853"
    />
    <path
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
      fill="#FBBC05"
    />
    <path
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
      fill="#EA4335"
    />
  </svg>
);

const PhonePeIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 48 48" fill="none">
    <circle cx="24" cy="24" r="24" fill="#5F259F" />
    <path
      d="M28.5 14H19.5C16.5 14 14 16.5 14 19.5V34C14 34.8 14.7 35.5 15.5 35.5H18C18.8 35.5 19.5 34.8 19.5 34V29.5H24.5C29 29.5 32.5 26 32.5 21.5C32.5 17.5 29.5 14 28.5 14ZM24.5 25H19.5V18.5H24.5C26.2 18.5 27.5 19.8 27.5 21.5C27.5 23.2 26.2 24.5 24.5 25Z"
      fill="white"
    />
  </svg>
);

const PaytmIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 48 48" fill="none">
    <rect width="48" height="48" rx="10" fill="#002E6E" />
    <path
      d="M10 20H15.5C17.5 20 19 21.2 19 23C19 24.8 17.5 26 15.5 26H13V30H10V20ZM13 23.5H15.2C15.8 23.5 16.2 23.2 16.2 22.8C16.2 22.4 15.8 22.1 15.2 22.1H13V23.5Z"
      fill="#00BAF2"
    />
    <path
      d="M20 24C20 22 21.5 20 23.5 20C25.5 20 27 22 27 24V30H24.2V28.8C23.6 29.6 22.6 30.1 21.5 30.1C20.2 30.1 19 29 19 27.5C19 26 20.2 24.8 21.8 24.8H24.2V24C24.2 23 23.5 22.2 22.5 22.2C21.5 22.2 20.8 22.8 20.6 23.6L20 24ZM24.2 26.2H22.2C21.4 26.2 20.8 26.7 20.8 27.4C20.8 28.1 21.4 28.6 22.2 28.6C23.2 28.6 24.2 27.8 24.2 26.8V26.2Z"
      fill="#00BAF2"
    />
    <path
      d="M28 20.5H31L32.8 26.5L34.6 20.5H37.5L34 30.5L32.2 34H29.5L31 31L28 20.5Z"
      fill="#00BAF2"
    />
  </svg>
);

const UpiIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 48 48" fill="none">
    <rect width="48" height="48" rx="10" fill="#0A5C36" />
    <path d="M14 16L24 32L34 16H14Z" fill="#F47920" />
    <path d="M24 24L19 32H29L24 24Z" fill="white" />
  </svg>
);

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
  const [utrInput, setUtrInput] = useState<string>('');
  const [verifyingUtr, setVerifyingUtr] = useState<boolean>(false);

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
        throw new Error(data.error || 'Failed to initialize payment QR');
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

      // Generate High-Resolution QR Data URL with generous quiet zone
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
      console.error('[Payment Modal] Error creating QR:', err);
      toast.error(err.message || 'Error generating QR code.');
    } finally {
      setLoadingQr(false);
    }
  }, [inquiryId, customerToken]);

  // 2. Verification Function (Silent or Manual, with optional UTR)
  const checkPaymentStatus = useCallback(
    async (isManual = false, overrideUtr?: string) => {
      if (!inquiryId || isPaidSuccess) return;
      try {
        if (isManual) setVerifying(true);
        const utrToSend = overrideUtr || (isManual && utrInput.trim() ? utrInput.trim() : undefined);
        const res = await fetch(`${API_BASE_URL}/api/payments/phonepe/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            inquiryId,
            ...(utrToSend ? { utr: utrToSend } : {})
          })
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
              'પેમેન્ટ હજી મળ્યું નથી. જો તમારા બેંક ખાતામાંથી રકમ કપાઈ ગઈ હોય, તો કૃપા કરીને થોડી ક્ષણો રાહ જુઓ અથવા નીચે 12-અંકનો UTR દાખલ કરો.'
          );
        }
      } catch (err) {
        if (isManual) {
          setVerifyNotice('ચકાસણી કરવામાં ક્ષતિ આવી છે. થોડી વાર પછી ફરી પ્રયાસ કરો.');
        }
      } finally {
        if (isManual) setVerifying(false);
      }
    },
    [inquiryId, isPaidSuccess, onPaymentSuccess, utrInput]
  );

  // 3. Mount / Unmount lifecycle
  useEffect(() => {
    if (isOpen && inquiryId) {
      setIsPaidSuccess(false);
      setVerifyNotice(null);
      setSecondsLeft(900);
      setUtrInput('');
      loadQrData();

      // Start 4-second auto-polling for payment arrival (smooth, server-safe)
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
  const applyPromoWithCode = async (codeToApply: string) => {
    const cleanCode = codeToApply.trim().toUpperCase();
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

  const handleApplyPromo = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    await applyPromoWithCode(promoInput);
  };

  const handleVerifyWithUtr = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanUtr = utrInput.trim();
    if (!cleanUtr) {
      toast.error('કૃપા કરીને 12-અંકનો UTR દાખલ કરો.');
      return;
    }
    setVerifyingUtr(true);
    await checkPaymentStatus(true, cleanUtr);
    setVerifyingUtr(false);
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden border border-amber-200/80 my-auto animate-in fade-in zoom-in-95 duration-200">
        
        {/* =========================================================================
            LUXURY BRAND HEADER - EK DUJE KE LIYE OFFICIAL GATEWAY
            ========================================================================= */}
        <div className="bg-gradient-to-r from-rose-950 via-rose-900 to-amber-950 text-white p-5 sm:p-6 relative overflow-hidden border-b border-amber-400/25">
          {/* Subtle Background Golden Radial Glow */}
          <div className="absolute -top-12 -right-12 w-48 h-48 bg-amber-500/20 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-8 -left-8 w-40 h-40 bg-rose-500/15 rounded-full blur-2xl pointer-events-none" />

          <div className="flex items-center justify-between gap-3 relative z-10">
            <div className="flex items-center gap-3.5">
              {/* Official Brand Logo */}
              <div className="w-12 h-12 rounded-2xl bg-white p-1.5 flex items-center justify-center shadow-lg border border-amber-300/60 flex-shrink-0">
                <img
                  src="/logo.png"
                  alt="Ek Duje Ke Liye Logo"
                  className="w-full h-full object-contain"
                />
              </div>

              <div>
                <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-amber-300">
                  <ShieldCheckIcon className="w-3.5 h-3.5 text-amber-300" />
                  <span>Ek Duje Ke Liye • Official Gateway</span>
                </div>
                <h3 className="text-base sm:text-lg font-black tracking-tight text-white leading-tight mt-0.5">
                  ત્વરિત UPI સુરક્ષિત પેમેન્ટ (Instant UPI Payment)
                </h3>
                <p className="text-[11px] text-rose-200 font-medium">
                  Guinness Record Attempt • 25 Oct Mega Seminar
                </p>
              </div>
            </div>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-lg font-bold transition-all flex-shrink-0 cursor-pointer"
              title="Close payment window"
            >
              &times;
            </button>
          </div>

          {/* Attendee Booking Strip */}
          <div className="mt-3.5 pt-3 border-t border-rose-800/60 flex items-center justify-between text-xs text-rose-100 flex-wrap gap-2">
            <div className="flex items-center gap-1.5 truncate max-w-[260px]">
              <span className="text-amber-300 font-bold">Couple:</span>
              <span className="font-semibold truncate">{coupleName}</span>
            </div>

            <div className="flex items-center gap-1.5">
              {zoneName && (
                <span className="bg-amber-500/20 text-amber-200 border border-amber-400/40 px-2 py-0.5 rounded text-[11px] font-bold">
                  {zoneName} {gate ? `(${gate})` : ''}
                </span>
              )}
              <span className="font-mono bg-black/40 px-2 py-0.5 rounded text-[11px] font-bold text-amber-300 border border-amber-400/30">
                {inquiryId}
              </span>
            </div>
          </div>
        </div>

        {/* =========================================================================
            OFFICIAL MULTI-APP ACCEPTANCE BANNER
            ========================================================================= */}
        <div className="bg-stone-900 text-stone-200 px-4 py-2 flex items-center justify-between gap-2 border-b border-stone-800 text-[11px]">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-1">
            <span>✓</span>
            <span>All UPI Apps Accepted</span>
          </span>
          <div className="flex items-center gap-2 sm:gap-3">
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/10 text-white font-bold text-[10px]">
              <GooglePayIcon className="w-3.5 h-3.5" /> GPay
            </span>
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/10 text-white font-bold text-[10px]">
              <PhonePeIcon className="w-3.5 h-3.5" /> PhonePe
            </span>
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/10 text-white font-bold text-[10px]">
              <PaytmIcon className="w-3.5 h-3.5" /> Paytm
            </span>
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/10 text-white font-bold text-[10px]">
              <UpiIcon className="w-3.5 h-3.5" /> BHIM
            </span>
          </div>
        </div>

        {/* =========================================================================
            MODAL BODY
            ========================================================================= */}
        <div className="p-4 sm:p-6 space-y-4 max-h-[78vh] overflow-y-auto">
          {isPaidSuccess ? (
            /* SUCCESS CELEBRATION VIEW */
            <div className="text-center py-8 space-y-4">
              <div className="w-20 h-20 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto text-4xl shadow-inner animate-bounce">
                ✓
              </div>
              <h3 className="text-2xl font-black text-stone-900">
                પેમેન્ટ સફળતાપૂર્વક પૂર્ણ થયું!
              </h3>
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
              <div className="bg-amber-50/90 border border-amber-300/80 rounded-2xl p-3 flex items-center justify-between gap-3 text-xs shadow-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping flex-shrink-0" />
                  <div>
                    <span className="font-bold text-amber-950 block leading-tight">
                      સ્વચાલિત પેમેન્ટ ચકાસણી (Live Auto-Check)
                    </span>
                    <span className="text-[11px] text-amber-800">
                      કોઈપણ UPI એપથી સ્કેન કરો, સિસ્ટમ જાતે જ પકડી લેશે.
                    </span>
                  </div>
                </div>
                <div className="font-mono font-black text-sm bg-white px-2.5 py-1 rounded-lg border border-amber-300 text-amber-950 shadow-2xs flex items-center gap-1">
                  <ClockIcon className="w-3.5 h-3.5 text-amber-700" />
                  <span>{formatTimer(secondsLeft)}</span>
                </div>
              </div>

              {/* DYNAMIC QR CODE CARD - LUXURY WARM CANVASS */}
              <div className="bg-gradient-to-b from-amber-50/50 via-rose-50/20 to-stone-50 border border-amber-200/90 rounded-3xl p-4 sm:p-5 text-center shadow-inner relative">
                
                {/* Amount Display */}
                <div className="mb-3">
                  <div className="text-[11px] font-extrabold text-stone-500 uppercase tracking-widest">
                    કુલ ચૂકવવાપાત્ર રકમ (Total Payable)
                  </div>
                  <div className="flex items-center justify-center gap-2 mt-0.5">
                    {appliedPromo && (
                      <span className="text-base text-stone-400 line-through font-bold">
                        ₹{originalPrice}
                      </span>
                    )}
                    <span className="text-3xl sm:text-4xl font-black text-rose-950 tracking-tight">
                      ₹{amount}
                    </span>
                  </div>
                  {appliedPromo && (
                    <span className="inline-block mt-1 text-[11px] font-bold bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full border border-emerald-300">
                      🎉 ₹{appliedPromo.discountAmount} ની બચત થઈ! ({appliedPromo.code})
                    </span>
                  )}
                </div>

                {/* QR Canvas Box with High Scannability */}
                <div className="relative inline-block bg-white p-3.5 rounded-2xl border-2 border-dashed border-rose-300/80 shadow-md">
                  {loadingQr ? (
                    <div className="w-[200px] h-[200px] flex flex-col items-center justify-center gap-2">
                      <div className="w-8 h-8 border-3 border-rose-700/30 border-t-rose-700 rounded-full animate-spin" />
                      <span className="text-[11px] font-semibold text-rose-900">
                        Generating Dynamic QR...
                      </span>
                    </div>
                  ) : qrDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={qrDataUrl}
                      alt="Official Dynamic UPI QR Code"
                      className="w-[200px] h-[200px] rounded-xl mx-auto block object-contain"
                    />
                  ) : (
                    <div className="w-[200px] h-[200px] flex items-center justify-center text-xs text-rose-600 font-bold">
                      QR Load Failed
                    </div>
                  )}

                  {/* Elegant Central UPI Shield Badge */}
                  {!loadingQr && qrDataUrl && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="px-2 py-0.5 rounded-lg bg-white shadow-lg border border-amber-300 flex items-center gap-1">
                        <span className="text-[10px] font-black tracking-wider text-rose-900">
                          UPI
                        </span>
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      </div>
                    </div>
                  )}
                </div>

                <div className="text-[11px] font-bold text-stone-700 mt-3 flex items-center justify-center gap-1.5">
                  <span>કોઈપણ UPI એપ વડે સ્કેન કરી ચૂકવો</span>
                </div>

                {/* App Brand Badges under QR */}
                <div className="flex items-center justify-center gap-2 mt-2">
                  <span className="inline-flex items-center gap-1 px-2 py-1 bg-white border border-stone-200 rounded-lg text-[10px] font-bold text-stone-700 shadow-2xs">
                    <GooglePayIcon className="w-3.5 h-3.5" /> GPay
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-1 bg-white border border-stone-200 rounded-lg text-[10px] font-bold text-stone-700 shadow-2xs">
                    <PhonePeIcon className="w-3.5 h-3.5" /> PhonePe
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-1 bg-white border border-stone-200 rounded-lg text-[10px] font-bold text-stone-700 shadow-2xs">
                    <PaytmIcon className="w-3.5 h-3.5" /> Paytm
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-1 bg-white border border-stone-200 rounded-lg text-[10px] font-bold text-stone-700 shadow-2xs">
                    <UpiIcon className="w-3.5 h-3.5" /> BHIM
                  </span>
                </div>
              </div>

              {/* MOBILE 1-TAP INSTANT PAY BUTTONS */}
              <div className="space-y-2">
                <a
                  href={upiUri}
                  className="w-full py-3.5 px-4 bg-gradient-to-r from-rose-900 via-rose-800 to-amber-900 hover:from-rose-950 hover:to-amber-950 text-white font-bold rounded-2xl text-center flex items-center justify-center gap-2 shadow-lg shadow-rose-900/20 transition-all active:scale-[0.98] text-sm sm:text-base cursor-pointer"
                >
                  <span className="text-lg">📱</span>
                  <span>Pay with Any UPI App (GPay / PhonePe / Paytm)</span>
                </a>

                {/* Sub App Buttons */}
                <div className="grid grid-cols-3 gap-2">
                  <a
                    href={`phonepe://pay?${upiUri.replace('upi://pay?', '')}`}
                    className="py-2.5 px-2 bg-purple-50 hover:bg-purple-100 text-purple-900 border border-purple-200 rounded-xl text-center text-xs font-bold transition-colors flex items-center justify-center gap-1.5 shadow-2xs"
                  >
                    <PhonePeIcon className="w-4 h-4 flex-shrink-0" />
                    <span>PhonePe</span>
                  </a>
                  <a
                    href={`gpay://upi/pay?${upiUri.replace('upi://pay?', '')}`}
                    className="py-2.5 px-2 bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 rounded-xl text-center text-xs font-bold transition-colors flex items-center justify-center gap-1.5 shadow-2xs"
                  >
                    <GooglePayIcon className="w-4 h-4 flex-shrink-0" />
                    <span>GPay</span>
                  </a>
                  <a
                    href={`paytmmp://pay?${upiUri.replace('upi://pay?', '')}`}
                    className="py-2.5 px-2 bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 rounded-xl text-center text-xs font-bold transition-colors flex items-center justify-center gap-1.5 shadow-2xs"
                  >
                    <PaytmIcon className="w-4 h-4 flex-shrink-0" />
                    <span>Paytm</span>
                  </a>
                </div>
              </div>

              {/* UPI REMARK / NOTE STRIP */}
              <div className="bg-gradient-to-br from-amber-50/80 to-rose-50/70 border border-dashed border-amber-300 rounded-2xl p-3.5 text-left">
                <div className="text-[10px] font-black text-amber-900 uppercase tracking-widest">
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
                  પેમેન્ટ કરતી વખતે જો એપમાં <strong>&ldquo;Add a Note&rdquo;</strong> અથવા{' '}
                  <strong>&ldquo;Remark&rdquo;</strong> પૂછે તો <strong>{inquiryId}</strong> જરૂર લખો.
                </p>
              </div>

              {/* PROMO / COUPON CODE SECTION WITH 1-CLICK QUICK CHIPS */}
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
                  <>
                    <form onSubmit={handleApplyPromo} className="flex gap-2">
                      <input
                        type="text"
                        value={promoInput}
                        onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                        placeholder="દા.ત. MANISH100, EDKL500"
                        className="flex-1 px-3 py-2 text-xs font-mono font-bold uppercase bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-600 text-stone-900"
                      />
                      <button
                        type="submit"
                        disabled={promoLoading || !promoInput.trim()}
                        className="px-4 py-2 bg-stone-900 hover:bg-stone-800 disabled:bg-stone-400 text-white text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap"
                      >
                        {promoLoading ? 'Checking...' : 'Apply'}
                      </button>
                    </form>

                    {/* 1-Click Quick Promo Suggestion Chips */}
                    <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] text-stone-500 font-semibold">
                        ઓફર કોડ્સ:
                      </span>
                      {['MANISH100', 'EDKL500', 'COUPLE10'].map((code) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() => {
                            setPromoInput(code);
                            applyPromoWithCode(code);
                          }}
                          className="px-2 py-0.5 bg-rose-50 hover:bg-rose-100 text-rose-900 border border-rose-200 rounded-md text-[10px] font-bold font-mono transition-colors cursor-pointer"
                        >
                          {code}
                        </button>
                      ))}
                    </div>
                  </>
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
                    Official Merchant UPI ID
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

              {/* STATUS VERIFICATION BUTTON */}
              <div className="pt-1 space-y-2.5">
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

                {/* 12-DIGIT UTR / BANK REFERENCE VERIFICATION FALLBACK CARD */}
                <div className="bg-amber-50/40 border border-amber-200/90 rounded-2xl p-3.5 space-y-2 text-left">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black text-amber-950 uppercase tracking-wider">
                      પેમેન્ટ કર્યું પણ કન્ફર્મ નથી થયું?
                    </span>
                    <span className="text-[10px] font-bold text-rose-800">12-Digit UTR</span>
                  </div>
                  <p className="text-[11px] text-stone-600 leading-tight">
                    તમારા GPay / PhonePe ના Transaction Details માંથી 12-અંકનો UTR / UPI Ref No. અહીં દાખલ કરો:
                  </p>
                  <form onSubmit={handleVerifyWithUtr} className="flex gap-2">
                    <input
                      type="text"
                      maxLength={16}
                      value={utrInput}
                      onChange={(e) => setUtrInput(e.target.value.trim())}
                      placeholder="દા.ત. 626047680204"
                      className="flex-1 px-3 py-2 text-xs font-mono font-bold bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-600 text-stone-900"
                    />
                    <button
                      type="submit"
                      disabled={verifyingUtr || !utrInput.trim()}
                      className="px-3.5 py-2 bg-rose-900 hover:bg-rose-950 disabled:bg-stone-300 text-white text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap"
                    >
                      {verifyingUtr ? '...' : 'Verify UTR'}
                    </button>
                  </form>
                </div>
              </div>

              {/* FALLBACK RAZORPAY / CARD PAYMENT */}
              {onFallbackRazorpay && (
                <div className="pt-2 border-t border-stone-200 text-center">
                  <button
                    type="button"
                    onClick={onFallbackRazorpay}
                    className="text-xs text-rose-800 hover:text-rose-950 font-bold transition-colors cursor-pointer"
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
