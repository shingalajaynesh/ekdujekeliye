'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import QRCode from 'qrcode';
import toast from 'react-hot-toast';
import { API_BASE_URL } from '../../../config';

/* =========================================================================
   CLEAN PROFESSIONAL SVG ICONS (NO AI EMOJIS, NO AI GRADIENTS)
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
  <svg className={className} viewBox="0 0 24 24" fill="none">
    <rect width="24" height="24" rx="5" fill="#5F259F" />
    <path
      d="M14.5 7h-4.5c-1.5 0-2.8 1.2-2.8 2.8v8.2c0 .5.4.9.9.9h1.5c.5 0 .9-.4.9-.9v-2.5h2.5c2.5 0 4.5-2 4.5-4.5S15.5 7 14.5 7zm0 6h-2.5v-3.5h2.5c1 0 1.8.8 1.8 1.8s-.8 1.7-1.8 1.7z"
      fill="#FFFFFF"
    />
  </svg>
);

const PaytmIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none">
    <rect width="24" height="24" rx="5" fill="#002E6E" />
    <text
      x="12"
      y="15.5"
      fontSize="7.5"
      fontWeight="800"
      textAnchor="middle"
      fill="#00BAF2"
      fontFamily="system-ui, -apple-system, sans-serif"
    >
      Paytm
    </text>
  </svg>
);

const UpiIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none">
    <rect width="24" height="24" rx="5" fill="#0A5C36" />
    <path d="M7 8l5 8 5-8H7z" fill="#F47920" />
    <path d="M12 12l-2.5 4h5L12 12z" fill="#FFFFFF" />
  </svg>
);

const CheckIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

const CopyIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
    <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
  </svg>
);

const CloseIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M18 6 6 18" />
    <path d="m6 6 12 12" />
  </svg>
);

const LockIcon = ({ className = 'w-3.5 h-3.5' }: { className?: string }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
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

      // Generate Crisp Clean QR Code
      const dataUrl = await QRCode.toDataURL(data.upiUri, {
        width: 360,
        margin: 1,
        color: {
          dark: '#0f172a',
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
          toast.success('Payment confirmed successfully.');
          setTimeout(() => {
            onPaymentSuccess();
          }, 1200);
        } else if (isManual) {
          setVerifyNotice(
            data.message ||
              'Payment not detected yet. If debited, please wait a moment or enter your 12-digit UTR below.'
          );
        }
      } catch (err) {
        if (isManual) {
          setVerifyNotice('Error verifying payment. Please try again.');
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

      // Start 4-second auto-polling for payment arrival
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
      setPromoMessage({ type: 'error', text: 'Please enter a promo code.' });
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
        throw new Error(data.error || 'Invalid promo code.');
      }

      setAppliedPromo(data.promo);
      setAmount(data.newAmount);
      setOriginalPrice(data.originalPrice);
      setPromoInput('');
      setPromoMessage({
        type: 'success',
        text: `Promo code ${data.promo.code} applied: ₹${data.discountAmount} discount`
      });
      toast.success(`Promo code applied: ₹${data.discountAmount} discount`);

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
      toast.error('Please enter your 12-digit UTR number.');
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
      toast.success('Promo code removed.');

      // Refresh QR
      await loadQrData();
    } catch (err: any) {
      toast.error(err.message || 'Error removing promo code');
    } finally {
      setPromoLoading(false);
    }
  };

  // Copy to Clipboard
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-xl overflow-hidden border border-slate-200 my-auto animate-in fade-in zoom-in-95 duration-150">
        
        {/* =========================================================================
            CLEAN CORPORATE HEADER
            ========================================================================= */}
        <div className="bg-slate-900 text-white px-5 py-4 border-b border-slate-800">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-white p-1 flex items-center justify-center flex-shrink-0">
                <img
                  src="/logo.png"
                  alt="Ek Duje Ke Liye Logo"
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                  Ek Duje Ke Liye
                </div>
                <div className="text-sm sm:text-base font-semibold text-white tracking-tight leading-tight">
                  Instant UPI Payment Gateway
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
              title="Close payment window"
            >
              <CloseIcon className="w-5 h-5" />
            </button>
          </div>

          {/* Attendee Booking Strip */}
          <div className="mt-3 pt-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-300 flex-wrap gap-2">
            <div className="truncate max-w-[240px]">
              <span className="text-slate-400 font-normal">Couple: </span>
              <span className="font-semibold text-white">{coupleName}</span>
            </div>

            <div className="flex items-center gap-1.5">
              {zoneName && (
                <span className="bg-slate-800 text-slate-300 px-2 py-0.5 rounded text-[11px] font-medium border border-slate-700">
                  {zoneName} {gate ? `(${gate})` : ''}
                </span>
              )}
              <span className="font-mono bg-slate-800 px-2 py-0.5 rounded text-[11px] font-semibold text-slate-200 border border-slate-700">
                {inquiryId}
              </span>
            </div>
          </div>
        </div>

        {/* =========================================================================
            ACCEPTED PAYMENT METHODS BAR
            ========================================================================= */}
        <div className="bg-slate-50 px-5 py-2.5 border-b border-slate-200 flex items-center justify-between gap-2 text-xs">
          <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">
            Supported Apps:
          </span>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-medium text-[11px]">
              <GooglePayIcon className="w-3.5 h-3.5" /> GPay
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-medium text-[11px]">
              <PhonePeIcon className="w-3.5 h-3.5" /> PhonePe
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-medium text-[11px]">
              <PaytmIcon className="w-3.5 h-3.5" /> Paytm
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-medium text-[11px]">
              <UpiIcon className="w-3.5 h-3.5" /> BHIM
            </span>
          </div>
        </div>

        {/* =========================================================================
            MODAL BODY
            ========================================================================= */}
        <div className="p-5 sm:p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          {isPaidSuccess ? (
            /* SUCCESS VIEW */
            <div className="text-center py-8 space-y-3">
              <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center mx-auto">
                <CheckIcon className="w-7 h-7" />
              </div>
              <h3 className="text-xl font-bold text-slate-900">
                Payment Confirmed
              </h3>
              <p className="text-xs text-slate-600 max-w-sm mx-auto font-medium">
                Your couple registration has been approved. Your official digital pass is ready.
              </p>
              <div className="inline-block bg-slate-100 text-slate-800 border border-slate-200 px-3.5 py-1.5 rounded-lg text-xs font-semibold">
                Redirecting to Digital Pass...
              </div>
            </div>
          ) : (
            <>
              {/* LIVE AUTO-DETECTION & TIMER BAR */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse flex-shrink-0" />
                  <div>
                    <span className="font-semibold text-slate-900 block leading-tight">
                      Live Payment Detection Active
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Scan with any UPI app — system detects payment automatically
                    </span>
                  </div>
                </div>
                <div className="font-mono font-semibold text-xs bg-white px-2.5 py-1 rounded-md border border-slate-200 text-slate-800 shadow-2xs">
                  {formatTimer(secondsLeft)}
                </div>
              </div>

              {/* DYNAMIC QR CODE CARD */}
              <div className="border border-slate-200 rounded-xl p-5 bg-white text-center shadow-xs">
                
                {/* Total Payable Amount */}
                <div className="mb-3">
                  <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    Total Payable Amount
                  </div>
                  <div className="flex items-center justify-center gap-2 mt-0.5">
                    {appliedPromo && (
                      <span className="text-sm text-slate-400 line-through font-medium">
                        ₹{originalPrice}
                      </span>
                    )}
                    <span className="text-3xl font-extrabold text-slate-900 tracking-tight">
                      ₹{amount}
                    </span>
                  </div>
                  {appliedPromo && (
                    <span className="inline-flex items-center gap-1 mt-1.5 text-[11px] font-medium bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-md border border-emerald-200">
                      <CheckIcon className="w-3 h-3 text-emerald-600" />
                      <span>₹{appliedPromo.discountAmount} discount applied ({appliedPromo.code})</span>
                    </span>
                  )}
                </div>

                {/* Scannable Clean QR Code */}
                <div className="inline-block bg-white p-3 rounded-xl border border-slate-200 shadow-xs">
                  {loadingQr ? (
                    <div className="w-[190px] h-[190px] flex flex-col items-center justify-center gap-2">
                      <div className="w-6 h-6 border-2 border-slate-300 border-t-slate-800 rounded-full animate-spin" />
                      <span className="text-[11px] font-medium text-slate-600">
                        Generating QR...
                      </span>
                    </div>
                  ) : qrDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={qrDataUrl}
                      alt="Payment UPI QR Code"
                      className="w-[190px] h-[190px] rounded-lg mx-auto block object-contain"
                    />
                  ) : (
                    <div className="w-[190px] h-[190px] flex items-center justify-center text-xs text-rose-600 font-medium">
                      Failed to load QR
                    </div>
                  )}
                </div>

                <div className="text-xs text-slate-600 mt-2.5 font-medium">
                  Scan QR code with Google Pay, PhonePe, Paytm, or any UPI app
                </div>
              </div>

              {/* MOBILE 1-TAP INSTANT PAY BUTTONS */}
              <div className="space-y-2">
                <a
                  href={upiUri}
                  className="w-full py-3 px-4 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl text-center flex items-center justify-center gap-2 text-sm transition-colors cursor-pointer"
                >
                  <span>Pay via Any UPI App (1-Tap Mobile)</span>
                </a>

                {/* Sub App Buttons */}
                <div className="grid grid-cols-3 gap-2">
                  <a
                    href={`phonepe://pay?${upiUri.replace('upi://pay?', '')}`}
                    className="py-2 px-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg text-center text-xs font-medium transition-colors flex items-center justify-center gap-1.5"
                  >
                    <PhonePeIcon className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>PhonePe</span>
                  </a>
                  <a
                    href={`gpay://upi/pay?${upiUri.replace('upi://pay?', '')}`}
                    className="py-2 px-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg text-center text-xs font-medium transition-colors flex items-center justify-center gap-1.5"
                  >
                    <GooglePayIcon className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>Google Pay</span>
                  </a>
                  <a
                    href={`paytmmp://pay?${upiUri.replace('upi://pay?', '')}`}
                    className="py-2 px-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg text-center text-xs font-medium transition-colors flex items-center justify-center gap-1.5"
                  >
                    <PaytmIcon className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>Paytm</span>
                  </a>
                </div>
              </div>

              {/* UPI REFERENCE / NOTE STRIP */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center justify-between text-xs">
                <div>
                  <div className="text-[11px] text-slate-500 font-medium">
                    UPI Reference Note:
                  </div>
                  <div className="font-mono text-sm font-bold text-slate-900">
                    {inquiryId}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copyToClipboard(inquiryId, 'inquiryId')}
                  className="px-2.5 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-md text-xs font-medium transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <CopyIcon className="w-3.5 h-3.5" />
                  <span>{copiedField === 'inquiryId' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              {/* PROMO CODE SECTION */}
              <div className="border border-slate-200 rounded-xl p-3.5 bg-white space-y-2">
                <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  Promo / Coupon Code
                </div>

                {appliedPromo ? (
                  <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-lg p-2.5 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-emerald-800">
                        {appliedPromo.code}
                      </span>
                      <span className="text-emerald-700 font-medium">
                        (-₹{appliedPromo.discountAmount} applied)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleRemovePromo}
                      disabled={promoLoading}
                      className="text-xs font-medium text-rose-600 hover:text-rose-800 underline cursor-pointer"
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
                        placeholder="Enter code (e.g. MANISH100)"
                        className="flex-1 px-3 py-1.5 text-xs font-mono font-semibold uppercase bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-slate-800 focus:ring-1 focus:ring-slate-800 text-slate-900"
                      />
                      <button
                        type="submit"
                        disabled={promoLoading || !promoInput.trim()}
                        className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {promoLoading ? 'Checking...' : 'Apply'}
                      </button>
                    </form>

                    {/* Quick Suggestion Pills */}
                    <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                      <span className="text-[11px] text-slate-500">Available:</span>
                      {['MANISH100', 'EDKL500', 'COUPLE10'].map((code) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() => {
                            setPromoInput(code);
                            applyPromoWithCode(code);
                          }}
                          className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-[11px] font-mono font-medium transition-colors cursor-pointer border border-slate-200"
                        >
                          {code}
                        </button>
                      ))}
                    </div>
                  </>
                )}

                {promoMessage && (
                  <div
                    className={`text-[11px] font-medium ${
                      promoMessage.type === 'success' ? 'text-emerald-700' : 'text-rose-600'
                    }`}
                  >
                    {promoMessage.text}
                  </div>
                )}
              </div>

              {/* MANUAL VERIFY & UTR FALLBACK */}
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => checkPaymentStatus(true)}
                  disabled={verifying}
                  className="w-full py-2.5 sm:py-3 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white font-semibold rounded-xl text-xs sm:text-sm transition-colors cursor-pointer flex items-center justify-center gap-2 shadow-xs"
                >
                  {verifying ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                      <span>Checking payment status...</span>
                    </>
                  ) : (
                    <span>Check Payment Status</span>
                  )}
                </button>

                {verifyNotice && (
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 text-xs text-center font-medium leading-relaxed">
                    {verifyNotice}
                  </div>
                )}

                {/* 12-DIGIT UTR INPUT */}
                <div className="border border-slate-200 rounded-xl p-3 bg-slate-50 space-y-2 text-xs">
                  <div className="flex items-center justify-between text-slate-700">
                    <span className="font-semibold text-slate-800">
                      Paid but not detected yet?
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">12-Digit UTR</span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-tight">
                    Enter the 12-digit UTR / UPI Reference Number from your payment app receipt:
                  </p>
                  <form onSubmit={handleVerifyWithUtr} className="flex gap-2">
                    <input
                      type="text"
                      maxLength={16}
                      value={utrInput}
                      onChange={(e) => setUtrInput(e.target.value.trim())}
                      placeholder="e.g. 626047680204"
                      className="flex-1 px-3 py-1.5 text-xs font-mono font-semibold bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-slate-800 focus:ring-1 focus:ring-slate-800 text-slate-900"
                    />
                    <button
                      type="submit"
                      disabled={verifyingUtr || !utrInput.trim()}
                      className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {verifyingUtr ? 'Verifying...' : 'Verify UTR'}
                    </button>
                  </form>
                </div>
              </div>

              {/* MERCHANT UPI DETAILS */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">
                    Merchant UPI ID
                  </div>
                  <div className="font-mono font-semibold text-slate-800 text-xs mt-0.5">
                    {vpa}
                  </div>
                  <div className="text-[10px] text-slate-500">{merchantName}</div>
                </div>
                <button
                  type="button"
                  onClick={() => copyToClipboard(vpa, 'vpa')}
                  className="px-2 py-1 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-md text-[11px] font-medium transition-colors cursor-pointer"
                >
                  {copiedField === 'vpa' ? 'Copied' : 'Copy VPA'}
                </button>
              </div>

              {/* SECURITY & ALTERNATIVE METHOD */}
              <div className="pt-2 border-t border-slate-200 flex flex-col items-center gap-1 text-center">
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 font-medium">
                  <LockIcon className="w-3 h-3 text-slate-400" />
                  <span>256-Bit Encrypted Secure Checkout</span>
                </span>
                {onFallbackRazorpay && (
                  <button
                    type="button"
                    onClick={onFallbackRazorpay}
                    className="text-xs text-slate-600 hover:text-slate-900 font-medium underline transition-colors cursor-pointer mt-1"
                  >
                    Pay via Debit / Credit Card or NetBanking instead
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
