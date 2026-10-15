'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { authApi } from '@/services/authApi';
import toast from 'react-hot-toast';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTarget = searchParams.get('redirect') || '/dashboard';
  const initialPurpose = searchParams.get('purpose') || 'ATTENDEE_LOGIN';

  const [loginMethod, setLoginMethod] = useState<'email' | 'whatsapp' | 'google'>('email');
  const [purpose, setPurpose] = useState<string>(initialPurpose);
  const [email, setEmail] = useState('');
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

  // Google GSI Client Setup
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
          callback: handleGoogleCredentialResponse,
          auto_select: false
        });
        google.accounts.id.renderButton(
          document.getElementById('googleSignInContainer'),
          { theme: 'outline', size: 'large', width: 340, shape: 'pill' }
        );
      }
    };
    document.body.appendChild(script);

    return () => {
      if (document.body.contains(script)) {
        document.body.removeChild(script);
      }
    };
  }, []);

  const handleGoogleCredentialResponse = async (response: any) => {
    if (!response.credential) return;
    try {
      setIsLoading(true);
      const res = await authApi.googleLogin(response.credential);
      if (res.success) {
        toast.success(`Welcome back, ${res.user.name || 'Attendee'}!`);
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
        toast.error(res.error || 'Google login failed.');
      }
    } catch (err: any) {
      toast.error(err.message || 'Google sign-in error.');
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
        toast.success(res.message || 'Verification code sent!');
        setTimeout(() => otpInputRefs.current[0]?.focus(), 100);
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
    <div className="min-h-screen flex flex-col justify-center items-center py-12 px-4 sm:px-6 lg:px-8 bg-slate-50/50 font-sans text-slate-900">
      {/* Header Branding */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center z-10">
        <Link href="/" className="inline-block group mb-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-100 border border-slate-200 shadow-xs group-hover:bg-slate-200/70 transition-colors">
            <span className="w-2 h-2 rounded-full bg-slate-900" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Ek Duje Ke Liye
            </span>
          </div>
        </Link>
        <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 font-serif">
          Attendee Login
        </h2>
        <p className="mt-1.5 text-xs sm:text-sm text-slate-600">
          Enter your Email or WhatsApp to view your event passes.
        </p>
      </div>

      {/* Main Login Card */}
      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md z-10">
        <div className="bg-white py-6 sm:py-8 px-4 sm:px-10 shadow-xl shadow-slate-200/50 rounded-3xl border border-slate-200">

          {/* Method Tabs */}
          <div className="flex rounded-2xl bg-slate-100 p-1 mb-6 border border-slate-200">
            <button
              type="button"
              onClick={() => { setLoginMethod('email'); setOtpStep(false); }}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                loginMethod === 'email'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <span>Email ID</span>
            </button>
            <button
              type="button"
              onClick={() => { setLoginMethod('whatsapp'); setOtpStep(false); }}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                loginMethod === 'whatsapp'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <span>WhatsApp</span>
            </button>
            <button
              type="button"
              onClick={() => { setLoginMethod('google'); setOtpStep(false); }}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                loginMethod === 'google'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              <span>Google</span>
            </button>
          </div>

          {/* ========================================================= */}
          {/* METHOD 1: EMAIL ID LOGIN */}
          {/* ========================================================= */}
          {loginMethod === 'email' && (
            <div>
              {!otpStep ? (
                <form onSubmit={handleSendOtp} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                      Registered Email Address
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="block w-full px-4 py-3.5 bg-slate-50/70 border border-slate-300 rounded-2xl text-slate-900 text-base font-semibold placeholder:text-slate-400 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900 transition-all"
                      autoFocus
                    />
                    <p className="mt-2 text-[11px] text-slate-500">
                      A 6-digit login verification code will be sent to your email inbox.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading || !email.includes('@')}
                    className="w-full flex justify-center items-center py-3.5 px-4 bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm uppercase tracking-wider rounded-2xl shadow-md disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-[0.99] cursor-pointer"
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
                      'Get Verification Code'
                    )}
                  </button>
                </form>
              ) : (
                <div className="space-y-5 animate-fade-in">
                  <div className="text-center">
                    <span className="inline-block p-3 rounded-2xl bg-rose-50 text-rose-600 mb-2 border border-rose-100">
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                    </span>
                    <h3 className="text-lg font-extrabold text-stone-900">
                      Enter Verification Code
                    </h3>
                    <p className="text-xs text-stone-600 mt-1">
                      Sent to: <strong className="text-stone-900">{email}</strong>
                    </p>
                    <button
                      type="button"
                      onClick={() => { setOtpStep(false); setOtp(['', '', '', '', '', '']); }}
                      className="text-[11px] font-bold text-rose-600 hover:text-rose-700 underline mt-0.5 cursor-pointer"
                    >
                      Change Email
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
                        className="w-9 sm:w-11 md:w-12 h-12 sm:h-14 text-center text-lg sm:text-xl font-bold bg-stone-50 border border-stone-300 rounded-xl sm:rounded-2xl text-stone-900 focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-600 transition-all"
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleVerifyCode()}
                    disabled={isLoading || otp.join('').length !== 6}
                    className="w-full flex justify-center items-center py-3.5 px-4 bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm uppercase tracking-wider rounded-2xl shadow-md disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-[0.99] cursor-pointer"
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

                  {/* Resend Cooldown */}
                  <div className="text-center">
                    {resendCooldown > 0 ? (
                      <p className="text-xs text-slate-500">
                        Resend code in <strong className="text-slate-800">{resendCooldown}s</strong>
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSendOtp()}
                        className="text-xs font-bold text-slate-900 hover:text-slate-700 underline cursor-pointer"
                      >
                        Resend Code to Email
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ========================================================= */}
          {/* METHOD 2: WHATSAPP OTP LOGIN */}
          {/* ========================================================= */}
          {loginMethod === 'whatsapp' && (
            <div>
              <div className="mb-4 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-700 leading-snug">
                <strong>WhatsApp Notice:</strong> If OTP is delayed, you can switch to the <strong>Email ID</strong> or <strong>Google</strong> tab above.
              </div>
              {!otpStep ? (
                <form onSubmit={handleSendOtp} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                      Registered Mobile Number
                    </label>
                    <div className="relative rounded-2xl shadow-xs">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                        <span className="text-slate-500 font-bold text-sm bg-slate-100 px-2 py-1 rounded-lg border border-slate-200">
                          🇮🇳 +91
                        </span>
                      </div>
                      <input
                        type="tel"
                        maxLength={10}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                        placeholder="Enter 10-digit mobile number"
                        className="block w-full pl-24 pr-4 py-3.5 bg-slate-50/70 border border-slate-300 rounded-2xl text-slate-900 text-base font-semibold placeholder:text-slate-400 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900 transition-all"
                        autoFocus
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading || cleanIndianPhone(phone).length !== 10}
                    className="w-full flex justify-center items-center py-3.5 px-4 bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm uppercase tracking-wider rounded-2xl shadow-md disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-[0.99] cursor-pointer"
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
                      'Get Verification Code'
                    )}
                  </button>
                </form>
              ) : (
                <div className="space-y-5 animate-fade-in">
                  <div className="text-center">
                    <h3 className="text-lg font-extrabold text-slate-900">
                      Enter Verification Code
                    </h3>
                    <p className="text-xs text-slate-600 mt-1">
                      Sent to WhatsApp: <strong className="text-slate-900">+91 {cleanIndianPhone(phone)}</strong>
                    </p>
                    <button
                      type="button"
                      onClick={() => { setOtpStep(false); setOtp(['', '', '', '', '', '']); }}
                      className="text-[11px] font-bold text-slate-600 hover:text-slate-900 underline mt-0.5 cursor-pointer"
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
                        className="w-9 sm:w-11 md:w-12 h-12 sm:h-14 text-center text-lg sm:text-xl font-bold bg-slate-50 border border-slate-300 rounded-xl sm:rounded-2xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900 transition-all"
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleVerifyCode()}
                    disabled={isLoading || otp.join('').length !== 6}
                    className="w-full flex justify-center items-center py-3.5 px-4 bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm uppercase tracking-wider rounded-2xl shadow-md disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-[0.99] cursor-pointer"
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
                      <p className="text-xs text-slate-500">
                        Resend code in <strong className="text-slate-800">{resendCooldown}s</strong>
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSendOtp()}
                        className="text-xs font-bold text-slate-900 hover:text-slate-700 underline cursor-pointer"
                      >
                        Resend Code
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ========================================================= */}
          {/* METHOD 3: GOOGLE SIGN-IN */}
          {/* ========================================================= */}
          {loginMethod === 'google' && (
            <div className="space-y-4 text-center py-4 animate-fade-in">
              <p className="text-xs text-slate-600">
                Sign in with the Google Account you used during event registration.
              </p>

              <div id="googleSignInContainer" className="flex justify-center min-h-[44px]" />
            </div>
          )}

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
