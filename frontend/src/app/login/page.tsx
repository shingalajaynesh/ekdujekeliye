'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { authApi } from '@/services/authApi';
import { ClerkAuthEmbed } from '@/components/auth/ClerkAuthEmbed';
import toast from 'react-hot-toast';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTarget = searchParams.get('redirect') || '/dashboard';
  const initialPurpose = searchParams.get('purpose') || 'ATTENDEE_LOGIN';

  const hasClerkKey = typeof window !== 'undefined' ? Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) : true;
  const [loginMethod, setLoginMethod] = useState<'whatsapp' | 'clerk'>('whatsapp');
  const [purpose, setPurpose] = useState<string>(initialPurpose);
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [otpStep, setOtpStep] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const isVerifyingRef = useRef(false);

  // Check if already logged in
  useEffect(() => {
    const existingToken = authApi.getStoredToken();
    if (existingToken) {
      authApi.getMe()
        .then((res) => {
          if (res.authenticated) {
            router.replace(redirectTarget);
          }
        })
        .catch(() => { });
    }
  }, [router, redirectTarget]);

  // Resend Countdown Timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const cleanIndianPhone = (raw: string) => {
    const digits = raw.replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
    if (digits.length > 10) return digits.slice(-10);
    return digits;
  };

  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    const cleanNumber = cleanIndianPhone(phone);
    if (cleanNumber.length !== 10 || !/^[6-9]\d{9}$/.test(cleanNumber)) {
      toast.error('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    try {
      setIsLoading(true);
      const res = await authApi.sendOtp(cleanNumber, purpose);

      if (res.success) {
        setOtpStep(true);
        setResendCooldown(45);
        toast.success(res.message || 'Verification code sent to your WhatsApp!');
        setTimeout(() => otpInputRefs.current[0]?.focus(), 100);
      } else {
        toast.error(res.error || 'Failed to send WhatsApp verification code.');
      }
    } catch (err: any) {
      toast.error(err.message || 'Network error sending verification code.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOtpChange = (index: number, val: string) => {
    if (!/^\d*$/.test(val)) return;
    const newOtp = [...otp];
    newOtp[index] = val.slice(-1);
    setOtp(newOtp);

    // Auto-focus next input
    if (val && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }

    // Auto-submit when all 6 digits entered
    const fullCode = newOtp.join('');
    if (fullCode.length === 6 && !newOtp.includes('') && !isLoading && !isVerifyingRef.current) {
      handleVerifyCode(fullCode);
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    if (isLoading || isVerifyingRef.current) return;
    const pasteData = e.clipboardData.getData('text').trim();
    if (/^\d{6}$/.test(pasteData)) {
      const digits = pasteData.split('');
      setOtp(digits);
      otpInputRefs.current[5]?.focus();
      handleVerifyCode(pasteData);
    }
  };

  const handleVerifyCode = async (codeToVerify?: string) => {
    if (isLoading || isVerifyingRef.current) return;
    const code = codeToVerify || otp.join('');
    if (code.length !== 6) {
      toast.error('Please enter all 6 digits of the verification code.');
      return;
    }

    const cleanNumber = cleanIndianPhone(phone);
    try {
      isVerifyingRef.current = true;
      setIsLoading(true);
      const res = await authApi.verifyOtp(cleanNumber, code, purpose);

      if (res.success) {
        toast.success(res.user?.location ? `Welcome back, ${res.user.name}! (${res.user.location})` : `Welcome back, ${res.user.name}!`);
        if (res.role === 'STAFF' && redirectTarget === '/dashboard') {
          router.replace('/0703/karna');
        } else if (res.role === 'SUPER_ADMIN' && redirectTarget === '/dashboard') {
          router.replace('/1177/krishna');
        } else if (res.role === 'EVENT_ADMIN' && redirectTarget === '/dashboard') {
          router.replace('/0703/vidura');
        } else {
          router.replace(redirectTarget);
        }
      } else {
        toast.error(res.error || 'Invalid verification code.');
      }
    } catch (err: any) {
      toast.error(err.message || 'Verification failed. Please check the code.');
    } finally {
      setIsLoading(false);
      isVerifyingRef.current = false;
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center items-center py-12 px-4 sm:px-6 lg:px-8 bg-gradient-to-br from-rose-50/50 via-white to-amber-50/40 relative overflow-hidden font-sans">
      {/* Decorative background glows */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-rose-200/40 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-amber-200/40 rounded-full blur-3xl pointer-events-none" />

      {/* Brand Header */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center z-10">
        <Link href="/" className="inline-flex items-center gap-3 group mb-4">
          <img
            src="/logo.png"
            alt="Ek Duje Ke Liye"
            className="h-14 w-auto object-contain transition-transform group-hover:scale-105 drop-shadow-xs"
          />
        </Link>
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-stone-900 uppercase">
          Ek Duje Ke Liye
        </h1>
        <p className="mt-1 text-xs uppercase tracking-widest text-rose-700 font-bold">
          Attendee Pass & Event Dashboard
        </p>
      </div>

      {/* Main Login Card */}
      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md z-10">
        <div className="bg-white/90 backdrop-blur-xl py-6 sm:py-8 px-4 sm:px-10 shadow-2xl shadow-rose-900/10 rounded-3xl border border-stone-200/80">

          {/* Method Tabs */}
          <div className="flex rounded-2xl bg-stone-100/90 p-1 mb-6 border border-stone-200/60">
            <button
              type="button"
              onClick={() => { setLoginMethod('whatsapp'); setOtpStep(false); }}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                loginMethod === 'whatsapp'
                  ? 'bg-white text-emerald-700 shadow-sm'
                  : 'text-stone-500 hover:text-stone-900'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>WhatsApp OTP</span>
            </button>
            <button
              type="button"
              onClick={() => setLoginMethod('clerk')}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                loginMethod === 'clerk'
                  ? 'bg-white text-rose-700 shadow-sm'
                  : 'text-stone-500 hover:text-stone-900'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
              <span>Email / Clerk</span>
            </button>
          </div>

          {/* ========================================================= */}
          {/* METHOD 1: WHATSAPP OTP LOGIN */}
          {/* ========================================================= */}
          {loginMethod === 'whatsapp' && (
            <div>
              {!otpStep ? (
                /* Step 1: Phone Input */
                <form onSubmit={handleSendOtp} className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-bold uppercase tracking-wider text-stone-700">
                        {(redirectTarget.includes('/pass/') || redirectTarget.includes('/invitation/'))
                          ? 'Mobile Number'
                          : 'Registered Mobile Number'}
                      </label>
                      {(redirectTarget.includes('/pass/') || redirectTarget.includes('/invitation/')) ? (
                        <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md font-semibold">
                          Any Mobile Number (Couple, Family or Guest)
                        </span>
                      ) : (
                        <span className="text-[10px] text-stone-500 font-semibold">
                          Husband, Wife or Booking Phone
                        </span>
                      )}
                    </div>
                    <div className="relative rounded-2xl shadow-xs">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                        <span className="text-stone-500 font-bold text-sm bg-stone-100 px-2 py-1 rounded-lg border border-stone-200/80">
                          🇮🇳 +91
                        </span>
                      </div>
                      <input
                        type="tel"
                        maxLength={10}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                        placeholder="Enter 10-digit WhatsApp number"
                        className="block w-full pl-24 pr-4 py-3.5 bg-stone-50/50 border border-stone-300 rounded-2xl text-stone-900 text-base font-semibold placeholder:text-stone-400 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-600 transition-all"
                        autoFocus
                      />
                    </div>
                    <p className="mt-2 text-[11px] text-stone-500 flex items-center gap-1.5">
                      <svg className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.299.045-.677.063-1.092-.069-.252-.08-.575-.187-.988-.365-1.739-.751-2.874-2.502-2.961-2.617-.087-.116-.708-.94-.708-1.793s.448-1.273.607-1.446c.159-.173.346-.217.462-.217l.332.006c.106.005.249-.04.39.299.144.347.491 1.2.534 1.288.043.087.072.188.014.304-.058.116-.087.188-.173.289l-.26.304c-.087.086-.177.181-.076.355.101.173.449.741.964 1.201.662.591 1.221.774 1.394.861.174.086.275.072.376-.043.101-.116.433-.506.549-.68.116-.173.231-.145.39-.087s1.011.477 1.184.564.289.13.332.202c.044.072.044.419-.1.824z" />
                      </svg>
                      A 6-digit login OTP will be sent directly to your WhatsApp.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading || cleanIndianPhone(phone).length !== 10}
                    className="w-full flex justify-center items-center py-3.5 px-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-sm uppercase tracking-wider rounded-2xl shadow-lg shadow-emerald-600/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
                  >
                    {isLoading ? (
                      <span className="inline-flex items-center gap-2">
                        <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                        </svg>
                        Sending WhatsApp OTP...
                      </span>
                    ) : (
                      'Get Verification Code'
                    )}
                  </button>
                </form>
              ) : (
                /* Step 2: OTP Verification */
                <div className="space-y-5 animate-fade-in">
                  <div className="text-center">
                    <span className="inline-block p-3 rounded-2xl bg-emerald-50 text-emerald-600 mb-2 border border-emerald-100">
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
                      </svg>
                    </span>
                    <h3 className="text-lg font-extrabold text-stone-900">
                      Enter Verification Code
                    </h3>
                    <p className="text-xs text-stone-600 mt-1">
                      Sent to WhatsApp: <strong className="text-stone-900">+91 {cleanIndianPhone(phone)}</strong>
                    </p>
                    <button
                      type="button"
                      onClick={() => { setOtpStep(false); setOtp(['', '', '', '', '', '']); }}
                      className="text-[11px] font-bold text-rose-600 hover:text-rose-700 underline mt-0.5 cursor-pointer"
                    >
                      Change Number
                    </button>
                  </div>

                  {/* 6-Digit OTP Inputs */}
                  <div className="flex justify-between gap-1.5 sm:gap-3" onPaste={handlePaste}>
                    {otp.map((digit, idx) => (
                      <input
                        key={idx}
                        ref={(el) => { otpInputRefs.current[idx] = el; }}
                        type="tel"
                        maxLength={1}
                        value={digit}
                        onChange={(e) => handleOtpChange(idx, e.target.value)}
                        onKeyDown={(e) => handleKeyDown(idx, e)}
                        className="w-9 sm:w-11 md:w-12 h-12 sm:h-14 text-center text-lg sm:text-xl font-bold bg-stone-50 border border-stone-300 rounded-xl sm:rounded-2xl text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600 transition-all"
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleVerifyCode()}
                    disabled={isLoading || otp.join('').length !== 6}
                    className="w-full flex justify-center items-center py-3.5 px-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-sm uppercase tracking-wider rounded-2xl shadow-lg shadow-emerald-600/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
                  >
                    {isLoading ? (
                      <span className="inline-flex items-center gap-2">
                        <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                        </svg>
                        Verifying...
                      </span>
                    ) : (
                      'Verify & View Passes'
                    )}
                  </button>

                  <div className="text-center">
                    {resendCooldown > 0 ? (
                      <p className="text-xs text-stone-500">
                        Resend code in <strong className="text-stone-700">{resendCooldown}s</strong>
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSendOtp()}
                        className="text-xs font-bold text-emerald-700 hover:text-emerald-800 underline cursor-pointer"
                      >
                        Resend OTP via WhatsApp
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ========================================================= */}
          {/* METHOD 2: CLERK AUTHENTICATION (EMAIL, GOOGLE, SOCIAL) */}
          {/* ========================================================= */}
          {loginMethod === 'clerk' && (
            <div className="space-y-4">
              <ClerkAuthEmbed redirectTarget={redirectTarget} />
            </div>
          )}

          {/* 21-Day Session Benefit Badge */}
          <div className="mt-8 pt-6 border-t border-stone-200/80 text-center">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-stone-100 text-stone-600 text-[11px] font-semibold border border-stone-200/60">
              <svg className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
              <span>21-Day Active Gate Pass Session</span>
            </div>
            <p className="text-[10px] text-stone-400 mt-2">
              Stay logged in on this browser for 21 days for quick gate check-in.
            </p>
          </div>

        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-stone-50">
        <div className="animate-spin h-8 w-8 border-4 border-rose-600 border-t-transparent rounded-full" />
      </div>
    }>
      <LoginContent />
    </Suspense>
  );
}
