'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { authApi } from '@/services/authApi';
import { InfoIcon } from '@/components/Icons';
import toast from 'react-hot-toast';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTarget = searchParams.get('redirect') || '/dashboard';
  const initialPurpose = searchParams.get('purpose') || 'ATTENDEE_LOGIN';

  // Primary methods: WhatsApp OTP or Email & Password (connected with Clerk)
  const [loginMethod, setLoginMethod] = useState<'whatsapp' | 'emailPassword'>('whatsapp');
  const [purpose] = useState<string>(initialPurpose);

  // Phone states (WhatsApp OTP)
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [otpStep, setOtpStep] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Email & Password states (Clerk)
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Common states
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleReady, setIsGoogleReady] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const isVerifyingRef = useRef(false);

  const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '538647570615-24o35isa98norlmpts21gju0f426tcal.apps.googleusercontent.com';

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
    if (typeof window === 'undefined') return;

    const setupGoogleGsi = () => {
      const google = (window as any).google;
      if (google?.accounts?.id) {
        try {
          google.accounts.id.initialize({
            client_id: GOOGLE_CLIENT_ID,
            callback: handleGoogleResponse,
            auto_select: false,
            cancel_on_tap_outside: true,
          });

          const container = document.getElementById('googleUniversalSignInContainer');
          if (container) {
            container.innerHTML = '';
            google.accounts.id.renderButton(container, {
              type: 'standard',
              theme: 'outline',
              size: 'large',
              text: 'continue_with',
              shape: 'pill',
              width: 320,
              logo_alignment: 'left',
            });
          }
          setIsGoogleReady(true);
        } catch (e) {
          console.warn('Google GSI initialization warning:', e);
        }
      }
    };

    if ((window as any).google?.accounts?.id) {
      setupGoogleGsi();
      return;
    }

    let script = document.querySelector('script[src="https://accounts.google.com/gsi/client"]') as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }

    script.addEventListener('load', setupGoogleGsi);
    return () => {
      script?.removeEventListener('load', setupGoogleGsi);
    };
  }, []);

  const handleGoogleSignInClick = () => {
    if (typeof window === 'undefined') return;
    const google = (window as any).google;
    if (google?.accounts?.id) {
      google.accounts.id.prompt((notification: any) => {
        if (notification.isNotDisplayed()) {
          toast('Please click the Google button above to proceed.', {
            icon: <InfoIcon className="w-4 h-4 text-rose-600" />
          });
        }
      });
    } else {
      setIsGoogleLoading(true);
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = () => {
        setIsGoogleLoading(false);
        const g = (window as any).google;
        if (g?.accounts?.id) {
          g.accounts.id.initialize({
            client_id: GOOGLE_CLIENT_ID,
            callback: handleGoogleResponse,
            auto_select: false,
          });
          const container = document.getElementById('googleUniversalSignInContainer');
          if (container) {
            container.innerHTML = '';
            g.accounts.id.renderButton(container, {
              type: 'standard',
              theme: 'outline',
              size: 'large',
              text: 'continue_with',
              shape: 'pill',
              width: 320,
              logo_alignment: 'left',
            });
          }
          setIsGoogleReady(true);
          g.accounts.id.prompt();
        }
      };
      script.onerror = () => {
        setIsGoogleLoading(false);
        toast.error('Google Sign-In is unavailable or blocked on this network. Please use WhatsApp OTP or Email login.');
      };
      document.head.appendChild(script);

      setTimeout(() => {
        setIsGoogleLoading(false);
      }, 4000);
    }
  };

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

  // WhatsApp OTP Send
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
        setTimeout(() => otpInputRefs.current[0]?.focus(), 150);
      } else {
        toast.error(res.error || 'Failed to send WhatsApp verification code.');
      }
    } catch (err: any) {
      toast.error(err.message || 'Network error sending verification code.');
    } finally {
      setIsLoading(false);
    }
  };

  // OTP inputs handling
  const handleOtpChange = (index: number, val: string) => {
    if (!/^\d*$/.test(val)) return;
    const newOtp = [...otp];
    newOtp[index] = val.slice(-1);
    setOtp(newOtp);

    if (val && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }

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

  // OTP Verification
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
      const cleanNumber = cleanIndianPhone(phone);
      const res = await authApi.verifyOtp(cleanNumber, code, purpose);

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

  // Email & Password Login (Connected with Clerk Backend)
  const handleEmailPasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      toast.error('Please enter a valid email address.');
      return;
    }
    if (!password) {
      toast.error('Please enter your account password.');
      return;
    }

    try {
      setIsLoading(true);
      const res = await authApi.emailPasswordLogin({ email: cleanEmail, password });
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
        toast.error(res.error || 'Authentication failed. Please verify your email and password.');
      }
    } catch (err: any) {
      toast.error(err.message || 'Error verifying credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-slate-900 flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden select-none font-sans">
      {/* Background Ambience */}
      <div className="absolute top-[-10%] left-1/2 -translate-x-1/2 w-[650px] h-[380px] bg-gradient-to-b from-rose-200/35 via-amber-100/25 to-transparent rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-[-10%] left-1/2 -translate-x-1/2 w-[550px] h-[300px] bg-gradient-to-t from-rose-100/30 via-transparent to-transparent rounded-full blur-2xl pointer-events-none" />

      {/* Header Logo */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md z-10 text-center space-y-2">
        <Link href="/" className="inline-flex items-center gap-2.5 group">
          <Image src="/logo.png" alt="Ek Duje Ke Liye Logo" width={44} height={44} style={{ width: 'auto' }} className="h-11 w-auto object-contain transition-transform group-hover:scale-105" />
          <span className="font-black text-slate-900 text-lg tracking-tight">
            Ek Duje Ke Liye
          </span>
        </Link>
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
          Attendee Pass Access
        </h2>
        <p className="text-xs text-stone-600 font-medium max-w-xs mx-auto">
          Access your digital gate passes and invitations.
        </p>
      </div>

      {/* Main Login Card */}
      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md z-10">
        <div className="bg-white/95 backdrop-blur-xl py-6 sm:py-8 px-4 sm:px-10 shadow-2xl shadow-rose-950/10 rounded-3xl border border-stone-200/80">

          {/* Clean 2-Way Channel Switcher */}
          <div className="flex rounded-2xl bg-stone-100/90 p-1 mb-6 border border-stone-200/60">
            <button
              type="button"
              onClick={() => { setLoginMethod('whatsapp'); setOtpStep(false); setOtp(['', '', '', '', '', '']); }}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                loginMethod === 'whatsapp'
                  ? 'bg-white text-emerald-800 shadow-sm border border-emerald-100/80 font-black'
                  : 'text-stone-500 hover:text-stone-900'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>WhatsApp Mobile</span>
            </button>
            <button
              type="button"
              onClick={() => { setLoginMethod('emailPassword'); }}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                loginMethod === 'emailPassword'
                  ? 'bg-white text-rose-800 shadow-sm border border-rose-100/80 font-black'
                  : 'text-stone-500 hover:text-stone-900'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-rose-600" />
              <span>Email & Password</span>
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
                        <span className="text-stone-600 font-bold text-sm bg-stone-100 px-2 py-1 rounded-lg border border-stone-200/80">
                          🇮🇳 +91
                        </span>
                      </div>
                      <input
                        type="tel"
                        maxLength={10}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                        placeholder="Enter 10-digit mobile number"
                        className="block w-full pl-24 pr-4 py-3.5 bg-stone-50/50 border border-stone-300 rounded-2xl text-stone-900 text-base font-semibold placeholder:text-stone-400 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition-all font-mono"
                        autoFocus
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading || cleanIndianPhone(phone).length !== 10}
                    className="w-full flex justify-center items-center py-3.5 px-4 text-white font-bold text-sm uppercase tracking-wider rounded-2xl shadow-lg bg-gradient-to-r from-emerald-600 via-emerald-700 to-teal-700 hover:from-emerald-700 hover:to-teal-800 shadow-emerald-700/25 disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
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
                      'Send WhatsApp Code →'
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
                    className="w-full flex justify-center items-center py-3.5 px-4 bg-gradient-to-r from-emerald-600 via-emerald-700 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white font-bold text-sm uppercase tracking-wider rounded-2xl shadow-lg shadow-emerald-700/25 disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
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
          {/* METHOD 2: EMAIL & PASSWORD (CONNECTED WITH CLERK) */}
          {/* ========================================================= */}
          {loginMethod === 'emailPassword' && (
            <form onSubmit={handleEmailPasswordLogin} className="space-y-4">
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
                    placeholder="name@example.com"
                    className="block w-full pl-11 pr-4 py-3.5 bg-stone-50/50 border border-stone-300 rounded-2xl text-stone-900 text-sm font-semibold placeholder:text-stone-400 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-600 transition-all"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-stone-700">
                    Password
                  </label>
                </div>
                <div className="relative rounded-2xl shadow-xs">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                    <svg className="w-5 h-5 text-stone-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="block w-full pl-11 pr-11 py-3.5 bg-stone-50/50 border border-stone-300 rounded-2xl text-stone-900 text-sm font-semibold placeholder:text-stone-400 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-600 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-stone-400 hover:text-stone-600 cursor-pointer"
                  >
                    {showPassword ? (
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                      </svg>
                    ) : (
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading || !email.trim().includes('@') || !password}
                className="w-full flex justify-center items-center py-3.5 px-4 text-white font-bold text-sm uppercase tracking-wider rounded-2xl shadow-lg bg-gradient-to-r from-rose-700 via-rose-800 to-rose-900 hover:from-rose-800 hover:to-rose-950 shadow-rose-950/25 disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
              >
                {isLoading ? (
                  <span className="inline-flex items-center gap-2">
                    <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Verifying Credentials...
                  </span>
                ) : (
                  'Sign In with Email →'
                )}
              </button>
            </form>
          )}

          {/* ========================================================= */}
          {/* OR CONTINUE WITH GOOGLE (BOTTOM BUTTON) */}
          {/* ========================================================= */}
          <div className="relative my-6 flex items-center justify-center">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-stone-200"></div>
            </div>
            <span className="relative bg-white px-3 text-[10px] font-bold uppercase tracking-wider text-stone-400">
              Or continue with
            </span>
          </div>

          <div className="space-y-2 flex flex-col items-center">
            {/* Google GSI Auto-Mount Container */}
            <div id="googleUniversalSignInContainer" className="flex justify-center w-full min-h-[44px]" />

            {/* Google Branded Button Fallback (only while Google iframe finishes initializing) */}
            {!isGoogleReady && (
              <button
                type="button"
                disabled={isGoogleLoading}
                onClick={handleGoogleSignInClick}
                className="w-full flex items-center justify-center gap-3 py-3 px-4 bg-white border border-stone-300 rounded-2xl hover:bg-stone-50 transition-all font-bold text-stone-700 text-sm shadow-xs cursor-pointer active:scale-[0.99] disabled:opacity-60"
              >
                {isGoogleLoading ? (
                  <span className="inline-flex items-center gap-2">
                    <svg className="animate-spin h-4 w-4 text-stone-600" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Connecting to Google...
                  </span>
                ) : (
                  <>
                    <svg className="w-4 h-4" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                    </svg>
                    <span>Continue with Google</span>
                  </>
                )}
              </button>
            )}
          </div>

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
      <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6]">
        <div className="animate-spin h-8 w-8 border-4 border-rose-600 border-t-transparent rounded-full" />
      </div>
    }>
      <LoginContent />
    </Suspense>
  );
}
