'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { authApi } from '@/services/authApi';
import toast from 'react-hot-toast';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTarget = searchParams.get('redirect') || '/dashboard';
  const initialPurpose = searchParams.get('purpose') || 'ATTENDEE_LOGIN';

  const [loginMethod, setLoginMethod] = useState<'whatsapp' | 'email'>('whatsapp');
  const [purpose, setPurpose] = useState<string>(initialPurpose);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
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
          if (res.authenticated && res.user) {
            const userRole = res.user.role;
            if (userRole === 'SUPER_ADMIN' && redirectTarget === '/dashboard') {
              router.replace('/1177/krishna');
            } else if (userRole === 'EVENT_ADMIN' && redirectTarget === '/dashboard') {
              router.replace('/0703/vidura');
            } else if (userRole === 'STAFF' && redirectTarget === '/dashboard') {
              router.replace('/0703/karna');
            } else {
              router.replace(redirectTarget);
            }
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

  // Google GSI Sign-In Client Setup
  useEffect(() => {
    const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!googleClientId || typeof window === 'undefined') return;

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => {
      const google = (window as unknown as { google?: { accounts?: { id?: { initialize: (cfg: unknown) => void; renderButton: (el: HTMLElement | null, opt: unknown) => void } } } }).google;
      if (google?.accounts?.id) {
        google.accounts.id.initialize({
          client_id: googleClientId,
          callback: handleGoogleResponse,
          auto_select: false
        });
        const container = document.getElementById('googleUniversalSignInContainer');
        if (container) {
          google.accounts.id.renderButton(
            container,
            { theme: 'outline', size: 'large', width: 320, shape: 'pill' }
          );
        }
      }
    };
    document.body.appendChild(script);

    return () => {
      if (document.body.contains(script)) {
        document.body.removeChild(script);
      }
    };
  }, []);

  const handleGoogleResponse = async (response: any) => {
    if (!response.credential) return;
    try {
      setIsLoading(true);
      const res = await authApi.googleLogin(response.credential);
      if (res.success && res.token) {
        toast.success(`Welcome back, ${res.user?.name || 'Attendee'}!`);
        if (res.role === 'SUPER_ADMIN' && redirectTarget === '/dashboard') {
          router.replace('/1177/krishna');
        } else if (res.role === 'EVENT_ADMIN' && redirectTarget === '/dashboard') {
          router.replace('/0703/vidura');
        } else if (res.role === 'STAFF' && redirectTarget === '/dashboard') {
          router.replace('/0703/karna');
        } else {
          router.replace(redirectTarget);
        }
      } else {
        toast.error(res.error || 'Google sign-in failed.');
      }
    } catch (err: any) {
      toast.error(err.message || 'Error processing Google sign-in.');
    } finally {
      setIsLoading(false);
    }
  };

  const cleanIndianPhone = (raw: string) => {
    const digits = raw.replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
    if (digits.length > 10) return digits.slice(-10);
    return digits;
  };

  const currentIdentifier = loginMethod === 'email' ? email.trim().toLowerCase() : cleanIndianPhone(phone);

  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    if (loginMethod === 'email') {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        toast.error('Please enter a valid email address.');
        return;
      }
    } else {
      const cleanNumber = cleanIndianPhone(phone);
      if (cleanNumber.length !== 10 || !/^[6-9]\d{9}$/.test(cleanNumber)) {
        toast.error('Please enter a valid 10-digit Indian mobile number.');
        return;
      }
    }

    try {
      setIsLoading(true);
      const res = await authApi.sendOtp(currentIdentifier, purpose);

      if (res.success) {
        setOtpStep(true);
        setResendCooldown(45);
        toast.success(res.message || (loginMethod === 'email' ? 'Verification code sent to your email!' : 'Verification code sent to your WhatsApp!'));
        setTimeout(() => otpInputRefs.current[0]?.focus(), 150);
      } else {
        toast.error(res.error || 'Failed to send verification code.');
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

    try {
      isVerifyingRef.current = true;
      setIsLoading(true);
      const res = await authApi.verifyOtp(currentIdentifier, code, purpose);

      if (res.success) {
        toast.success(res.user?.location ? `Welcome back, ${res.user.name}! (${res.user.location})` : `Welcome back, ${res.user.name}!`);
        if (res.role === 'SUPER_ADMIN' && redirectTarget === '/dashboard') {
          router.replace('/1177/krishna');
        } else if (res.role === 'EVENT_ADMIN' && redirectTarget === '/dashboard') {
          router.replace('/0703/vidura');
        } else if (res.role === 'STAFF' && redirectTarget === '/dashboard') {
          router.replace('/0703/karna');
        } else {
          router.replace(redirectTarget);
        }
      } else {
        toast.error(res.error || 'Invalid verification code.');
      }
    } catch (err: any) {
      toast.error(err.message || 'Error verifying code.');
    } finally {
      setIsLoading(false);
      isVerifyingRef.current = false;
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-slate-900 flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden select-none">
      {/* Background Ambience */}
      <div className="absolute top-[-10%] left-1/2 -translate-x-1/2 w-[600px] h-[350px] bg-gradient-to-b from-rose-200/40 via-amber-100/30 to-transparent rounded-full blur-3xl pointer-events-none" />

      {/* Header Logo */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md z-10 text-center space-y-2">
        <Link href="/" className="inline-flex items-center gap-2.5 group">
          <Image src="/logo.png" alt="Ek Duje Ke Liye Logo" width={44} height={44} className="h-11 w-auto object-contain transition-transform group-hover:scale-105" />
          <span className="font-black text-slate-900 text-lg tracking-tight">
            Ek Duje Ke Liye
          </span>
        </Link>
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
          Attendee & Staff Access
        </h2>
        <p className="text-xs text-stone-600 font-medium max-w-xs mx-auto">
          Access your digital gate passes, invitations, and check-in desk.
        </p>
      </div>

      {/* Main Login Card */}
      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md z-10">
        <div className="bg-white/95 backdrop-blur-xl py-6 sm:py-8 px-4 sm:px-10 shadow-2xl shadow-rose-900/10 rounded-3xl border border-stone-200/80">

          {/* Method Tabs */}
          <div className="flex rounded-2xl bg-stone-100/90 p-1 mb-6 border border-stone-200/60">
            <button
              type="button"
              onClick={() => { setLoginMethod('whatsapp'); setOtpStep(false); setOtp(['', '', '', '', '', '']); }}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                loginMethod === 'whatsapp'
                  ? 'bg-white text-emerald-700 shadow-sm'
                  : 'text-stone-500 hover:text-stone-900'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>WhatsApp Mobile</span>
            </button>
            <button
              type="button"
              onClick={() => { setLoginMethod('email'); setOtpStep(false); setOtp(['', '', '', '', '', '']); }}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                loginMethod === 'email'
                  ? 'bg-white text-rose-700 shadow-sm'
                  : 'text-stone-500 hover:text-stone-900'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-rose-600" />
              <span>Email & Google</span>
            </button>
          </div>

          {/* ========================================================= */}
          {/* METHOD 1: WHATSAPP MOBILE OTP */}
          {/* ========================================================= */}
          {loginMethod === 'whatsapp' && (
            <div>
              {!otpStep ? (
                /* Step 1: Phone Input */
                <form onSubmit={handleSendOtp} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-stone-700 mb-1.5">
                      {(redirectTarget.includes('/pass/') || redirectTarget.includes('/invitation/'))
                        ? 'Mobile Number'
                        : 'Registered Mobile Number'}
                    </label>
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
                        placeholder="Enter 10-digit mobile number"
                        className="block w-full pl-24 pr-4 py-3.5 bg-stone-50/50 border border-stone-300 rounded-2xl text-stone-900 text-base font-semibold placeholder:text-stone-400 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-600 transition-all font-mono"
                        autoFocus
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading || cleanIndianPhone(phone).length !== 10}
                    className="w-full flex justify-center items-center py-3.5 px-4 text-white font-bold text-sm uppercase tracking-wider rounded-2xl shadow-lg bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 shadow-emerald-600/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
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
                      'Send WhatsApp Code'
                    )}
                  </button>
                </form>
              ) : (
                /* Step 2: 6-Digit OTP Verification */
                <div className="space-y-5">
                  <div className="text-center space-y-1">
                    <p className="text-xs font-bold text-stone-800">
                      Enter the 6-digit WhatsApp code sent to:
                    </p>
                    <p className="text-xs font-mono font-black text-emerald-700">
                      +91 {cleanIndianPhone(phone)}
                    </p>
                  </div>

                  <div className="flex justify-between gap-1.5 sm:gap-2.5" onPaste={handlePaste}>
                    {otp.map((digit, idx) => (
                      <input
                        key={idx}
                        ref={(el) => { otpInputRefs.current[idx] = el; }}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={digit}
                        onChange={(e) => handleOtpChange(idx, e.target.value)}
                        onKeyDown={(e) => handleKeyDown(idx, e)}
                        className="w-10 sm:w-12 h-12 sm:h-14 text-center text-lg sm:text-xl font-mono font-black bg-stone-50 border border-stone-300 focus:bg-white focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/30 rounded-2xl outline-none transition-all text-stone-900"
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

                  <div className="flex items-center justify-between pt-2 text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => { setOtpStep(false); setOtp(['', '', '', '', '', '']); }}
                      className="text-stone-500 hover:text-rose-700 transition-colors cursor-pointer"
                    >
                      ← Change phone number
                    </button>
                    <button
                      type="button"
                      disabled={resendCooldown > 0 || isLoading}
                      onClick={() => handleSendOtp()}
                      className="text-emerald-700 hover:text-emerald-900 disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ========================================================= */}
          {/* METHOD 2: NATIVE EMAIL OTP & GOOGLE SIGN-IN */}
          {/* ========================================================= */}
          {loginMethod === 'email' && (
            <div>
              {!otpStep ? (
                <form onSubmit={handleSendOtp} className="space-y-4">
                  {/* Google Sign-in Container */}
                  <div id="googleUniversalSignInContainer" className="flex justify-center empty:hidden pb-1" />

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-stone-700 mb-1.5">
                      Email Address
                    </label>
                    <div className="relative rounded-2xl shadow-xs">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                        <svg className="w-5 h-5 text-stone-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207" />
                        </svg>
                      </div>
                      <input
                        type="email"
                        required
                        autoFocus
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="e.g. name@example.com"
                        className="block w-full pl-11 pr-4 py-3.5 bg-stone-50/50 border border-stone-300 rounded-2xl text-stone-900 text-sm font-semibold placeholder:text-stone-400 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-600 transition-all"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading || !email.trim().includes('@')}
                    className="w-full flex justify-center items-center py-3.5 px-4 text-white font-bold text-sm uppercase tracking-wider rounded-2xl shadow-lg bg-gradient-to-r from-rose-700 via-rose-800 to-rose-900 hover:from-rose-800 hover:to-rose-950 shadow-rose-900/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
                  >
                    {isLoading ? (
                      <span className="inline-flex items-center gap-2">
                        <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                        </svg>
                        Sending Verification Code...
                      </span>
                    ) : (
                      'Send Verification Code'
                    )}
                  </button>
                </form>
              ) : (
                <div className="space-y-5">
                  <div className="text-center space-y-1">
                    <p className="text-xs font-bold text-stone-800">
                      Enter the 6-digit code sent to:
                    </p>
                    <p className="text-xs font-mono font-black text-rose-800">
                      {email.trim().toLowerCase()}
                    </p>
                  </div>

                  <div className="flex justify-between gap-1.5 sm:gap-2.5" onPaste={handlePaste}>
                    {otp.map((digit, idx) => (
                      <input
                        key={idx}
                        ref={(el) => { otpInputRefs.current[idx] = el; }}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={digit}
                        onChange={(e) => handleOtpChange(idx, e.target.value)}
                        onKeyDown={(e) => handleKeyDown(idx, e)}
                        className="w-10 sm:w-12 h-12 sm:h-14 text-center text-lg sm:text-xl font-mono font-black bg-stone-50 border border-stone-300 focus:bg-white focus:border-rose-600 focus:ring-2 focus:ring-rose-500/30 rounded-2xl outline-none transition-all text-stone-900"
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleVerifyCode()}
                    disabled={isLoading || otp.join('').length !== 6}
                    className="w-full flex justify-center items-center py-3.5 px-4 text-white font-bold text-sm uppercase tracking-wider rounded-2xl shadow-lg bg-gradient-to-r from-rose-700 via-rose-800 to-rose-900 hover:from-rose-800 hover:to-rose-950 shadow-rose-900/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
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

                  <div className="flex items-center justify-between pt-2 text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => { setOtpStep(false); setOtp(['', '', '', '', '', '']); }}
                      className="text-stone-500 hover:text-rose-700 transition-colors cursor-pointer"
                    >
                      ← Change email
                    </button>
                    <button
                      type="button"
                      disabled={resendCooldown > 0 || isLoading}
                      onClick={() => handleSendOtp()}
                      className="text-rose-700 hover:text-rose-900 disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Code'}
                    </button>
                  </div>
                </div>
              )}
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
