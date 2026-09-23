'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import QRCode from 'qrcode';
import toast from 'react-hot-toast';
import { API_BASE_URL } from '../../../config';

/* =========================================================================
   CLEAN UI SVG ICONS (NO AI ICONS)
   ========================================================================= */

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
  const [vpa, setVpa] = useState<string>('Q240427916@ybl');
  const [merchantName, setMerchantName] = useState<string>('SEVEN HEAVEN SUPER MART');
  const [qrImageUrl, setQrImageUrl] = useState<string | null>(null);
  const [zoneName, setZoneName] = useState<string>(initialZoneName || '');
  const [gate, setGate] = useState<string>(initialGate || '');

  // UI State: Default mode adapts to device (phone = 1-Tap apps, desktop = Dynamic QR)
  const [paymentMode, setPaymentMode] = useState<'qr' | 'apps'>('apps');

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

  // Helper: Strictly locks amount in UPI URI:
  // 1. Removes mam entirely: in Google Pay, mam means "Minimum Amount" which unlocks user editing!
  // 2. Sets am=formattedAmount.
  // 3. Ensures tr (Transaction Reference) is present and set to inquiryId.
  // 4. Sets mode=02 (dynamic checkout) instead of mode=01 (static P2P transfer).
  const lockUpiAmountUri = useCallback((rawUri: string, targetAmount: number) => {
    if (!rawUri) return '';
    const formattedAmount = Number(targetAmount).toFixed(2);
    let result = rawUri;

    // Remove any mam parameter so Google Pay and PhonePe do not treat amount as open/editable
    result = result.replace(/[?&]mam=[^&]*/g, '');

    // 1. Ensure am is accurately set with fixed 2 decimal places
    if (result.includes('am=')) {
      result = result.replace(/am=[^&]*/, `am=${formattedAmount}`);
    } else {
      result += (result.includes('?') ? '&' : '?') + `am=${formattedAmount}`;
    }

    // 2. Ensure mode=02 (dynamic merchant checkout) which instructs UPI apps to freeze amount and note
    if (result.includes('mode=01')) {
      result = result.replace('mode=01', 'mode=02');
    } else if (!result.includes('mode=')) {
      result += `&mode=02`;
    }

    // 3. Ensure tr (transaction reference) is strictly set to inquiryId
    if (inquiryId && !result.includes('tr=')) {
      result += `&tr=${encodeURIComponent(inquiryId)}`;
    }

    // 4. Ensure tn (transaction note) is strictly set to inquiryId
    if (inquiryId && !result.includes('tn=')) {
      result += `&tn=${encodeURIComponent(inquiryId)}`;
    }

    // 5. Ensure cu=INR is present
    if (!result.includes('cu=')) {
      result += `&cu=INR`;
    }

    // 6. Ensure mc=5411 (supermarket/grocery category)
    if (!result.includes('mc=')) {
      result += `&mc=5411`;
    }

    // 7. Ensure purpose=00 (standard transaction)
    if (!result.includes('purpose=')) {
      result += `&purpose=00`;
    }

    return result;
  }, [inquiryId]);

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

  const isPaidSuccessRef = useRef<boolean>(isPaidSuccess);
  isPaidSuccessRef.current = isPaidSuccess;

  const utrInputRef = useRef<string>(utrInput);
  utrInputRef.current = utrInput;

  // 2. Verification Function (Silent or Manual, with optional UTR)
  const checkPaymentStatus = useCallback(
    async (isManual = false, overrideUtr?: string) => {
      if (!inquiryId || isPaidSuccessRef.current) return;
      try {
        if (isManual) setVerifying(true);
        const utrToSend = overrideUtr || (isManual && utrInputRef.current.trim() ? utrInputRef.current.trim() : undefined);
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
          isPaidSuccessRef.current = true;
          if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
          if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
          toast.success('Payment confirmed successfully!');
          setTimeout(() => {
            onPaymentSuccess();
            // Automatically navigate directly to attendee's digital pass
            window.location.href = `/pass/${encodeURIComponent(inquiryId)}`;
          }, 1200);
        } else if (isManual) {
          const errMsg =
            data.error ||
            data.message ||
            (utrToSend
              ? 'UTR verification could not locate transaction yet. Please double check the 12 digits or try again in a few seconds.'
              : 'Payment not detected yet. If debited, please wait a moment or enter your 12-digit UTR below.');
          setVerifyNotice(errMsg);
          if (data.error) {
            toast.error(data.error);
          } else if (utrToSend) {
            toast(errMsg, { icon: 'ℹ️' });
          }
        }
      } catch (err: any) {
        if (isManual) {
          const errMsg = err?.message || 'Error verifying payment. Please try again.';
          setVerifyNotice(errMsg);
          toast.error(errMsg);
        }
      } finally {
        if (isManual) setVerifying(false);
      }
    },
    [inquiryId, onPaymentSuccess]
  );

  const checkPaymentStatusRef = useRef(checkPaymentStatus);
  checkPaymentStatusRef.current = checkPaymentStatus;

  const loadQrDataRef = useRef(loadQrData);
  loadQrDataRef.current = loadQrData;

  // 3. Mount / Unmount lifecycle: Instant auto-check on focus + 3-second rapid polling
  // Depends strictly on [isOpen, inquiryId] so typing in UTR never resets the modal or wipes the input
  useEffect(() => {
    if (isOpen && inquiryId) {
      setIsPaidSuccess(false);
      isPaidSuccessRef.current = false;
      setVerifyNotice(null);
      setSecondsLeft(900);
      setUtrInput('');

      // Auto-detect client device:
      // Mobile smartphones prefer 1-Tap UPI Apps (PhonePe, GPay, etc.)
      // Desktop / laptop browsers prefer scanning the Dynamic QR code with their mobile phone
      const isMobile = typeof window !== 'undefined' && (
        window.innerWidth < 768 ||
        /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent || '')
      );
      setPaymentMode(isMobile ? 'apps' : 'qr');
      loadQrDataRef.current();

      // Rapid initial auto-check after 1.5s
      const initialTimer = setTimeout(() => {
        checkPaymentStatusRef.current(false);
      }, 1500);

      // Continuous 3-second auto-polling for quickest detection
      pollIntervalRef.current = setInterval(() => {
        checkPaymentStatusRef.current(false);
      }, 3000);

      // Immediate auto-check whenever user switches back from UPI app
      const handleReturnToPage = () => {
        if (document.visibilityState === 'visible') {
          checkPaymentStatusRef.current(false);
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
  }, [isOpen, inquiryId]);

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
    let cleanUtr = utrInput.trim().replace(/^(UPI|UTR|REF|NO|TXN|ID|#|:|-|\s)+/i, '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    const digitMatch = cleanUtr.match(/\d{10,22}/);
    if (digitMatch) cleanUtr = digitMatch[0];

    if (!cleanUtr || cleanUtr.length < 8) {
      toast.error('Please enter the 12-digit UTR / UPI reference number from your payment receipt.');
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

  const isAndroid = typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent || '');

  // Direct app redirection URLs with strictly locked amount (am only, tr transaction reference, mode=02 dynamic checkout)
  const phonePeIntentUrl = upiQueryString
    ? isAndroid
      ? `intent://pay?${upiQueryString}#Intent;scheme=upi;package=com.phonepe.app;end`
      : `phonepe://pay?${upiQueryString}`
    : upiUri;

  const gpayIntentUrl = upiQueryString
    ? isAndroid
      ? `intent://pay?${upiQueryString}#Intent;scheme=upi;package=com.google.android.apps.nbu.paisa.user;end`
      : `gpay://upi/pay?${upiQueryString}`
    : upiUri;

  const paytmIntentUrl = upiQueryString
    ? isAndroid
      ? `intent://pay?${upiQueryString}#Intent;scheme=upi;package=net.one97.paytm;end`
      : `paytmmp://pay?${upiQueryString}`
    : upiUri;

  const bhimIntentUrl = upiQueryString
    ? isAndroid
      ? `intent://pay?${upiQueryString}#Intent;scheme=upi;package=in.org.npci.upiapp;end`
      : `bhim://pay?${upiQueryString}`
    : upiUri;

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
            PROFESSIONAL PHONEPE GATEWAY HEADER
            ========================================================================= */}
        <div className="bg-[#5f259f] text-white px-4 sm:px-6 py-4 sm:py-5 border-b border-purple-800">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white p-1.5 flex items-center justify-center flex-shrink-0 shadow-md">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/payment-icons/phonepe-icon.svg"
                  alt="Official PhonePe Logo"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] font-bold text-purple-200 uppercase tracking-widest truncate">
                    PhonePe Verified Merchant
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-300 bg-emerald-950/80 border border-emerald-500/50 px-1.5 py-0.2 rounded-full flex-shrink-0">
                    <ShieldCheckIcon className="w-3 h-3" />
                    Verified
                  </span>
                </div>
                <div className="text-sm sm:text-base font-bold text-white tracking-tight leading-tight truncate">
                  {merchantName || 'SEVEN HEAVEN SUPER MART'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full text-purple-200 hover:text-white hover:bg-purple-800/80 flex items-center justify-center transition-colors cursor-pointer flex-shrink-0"
              title="Close payment window"
            >
              <CloseIcon className="w-5 h-5" />
            </button>
          </div>

          {/* Attendee Booking Strip */}
          <div className="mt-3 pt-3 border-t border-purple-700/80 flex items-center justify-between text-xs text-purple-100 flex-wrap gap-2">
            <div className="truncate max-w-[190px] sm:max-w-[250px]">
              <span className="text-purple-200 font-normal">Couple: </span>
              <span className="font-semibold text-white truncate">{coupleName}</span>
            </div>

            <div className="flex items-center gap-1.5 flex-shrink-0">
              {zoneName && (
                <span className="bg-purple-800/90 text-purple-100 px-2 py-0.5 rounded text-[11px] font-medium border border-purple-600">
                  {zoneName} {gate ? `(${gate})` : ''}
                </span>
              )}
              <button
                type="button"
                onClick={() => copyToClipboard(inquiryId, 'inquiryId')}
                className="inline-flex items-center gap-1 font-mono bg-purple-800/90 hover:bg-purple-700 px-2 py-0.5 rounded text-[11px] font-semibold text-purple-100 border border-purple-600 transition-colors cursor-pointer"
                title="Click to copy registration ID"
              >
                <span>{inquiryId}</span>
                <CopyIcon className="w-3 h-3 text-purple-300" />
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
            ACCEPTED OFFICIAL APPS STRIP
            ========================================================================= */}
        <div className="bg-white px-4 sm:px-6 py-2 border-b border-slate-200 flex items-center justify-between gap-2 text-xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            Official Apps:
          </span>
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="w-5 h-5 flex items-center justify-center" title="Official PhonePe">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/payment-icons/phonepe-icon.svg" alt="PhonePe" className="w-full h-full object-contain" />
            </div>
            <div className="w-5 h-5 flex items-center justify-center" title="Official Google Pay">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/payment-icons/google-pay-icon.svg" alt="Google Pay" className="w-full h-full object-contain" />
            </div>
            <div className="h-3.5 w-auto flex items-center justify-center" title="Official Paytm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/payment-icons/paytm.svg" alt="Paytm" className="h-full w-auto object-contain" />
            </div>
            <div className="h-3 w-auto flex items-center justify-center" title="Official BHIM">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/payment-icons/bhim.svg" alt="BHIM" className="h-full w-auto object-contain" />
            </div>
            <div className="h-3.5 w-auto flex items-center justify-center" title="Official NPCI UPI">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/payment-icons/upi.svg" alt="UPI" className="h-full w-auto object-contain" />
            </div>
          </div>
        </div>

        {/* =========================================================================
            MODAL BODY CONTENT
            ========================================================================= */}
        <div className="p-4 sm:p-6 space-y-4 max-h-[70vh] overflow-y-auto">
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
              {/* PAYMENT MODE SELECTOR (1-TAP UPI APPS vs DYNAMIC QR) */}
              <div className="flex rounded-xl bg-slate-100 p-1 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setPaymentMode('apps')}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    paymentMode === 'apps'
                      ? 'bg-[#5f259f] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>⚡</span>
                  <span>1-Tap UPI Apps</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMode('qr')}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    paymentMode === 'qr'
                      ? 'bg-[#5f259f] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <QrScanIcon className="w-4 h-4" />
                  <span>Scan Dynamic QR</span>
                </button>
              </div>

              {/* TAB 1: SCAN DYNAMIC QR (DYNAMICALLY GENERATED, LOCKED AMOUNT & NOTE) */}
              {paymentMode === 'qr' && (
                <div className="p-4 sm:p-5 text-center space-y-3 bg-white border border-purple-200 rounded-2xl shadow-xs animate-in fade-in duration-200">
                  <div className="inline-block bg-white p-3.5 sm:p-4 rounded-2xl border-2 border-purple-300 shadow-md text-center mx-auto transition-all">
                    {loadingQr || !qrDataUrl ? (
                      <div className="w-[200px] h-[200px] sm:w-[220px] sm:h-[220px] rounded-xl bg-purple-50/50 border border-dashed border-purple-200 flex flex-col items-center justify-center gap-2.5 mx-auto">
                        <div className="w-7 h-7 border-2 border-purple-600 border-t-transparent rounded-full animate-spin" />
                        <span className="text-[11px] font-semibold text-purple-700">Generating Dynamic QR...</span>
                      </div>
                    ) : (
                      <div className="relative mx-auto inline-block">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={qrDataUrl}
                          alt={`Dynamic UPI QR Code for ₹${amount} - ${merchantName}`}
                          className="w-[200px] sm:w-[230px] h-auto rounded-xl mx-auto block object-contain shadow-2xs"
                          loading="eager"
                        />
                        {/* Center PhonePe Verified Badge */}
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <div className="w-8 h-8 rounded-lg bg-white p-1 shadow-md border border-purple-200 flex items-center justify-center">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src="/images/payment-icons/phonepe-icon.svg" alt="PhonePe" className="w-full h-full object-contain" />
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="text-sm font-extrabold text-slate-900 mt-2.5 tracking-wide">
                      {merchantName}
                    </div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-purple-800 bg-purple-100 border border-purple-300 px-2.5 py-0.5 rounded-full mt-1">
                      <LockIcon className="w-3 h-3 text-purple-700" />
                      <span>Fixed Amount: ₹{amount} (Locked)</span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 font-medium mt-1">
                      Inquiry ID: <span className="font-bold text-slate-800">{inquiryId}</span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 font-medium px-2 max-w-sm mx-auto leading-relaxed">
                    Scan this dynamic QR code with <b>PhonePe, Google Pay, Paytm, BHIM</b>, or any banking UPI app. The payment amount (<b>₹{amount}</b>) and booking reference (<b>{inquiryId}</b>) are strictly locked.
                  </p>

                  <div className="bg-purple-50/70 border border-purple-200 rounded-xl p-2.5 flex items-center justify-between gap-2 max-w-sm mx-auto text-xs">
                    <div className="truncate text-left min-w-0 pr-2">
                      <span className="text-[10px] text-purple-700 font-semibold uppercase block">Verified Merchant UPI ID</span>
                      <span className="font-mono font-bold text-purple-950 text-xs truncate block">{vpa}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(vpa, 'vpa')}
                      className="px-2.5 py-1 bg-white hover:bg-purple-100 border border-purple-300 text-purple-900 rounded-md text-[11px] font-bold transition-colors cursor-pointer flex-shrink-0 shadow-2xs"
                    >
                      {copiedField === 'vpa' ? 'Copied!' : 'Copy UPI ID'}
                    </button>
                  </div>

                  {/* Switch to Apps Link */}
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setPaymentMode('apps')}
                      className="text-xs font-bold text-purple-700 hover:text-purple-900 underline flex items-center justify-center gap-1 mx-auto cursor-pointer"
                    >
                      <span>⚡ Paying from this phone? Tap here to pay with PhonePe/GPay app</span>
                      <ChevronRightIcon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 2: 1-TAP UPI APP SELECTION */}
              {paymentMode === 'apps' && (
                <div className="space-y-2.5 animate-in fade-in duration-200">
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
                      
                      {/* 1. Official PhonePe Option */}
                      <a
                        href={phonePeIntentUrl}
                        onClick={() => handleUpiAppClick('PhonePe')}
                        className="group flex items-center justify-between p-3 sm:p-3.5 rounded-xl border border-slate-200 bg-white hover:bg-purple-50/50 hover:border-purple-300 hover:shadow-sm transition-all cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 pr-2">
                          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-purple-50 flex items-center justify-center flex-shrink-0 border border-purple-100 group-hover:scale-105 transition-transform overflow-hidden p-1 shadow-2xs">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src="/images/payment-icons/phonepe-icon.svg"
                              alt="Official PhonePe Logo"
                              className="w-full h-full object-contain"
                            />
                          </div>
                          <div className="text-left min-w-0">
                            <div className="text-sm font-bold text-slate-900 group-hover:text-purple-950 flex items-center gap-1.5 truncate">
                              <span>PhonePe</span>
                              <span className="text-[10px] font-semibold bg-purple-100 text-purple-800 px-1.5 py-0.2 rounded flex-shrink-0">Official</span>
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

                      {/* 2. Official Google Pay Option */}
                      <a
                        href={gpayIntentUrl}
                        onClick={() => handleUpiAppClick('Google Pay')}
                        className="group flex items-center justify-between p-3 sm:p-3.5 rounded-xl border border-slate-200 bg-white hover:bg-blue-50/50 hover:border-blue-300 hover:shadow-sm transition-all cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 pr-2">
                          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white flex items-center justify-center flex-shrink-0 border border-slate-200 group-hover:scale-105 transition-transform overflow-hidden p-1 shadow-2xs">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src="/images/payment-icons/google-pay-icon.svg"
                              alt="Official Google Pay Logo"
                              className="w-full h-full object-contain"
                            />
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

                      {/* 3. Official Paytm Option */}
                      <a
                        href={paytmIntentUrl}
                        onClick={() => handleUpiAppClick('Paytm')}
                        className="group flex items-center justify-between p-3 sm:p-3.5 rounded-xl border border-slate-200 bg-white hover:bg-sky-50/50 hover:border-sky-300 hover:shadow-sm transition-all cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 pr-2">
                          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white flex items-center justify-center flex-shrink-0 border border-slate-200 group-hover:scale-105 transition-transform overflow-hidden p-1 shadow-2xs">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src="/images/payment-icons/paytm-icon.svg"
                              alt="Official Paytm Logo"
                              className="w-full h-full object-contain"
                            />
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

                      {/* 4. Official BHIM UPI Option */}
                      <a
                        href={bhimIntentUrl}
                        onClick={() => handleUpiAppClick('BHIM UPI')}
                        className="group flex items-center justify-between p-3 sm:p-3.5 rounded-xl border border-slate-200 bg-white hover:bg-emerald-50/50 hover:border-emerald-300 hover:shadow-sm transition-all cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 pr-2">
                          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white flex items-center justify-center flex-shrink-0 border border-slate-200 group-hover:scale-105 transition-transform overflow-hidden p-1 shadow-2xs">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src="/images/payment-icons/bhim-icon.svg"
                              alt="Official BHIM UPI Logo"
                              className="w-full h-full object-contain"
                            />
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

                      {/* 5. Official Universal / Any Other UPI App */}
                      <a
                        href={universalUpiUrl}
                        onClick={() => handleUpiAppClick('UPI App')}
                        className="group flex items-center justify-between p-3 sm:p-3.5 rounded-xl border border-slate-300 bg-slate-50/60 hover:bg-slate-900 hover:border-slate-900 hover:text-white transition-all cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 pr-2">
                          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white flex items-center justify-center flex-shrink-0 border border-slate-300 group-hover:bg-white group-hover:scale-105 transition-all overflow-hidden p-1.5 shadow-2xs">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src="/images/payment-icons/upi.svg"
                              alt="Official NPCI UPI Logo"
                              className="w-full h-full object-contain"
                            />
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

                  {/* Switch to QR Link */}
                  <div className="pt-1 text-center">
                    <button
                      type="button"
                      onClick={() => setPaymentMode('qr')}
                      className="text-xs font-bold text-purple-700 hover:text-purple-900 underline flex items-center justify-center gap-1 mx-auto cursor-pointer"
                    >
                      <QrScanIcon className="w-3.5 h-3.5" />
                      <span>Prefer to scan Dynamic QR on another phone/desktop?</span>
                    </button>
                  </div>
                </div>
              )}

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
                      maxLength={24}
                      value={utrInput}
                      onChange={(e) => {
                        const val = e.target.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
                        setUtrInput(val);
                      }}
                      onPaste={(e) => {
                        e.preventDefault();
                        const pasted = e.clipboardData.getData('text');
                        let cleaned = pasted.trim().replace(/^(UPI|UTR|REF|NO|TXN|ID|#|:|-|\s)+/i, '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
                        const match = cleaned.match(/\d{10,22}/);
                        setUtrInput(match ? match[0] : cleaned.slice(0, 22));
                      }}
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
