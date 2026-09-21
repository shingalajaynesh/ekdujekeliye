'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import QRCode from 'qrcode';
import toast from 'react-hot-toast';
import { API_BASE_URL } from '../../../config';

/* =========================================================================
   CLEAN HIGH-FIDELITY OFFICIAL BRAND & UI SVG ICONS
   ========================================================================= */

const GooglePayIcon = ({ className = 'w-5 h-5' }: { className?: string }) => (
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

const PhonePeIcon = ({ className = 'w-5 h-5' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none">
    <rect width="24" height="24" rx="6" fill="#5F259F" />
    <path
      d="M14.5 7h-4.5c-1.5 0-2.8 1.2-2.8 2.8v8.2c0 .5.4.9.9.9h1.5c.5 0 .9-.4.9-.9v-2.5h2.5c2.5 0 4.5-2 4.5-4.5S15.5 7 14.5 7zm0 6h-2.5v-3.5h2.5c1 0 1.8.8 1.8 1.8s-.8 1.7-1.8 1.7z"
      fill="#FFFFFF"
    />
  </svg>
);

const PaytmIcon = ({ className = 'w-5 h-5' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none">
    <rect width="24" height="24" rx="6" fill="#002E6E" />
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

const BhimIcon = ({ className = 'w-5 h-5' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none">
    <rect width="24" height="24" rx="6" fill="#0A5C36" />
    <path d="M7 8l5 8 5-8H7z" fill="#F47920" />
    <path d="M12 12l-2.5 4h5L12 12z" fill="#FFFFFF" />
  </svg>
);

const UniversalUpiIcon = ({ className = 'w-5 h-5' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none">
    <rect width="24" height="24" rx="6" fill="#0F172A" />
    <path
      d="M6.5 16.5L12 7.5L17.5 16.5H6.5Z"
      stroke="#00D09C"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <path
      d="M12 11.5L9.5 15.5H14.5L12 11.5Z"
      fill="#FFFFFF"
    />
  </svg>
);

const QrScanIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect width="5" height="5" x="3" y="3" rx="1" />
    <rect width="5" height="5" x="16" y="3" rx="1" />
    <rect width="5" height="5" x="3" y="16" rx="1" />
    <path d="M21 16v3a2 2 0 0 1-2 2h-3" />
    <path d="M21 21v.01" />
    <path d="M12 7v3a2 2 0 0 1-2 2H7" />
    <path d="M3 12h.01" />
    <path d="M12 3h.01" />
    <path d="M12 16v.01" />
    <path d="M16 12h1" />
    <path d="M21 12v.01" />
    <path d="M12 21v-4" />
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

const ChevronRightIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M9 18l6-6-6-6" />
  </svg>
);

const ChevronDownIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <polyline points="6 9 12 15 18 9" />
  </svg>
);

const ShieldCheckIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    <path d="m9 12 2 2 4-4" />
  </svg>
);

/* =========================================================================
   PROPS INTERFACE
   ========================================================================= */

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
  const [vpa, setVpa] = useState<string>('eqt2601873121@equitas');
  const [merchantName, setMerchantName] = useState<string>('VISHWASTRADING');
  const [qrImageUrl, setQrImageUrl] = useState<string>('/images/oct25_payment_qr.jpeg?v=2');
  const [zoneName, setZoneName] = useState<string>(initialZoneName || '');
  const [gate, setGate] = useState<string>(initialGate || '');

  // UI State: QR is HIDDEN by default as requested; user can toggle it on demand
  const [showQrCode, setShowQrCode] = useState<boolean>(false);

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

  // Verification & Countdown State
  const [verifying, setVerifying] = useState<boolean>(false);
  const [isPaidSuccess, setIsPaidSuccess] = useState<boolean>(false);
  const [verifyNotice, setVerifyNotice] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(900); // 15 mins countdown
  const [utrInput, setUtrInput] = useState<string>('');
  const [verifyingUtr, setVerifyingUtr] = useState<boolean>(false);

  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Helper: Strictly locks amount in UPI URI by enforcing am and mam (minimum amount equal to exact amount)
  // When mam equals am, NPCI UPI specifications instruct GPay, PhonePe, Paytm, and BHIM to freeze the amount field so payers cannot edit it.
  const lockUpiAmountUri = useCallback((rawUri: string, targetAmount: number) => {
    if (!rawUri) return '';
    const formattedAmount = Number(targetAmount).toFixed(2);
    let result = rawUri;

    // 1. Ensure am is accurately set
    if (result.includes('am=')) {
      result = result.replace(/am=[^&]*/, `am=${formattedAmount}`);
    } else {
      result += (result.includes('?') ? '&' : '?') + `am=${formattedAmount}`;
    }

    // 2. Ensure mam (minimum amount) is strictly equal to am to lock the field
    if (result.includes('mam=')) {
      result = result.replace(/mam=[^&]*/, `mam=${formattedAmount}`);
    } else {
      result += `&mam=${formattedAmount}`;
    }

    return result;
  }, []);

  // 1. Fetch QR & UPI Details from Backend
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
        throw new Error(data.error || 'Failed to initialize payment gateway');
      }

      // Strictly lock UPI amount so payer cannot modify it in any UPI app
      const lockedUri = lockUpiAmountUri(data.upiUri, data.amount);
      setUpiUri(lockedUri);
      setAmount(data.amount);
      if (data.vpa) setVpa(data.vpa);
      if (data.merchantName) setMerchantName(data.merchantName);
      if (data.qrImageUrl) setQrImageUrl(data.qrImageUrl);
      if (data.zoneName) setZoneName(data.zoneName);
      if (data.gate) setGate(data.gate);

      if (data.promoCode && data.promoCode.code) {
        setAppliedPromo(data.promoCode);
        setOriginalPrice(data.amount + (data.promoCode.discountAmount || 0));
      } else {
        setOriginalPrice(data.amount);
      }

      // Generate Crisp Clean QR Code with locked amount for optional scanning
      const dataUrl = await QRCode.toDataURL(lockedUri, {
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
      console.error('[Payment Modal] Error creating payment details:', err);
      toast.error(err.message || 'Error initializing payment gateway.');
    } finally {
      setLoadingQr(false);
    }
  }, [inquiryId, customerToken, lockUpiAmountUri]);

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
          toast.success('Payment confirmed successfully!');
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

  // 3. Mount / Unmount lifecycle: Instant auto-check on focus + 3-second rapid polling
  useEffect(() => {
    if (isOpen && inquiryId) {
      setIsPaidSuccess(false);
      setVerifyNotice(null);
      setSecondsLeft(900);
      setUtrInput('');
      setShowQrCode(false); // keep QR hidden by default on open
      loadQrData();

      // Rapid initial auto-check after 1.5s
      const initialTimer = setTimeout(() => {
        checkPaymentStatus(false);
      }, 1500);

      // Continuous 3-second auto-polling for quickest detection
      pollIntervalRef.current = setInterval(() => {
        checkPaymentStatus(false);
      }, 3000);

      // Immediate auto-check whenever user switches back from UPI app
      const handleReturnToPage = () => {
        if (document.visibilityState === 'visible') {
          checkPaymentStatus(false);
        }
      };
      document.addEventListener('visibilitychange', handleReturnToPage);
      window.addEventListener('focus', handleReturnToPage);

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

      return () => {
        clearTimeout(initialTimer);
        if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
        if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
        document.removeEventListener('visibilitychange', handleReturnToPage);
        window.removeEventListener('focus', handleReturnToPage);
      };
    }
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

      // Refresh payment parameters for updated amount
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

      // Refresh payment parameters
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

  // Extract query parameters for direct app intent URLs
  const upiQueryString = upiUri.includes('?') ? upiUri.slice(upiUri.indexOf('?') + 1) : '';

  // Direct app redirection URLs with locked amount (am & mam)
  const phonePeIntentUrl = upiQueryString ? `phonepe://pay?${upiQueryString}` : upiUri;
  const gpayIntentUrl = upiQueryString ? `gpay://upi/pay?${upiQueryString}` : upiUri;
  const paytmIntentUrl = upiQueryString ? `paytmmp://pay?${upiQueryString}` : upiUri;
  const bhimIntentUrl = upiQueryString ? `bhim://pay?${upiQueryString}` : upiUri;
  const universalUpiUrl = upiUri || '#';

  // Handle direct app click
  const handleUpiAppClick = (appName: string) => {
    toast(`Opening ${appName}... Please complete payment and return here.`, {
      icon: '⚡',
      duration: 3500
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-lg bg-white rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden border border-slate-200/80 my-auto transition-all animate-in fade-in zoom-in-95 duration-150">
        
        {/* =========================================================================
            PROFESSIONAL GATEWAY HEADER
            ========================================================================= */}
        <div className="bg-[#0b1329] text-white px-4 sm:px-6 py-4 sm:py-5 border-b border-slate-800">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/95 p-1.5 flex items-center justify-center flex-shrink-0 shadow-sm">
                <img
                  src="/logo.png"
                  alt="Ek Duje Ke Liye Logo"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest truncate">
                    Ek Duje Ke Liye
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400 bg-emerald-950/80 border border-emerald-700/50 px-1.5 py-0.2 rounded-full flex-shrink-0">
                    <ShieldCheckIcon className="w-3 h-3" />
                    Verified
                  </span>
                </div>
                <div className="text-sm sm:text-lg font-bold text-white tracking-tight leading-tight truncate">
                  UPI Instant Payment Gateway
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full text-slate-400 hover:text-white hover:bg-slate-800/80 flex items-center justify-center transition-colors cursor-pointer flex-shrink-0"
              title="Close payment window"
            >
              <CloseIcon className="w-5 h-5" />
            </button>
          </div>

          {/* Attendee Booking Strip */}
          <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-300 flex-wrap gap-2">
            <div className="truncate max-w-[190px] sm:max-w-[250px]">
              <span className="text-slate-400 font-normal">Couple: </span>
              <span className="font-semibold text-white truncate">{coupleName}</span>
            </div>

            <div className="flex items-center gap-1.5 flex-shrink-0">
              {zoneName && (
                <span className="bg-slate-800 text-slate-300 px-2 py-0.5 rounded text-[11px] font-medium border border-slate-700">
                  {zoneName} {gate ? `(${gate})` : ''}
                </span>
              )}
              <button
                type="button"
                onClick={() => copyToClipboard(inquiryId, 'inquiryId')}
                className="inline-flex items-center gap-1 font-mono bg-slate-800/90 hover:bg-slate-700/90 px-2 py-0.5 rounded text-[11px] font-semibold text-slate-200 border border-slate-700 transition-colors cursor-pointer"
                title="Click to copy registration ID"
              >
                <span>{inquiryId}</span>
                <CopyIcon className="w-3 h-3 text-slate-400" />
              </button>
            </div>
          </div>
        </div>

        {/* =========================================================================
            PAYABLE AMOUNT & LIVE SESSION TIMER STRIP
            ========================================================================= */}
        <div className="bg-slate-50/90 px-4 sm:px-6 py-3 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
              Total Payable Amount (Fixed)
            </span>
            <div className="flex items-baseline gap-2 mt-0.5 flex-wrap">
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                ₹{amount}
              </span>
              {appliedPromo && (
                <span className="text-xs text-slate-400 line-through font-medium">
                  ₹{originalPrice}
                </span>
              )}
              {appliedPromo && (
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 border border-emerald-300 px-1.5 py-0.5 rounded">
                  ₹{appliedPromo.discountAmount} OFF
                </span>
              )}
            </div>
          </div>

          <div className="text-right flex-shrink-0">
            <span className="text-[10px] font-medium text-slate-500 uppercase tracking-wider block">
              Expires In
            </span>
            <div className="inline-flex items-center gap-1.5 font-mono font-bold text-xs bg-white px-2.5 py-1 rounded-md border border-slate-200 text-slate-800 shadow-2xs mt-0.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>{formatTimer(secondsLeft)}</span>
            </div>
          </div>
        </div>

        {/* =========================================================================
            MODAL BODY CONTENT
            ========================================================================= */}
        <div className="p-4 sm:p-6 space-y-4 max-h-[72vh] overflow-y-auto">
          {isPaidSuccess ? (
            /* SUCCESS VIEW */
            <div className="text-center py-8 space-y-4 animate-in fade-in zoom-in-95 duration-200">
              <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 border-2 border-emerald-300 flex items-center justify-center mx-auto shadow-sm">
                <CheckIcon className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h3 className="text-xl font-bold text-slate-900">
                  Payment Confirmed!
                </h3>
                <p className="text-xs text-slate-600 max-w-sm mx-auto font-medium leading-relaxed">
                  Your couple registration has been approved. Your official digital pass is ready for venue entry.
                </p>
              </div>
              <div className="inline-flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-xl text-xs font-semibold shadow-sm">
                <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Redirecting to Digital Pass...</span>
              </div>
            </div>
          ) : (
            <>
              {/* SECTION: 1-TAP UPI APP SELECTION (PRIMARY VIEW) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                    Select UPI App to Pay Directly
                  </span>
                  <span className="text-[11px] text-slate-400 font-medium hidden sm:inline">
                    Locked Amount • Instant 1-Click
                  </span>
                </div>

                {loadingQr ? (
                  <div className="p-6 text-center space-y-2 bg-slate-50 border border-slate-200 rounded-2xl">
                    <div className="w-6 h-6 border-2 border-slate-900 border-t-transparent rounded-full animate-spin mx-auto" />
                    <p className="text-xs font-semibold text-slate-700">
                      Initializing Secure Payment Links...
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5">
                    
                    {/* 1. PhonePe Option */}
                    <a
                      href={phonePeIntentUrl}
                      onClick={() => handleUpiAppClick('PhonePe')}
                      className="group flex items-center justify-between p-3 sm:p-3.5 rounded-xl border border-slate-200 bg-white hover:bg-purple-50/50 hover:border-purple-300 hover:shadow-sm transition-all cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 pr-2">
                        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-purple-50 flex items-center justify-center flex-shrink-0 border border-purple-100 group-hover:scale-105 transition-transform">
                          <PhonePeIcon className="w-5 h-5 sm:w-6 sm:h-6" />
                        </div>
                        <div className="text-left min-w-0">
                          <div className="text-sm font-bold text-slate-900 group-hover:text-purple-950 flex items-center gap-1.5 truncate">
                            <span>PhonePe</span>
                            <span className="text-[10px] font-semibold bg-purple-100 text-purple-800 px-1.5 py-0.2 rounded flex-shrink-0">Fast</span>
                          </div>
                          <div className="text-[11px] text-slate-500 font-medium truncate">
                            Pay directly via PhonePe app
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 text-xs font-bold text-purple-700 bg-purple-50 group-hover:bg-purple-600 group-hover:text-white px-2.5 sm:px-3 py-1.5 rounded-lg border border-purple-200 group-hover:border-purple-600 transition-colors flex-shrink-0 whitespace-nowrap">
                        <span>Pay ₹{amount}</span>
                        <ChevronRightIcon className="w-3.5 h-3.5" />
                      </div>
                    </a>

                    {/* 2. Google Pay Option */}
                    <a
                      href={gpayIntentUrl}
                      onClick={() => handleUpiAppClick('Google Pay')}
                      className="group flex items-center justify-between p-3 sm:p-3.5 rounded-xl border border-slate-200 bg-white hover:bg-blue-50/50 hover:border-blue-300 hover:shadow-sm transition-all cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 pr-2">
                        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-blue-50 flex items-center justify-center flex-shrink-0 border border-blue-100 group-hover:scale-105 transition-transform">
                          <GooglePayIcon className="w-5 h-5 sm:w-6 sm:h-6" />
                        </div>
                        <div className="text-left min-w-0">
                          <div className="text-sm font-bold text-slate-900 group-hover:text-blue-950 flex items-center gap-1.5 truncate">
                            <span>Google Pay</span>
                            <span className="text-[10px] font-semibold bg-blue-100 text-blue-800 px-1.5 py-0.2 rounded flex-shrink-0">Popular</span>
                          </div>
                          <div className="text-[11px] text-slate-500 font-medium truncate">
                            Fast &amp; secure checkout with GPay
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 text-xs font-bold text-blue-700 bg-blue-50 group-hover:bg-blue-600 group-hover:text-white px-2.5 sm:px-3 py-1.5 rounded-lg border border-blue-200 group-hover:border-blue-600 transition-colors flex-shrink-0 whitespace-nowrap">
                        <span>Pay ₹{amount}</span>
                        <ChevronRightIcon className="w-3.5 h-3.5" />
                      </div>
                    </a>

                    {/* 3. Paytm Option */}
                    <a
                      href={paytmIntentUrl}
                      onClick={() => handleUpiAppClick('Paytm')}
                      className="group flex items-center justify-between p-3 sm:p-3.5 rounded-xl border border-slate-200 bg-white hover:bg-sky-50/50 hover:border-sky-300 hover:shadow-sm transition-all cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 pr-2">
                        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-sky-50 flex items-center justify-center flex-shrink-0 border border-sky-100 group-hover:scale-105 transition-transform">
                          <PaytmIcon className="w-5 h-5 sm:w-6 sm:h-6" />
                        </div>
                        <div className="text-left min-w-0">
                          <div className="text-sm font-bold text-slate-900 group-hover:text-sky-950 truncate">
                            Paytm UPI
                          </div>
                          <div className="text-[11px] text-slate-500 font-medium truncate">
                            Pay via Paytm app or UPI wallet
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 text-xs font-bold text-sky-800 bg-sky-50 group-hover:bg-sky-600 group-hover:text-white px-2.5 sm:px-3 py-1.5 rounded-lg border border-sky-200 group-hover:border-sky-600 transition-colors flex-shrink-0 whitespace-nowrap">
                        <span>Pay ₹{amount}</span>
                        <ChevronRightIcon className="w-3.5 h-3.5" />
                      </div>
                    </a>

                    {/* 4. BHIM UPI Option */}
                    <a
                      href={bhimIntentUrl}
                      onClick={() => handleUpiAppClick('BHIM UPI')}
                      className="group flex items-center justify-between p-3 sm:p-3.5 rounded-xl border border-slate-200 bg-white hover:bg-emerald-50/50 hover:border-emerald-300 hover:shadow-sm transition-all cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 pr-2">
                        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-50 flex items-center justify-center flex-shrink-0 border border-emerald-100 group-hover:scale-105 transition-transform">
                          <BhimIcon className="w-5 h-5 sm:w-6 sm:h-6" />
                        </div>
                        <div className="text-left min-w-0">
                          <div className="text-sm font-bold text-slate-900 group-hover:text-emerald-950 truncate">
                            BHIM UPI
                          </div>
                          <div className="text-[11px] text-slate-500 font-medium truncate">
                            Official NPCI Government UPI App
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 text-xs font-bold text-emerald-800 bg-emerald-50 group-hover:bg-emerald-700 group-hover:text-white px-2.5 sm:px-3 py-1.5 rounded-lg border border-emerald-200 group-hover:border-emerald-700 transition-colors flex-shrink-0 whitespace-nowrap">
                        <span>Pay ₹{amount}</span>
                        <ChevronRightIcon className="w-3.5 h-3.5" />
                      </div>
                    </a>

                    {/* 5. Universal / Any Other UPI App */}
                    <a
                      href={universalUpiUrl}
                      onClick={() => handleUpiAppClick('UPI App')}
                      className="group flex items-center justify-between p-3 sm:p-3.5 rounded-xl border border-slate-300 bg-slate-50/60 hover:bg-slate-900 hover:border-slate-900 hover:text-white transition-all cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 pr-2">
                        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-slate-200 flex items-center justify-center flex-shrink-0 border border-slate-300 group-hover:bg-slate-800 group-hover:border-slate-700 group-hover:scale-105 transition-all">
                          <UniversalUpiIcon className="w-5 h-5 sm:w-6 sm:h-6" />
                        </div>
                        <div className="text-left min-w-0">
                          <div className="text-sm font-bold text-slate-900 group-hover:text-white truncate">
                            Any Other UPI App
                          </div>
                          <div className="text-[11px] text-slate-500 group-hover:text-slate-300 font-medium truncate">
                            Cred, Amazon Pay, WhatsApp, or any app
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 text-xs font-bold text-slate-800 bg-white group-hover:bg-white/20 group-hover:text-white px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-200 group-hover:border-white/30 transition-colors flex-shrink-0 whitespace-nowrap">
                        <span>Choose App</span>
                        <ChevronRightIcon className="w-3.5 h-3.5" />
                      </div>
                    </a>
                  </div>
                )}
              </div>

              {/* SECTION: EXPANDABLE QR CODE (HIDDEN BY DEFAULT) */}
              <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white">
                <button
                  type="button"
                  onClick={() => setShowQrCode((prev) => !prev)}
                  className="w-full px-3.5 sm:px-4 py-3 bg-slate-50 hover:bg-slate-100 flex items-center justify-between text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0 pr-2 text-left">
                    <QrScanIcon className="w-4 h-4 text-slate-600 flex-shrink-0" />
                    <span className="truncate">
                      {showQrCode
                        ? 'Hide QR Code'
                        : 'Prefer to scan QR on another phone/desktop?'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-[11px] font-bold text-slate-500 flex-shrink-0">
                    <span>{showQrCode ? 'Close' : 'Show QR'}</span>
                    <ChevronDownIcon
                      className={`w-4 h-4 transition-transform duration-200 ${
                        showQrCode ? 'rotate-180' : ''
                      }`}
                    />
                  </div>
                </button>

                {showQrCode && (
                  <div className="p-4 sm:p-5 text-center space-y-3 bg-white border-t border-slate-200 animate-in fade-in duration-200">
                    <div className="inline-block bg-white p-3 rounded-2xl border-2 border-slate-200 shadow-sm text-center mx-auto">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={qrImageUrl || qrDataUrl || '/images/oct25_payment_qr.jpeg?v=2'}
                        alt="Official Vishvas Equitas UPI QR Code"
                        className="w-[180px] sm:w-[200px] h-auto max-h-[240px] rounded-xl mx-auto block object-contain shadow-2xs"
                      />
                      <div className="text-xs font-bold text-slate-800 mt-2 tracking-wide">
                        {merchantName}
                      </div>
                      <div className="text-[11px] text-slate-500 font-medium">
                        Equitas Small Finance Bank • Fixed: ₹{amount}
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 font-medium px-2">
                      Open Google Pay, PhonePe, Paytm, or BHIM on your phone and scan this QR code to pay fixed <b>₹{amount}</b>.
                    </p>

                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 flex items-center justify-between gap-2 max-w-sm mx-auto text-xs">
                      <div className="truncate text-left min-w-0 pr-2">
                        <span className="text-[10px] text-slate-500 font-medium uppercase block">Merchant UPI ID</span>
                        <span className="font-mono font-bold text-slate-800 text-xs truncate block">{vpa}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(vpa, 'vpa')}
                        className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-md text-[11px] font-medium transition-colors cursor-pointer flex-shrink-0"
                      >
                        {copiedField === 'vpa' ? 'Copied' : 'Copy VPA'}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* SECTION: PROMO CODE */}
              <div className="border border-slate-200 rounded-2xl p-3.5 bg-white space-y-2">
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Promo / Coupon Code
                </div>

                {appliedPromo ? (
                  <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 text-xs">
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
                      className="text-xs font-semibold text-rose-600 hover:text-rose-800 underline cursor-pointer"
                    >
                      {promoLoading ? '...' : 'Remove'}
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleApplyPromo} className="flex gap-2 w-full">
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                      placeholder="Enter coupon code"
                      className="flex-1 min-w-0 px-3 py-1.5 text-xs font-mono font-semibold uppercase bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-slate-800 focus:ring-1 focus:ring-slate-800 text-slate-900"
                    />
                    <button
                      type="submit"
                      disabled={promoLoading || !promoInput.trim()}
                      className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer whitespace-nowrap flex-shrink-0"
                    >
                      {promoLoading ? 'Checking...' : 'Apply'}
                    </button>
                  </form>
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

              {/* SECTION: LIVE AUTO-DETECTION STATUS & MANUAL CHECK */}
              <div className="space-y-2.5 pt-1">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 sm:gap-3 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping flex-shrink-0" />
                    <div className="min-w-0">
                      <span className="font-bold text-slate-900 block leading-tight">
                        Live Payment Sync Active
                      </span>
                      <span className="text-[11px] text-slate-500 leading-tight block">
                        System automatically unlocks your pass as soon as payment is confirmed.
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => checkPaymentStatus(true)}
                    disabled={verifying}
                    className="w-full sm:w-auto px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg text-xs font-bold text-slate-800 shadow-2xs transition-colors cursor-pointer flex-shrink-0 text-center"
                  >
                    {verifying ? 'Checking...' : 'Check Status'}
                  </button>
                </div>

                {verifyNotice && (
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs text-center font-medium leading-relaxed">
                    {verifyNotice}
                  </div>
                )}

                {/* 12-DIGIT UTR SECTION (RESPONSIVE & MOBILE-SAFE: NO BOUNDARY OVERFLOW) */}
                <div className="border border-emerald-300/80 bg-emerald-50/50 rounded-2xl p-3 sm:p-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between flex-wrap gap-1.5 text-slate-800">
                    <span className="font-bold text-slate-900 text-xs sm:text-sm flex items-center gap-1.5">
                      <span>⚡ Already Paid? Enter 12-Digit UTR to get Pass:</span>
                    </span>
                    <span className="text-[10px] font-mono font-bold bg-emerald-200 text-emerald-900 px-2 py-0.5 rounded-full flex-shrink-0">
                      Instant Approval
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-snug">
                    પેમેન્ટ કર્યા પછી Google Pay / PhonePe / Paytm એપની રસીદમાંથી 12-અંકનો <b>UTR / UPI Ref No.</b> અહીં દાખલ કરો:
                  </p>
                  
                  {/* FORM: On mobile, input and button cleanly stack vertically; on tablet/desktop, side-by-side */}
                  <form onSubmit={handleVerifyWithUtr} className="flex flex-col sm:flex-row gap-2 w-full">
                    <input
                      type="text"
                      maxLength={18}
                      value={utrInput}
                      onChange={(e) => setUtrInput(e.target.value.trim())}
                      placeholder="e.g. 626315339547"
                      className="w-full sm:flex-1 min-w-0 px-3 py-2 text-xs font-mono font-bold bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900 text-slate-900 shadow-2xs"
                    />
                    <button
                      type="submit"
                      disabled={verifyingUtr || !utrInput.trim()}
                      className="w-full sm:w-auto px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer text-center justify-center flex items-center shadow-2xs flex-shrink-0"
                    >
                      {verifyingUtr ? 'Verifying...' : 'Confirm & Get Pass →'}
                    </button>
                  </form>
                </div>
              </div>

              {/* SECTION: SECURITY BADGES & ALTERNATIVE METHOD */}
              <div className="pt-2 border-t border-slate-200 flex flex-col items-center gap-1.5 text-center">
                <div className="flex items-center gap-2 text-[11px] text-slate-400 font-medium flex-wrap justify-center">
                  <span className="inline-flex items-center gap-1">
                    <LockIcon className="w-3 h-3 text-slate-400" />
                    256-Bit Encrypted
                  </span>
                  <span>•</span>
                  <span>NPCI Certified UPI</span>
                  <span>•</span>
                  <span>100% Safe Checkout</span>
                </div>

                {onFallbackRazorpay && (
                  <button
                    type="button"
                    onClick={onFallbackRazorpay}
                    className="text-xs text-slate-600 hover:text-slate-900 font-medium underline transition-colors cursor-pointer mt-1"
                  >
                    Need Debit / Credit Card or NetBanking? Pay via Razorpay instead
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
