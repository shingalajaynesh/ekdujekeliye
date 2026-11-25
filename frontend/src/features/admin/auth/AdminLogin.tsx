'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { authApi } from '../../../services/authApi';
import { useAdmin } from '../context/AdminContext';
import { ShieldCheckIcon, AlertTriangleIcon, InfoIcon } from '../../../components/Icons';
import toast from 'react-hot-toast';

interface AdminLoginProps {
  isStaffPortal?: boolean;
  isSuperAdmin?: boolean;
}

export const AdminLogin: React.FC<AdminLoginProps> = ({ isStaffPortal = false, isSuperAdmin = false }) => {
  const { setPassword, setIsAuthenticated, setRole, refreshPrograms, setCurrentUser } = useAdmin();

  const isExplicitSuper = isSuperAdmin || (typeof window !== 'undefined' && (
    window.location.pathname.startsWith('/1177/krishna')
  ));

  const isExplicitStaff = isStaffPortal || (typeof window !== 'undefined' && (
    window.location.pathname.startsWith('/0703/karna') ||
    window.location.pathname.startsWith('/0703/staff')
  ));

  // Isolated token key based on portal
  const tokenKey = isExplicitSuper
    ? 'edkl_krishna_token'
    : (isExplicitStaff ? 'edkl_karna_token' : 'edkl_vidura_token');

  // Channel: 'phone' (WhatsApp OTP) vs 'emailPassword' (Connected with Clerk)
  const [authChannel, setAuthChannel] = useState<'phone' | 'emailPassword'>('phone');

  // Phone states (WhatsApp OTP)
  const [phone, setPhone] = useState('');
  const [otpStep, setOtpStep] = useState(false);
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Email & Password states (Clerk)
  const [email, setEmail] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Common State
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isGoogleReady, setIsGoogleReady] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const isVerifyingRef = useRef(false);

  const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '538647570615-24o35isa98norlmpts21gju0f426tcal.apps.googleusercontent.com';

  // Resend Countdown Timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Google GSI Client Setup for Admin/Staff Portal
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const setupGoogleAdminGsi = () => {
      const google = (window as any).google;
      if (google?.accounts?.id) {
        try {
          google.accounts.id.initialize({
            client_id: GOOGLE_CLIENT_ID,
            callback: handleGoogleAdminResponse,
            auto_select: false,
            cancel_on_tap_outside: true,
          });

          const container = document.getElementById('googleAdminSignInContainer');
          if (container) {
            container.innerHTML = '';
            google.accounts.id.renderButton(container, {
              type: 'standard',
              theme: 'outline',
              size: 'large',
              text: 'continue_with',
              shape: 'pill',
              width: 340,
              logo_alignment: 'left',
            });
          }
          setIsGoogleReady(true);
        } catch (e) {
          console.warn('Google Admin GSI initialization warning:', e);
        }
      }
    };

    if ((window as any).google?.accounts?.id) {
      setupGoogleAdminGsi();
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

    script.addEventListener('load', setupGoogleAdminGsi);
    return () => {
      script?.removeEventListener('load', setupGoogleAdminGsi);
    };
  }, [isExplicitSuper, isExplicitStaff]);

  const handleGoogleAdminClick = () => {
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
            callback: handleGoogleAdminResponse,
            auto_select: false,
          });
          const container = document.getElementById('googleAdminSignInContainer');
          if (container) {
            container.innerHTML = '';
            g.accounts.id.renderButton(container, {
              type: 'standard',
              theme: 'outline',
              size: 'large',
              text: 'continue_with',
              shape: 'pill',
              width: 340,
              logo_alignment: 'left',
            });
          }
          setIsGoogleReady(true);
          g.accounts.id.prompt();
        }
      };
      script.onerror = () => {
        setIsGoogleLoading(false);
        toast.error('Google Sign-In is unavailable or blocked on this network.');
      };
      document.head.appendChild(script);

      setTimeout(() => {
        setIsGoogleLoading(false);
      }, 4000);
    }
  };

  const handleSuccessfulAuth = (res: any) => {
    // 1. Enforce strict role isolation
    if (isExplicitSuper && res.role !== 'SUPER_ADMIN') {
      setError('Access Denied: Only Krishna account is authorized for this portal.');
      setLoading(false);
      return;
    }

    if (!isExplicitSuper && !isExplicitStaff && res.role !== 'EVENT_ADMIN' && res.role !== 'SUPER_ADMIN') {
      setError('Access Denied: Vidura credentials required.');
      setLoading(false);
      return;
    }

    if (isExplicitStaff && res.role !== 'STAFF' && res.role !== 'EVENT_ADMIN' && res.role !== 'SUPER_ADMIN') {
      setError('Access Denied: Karna credentials required.');
      setLoading(false);
      return;
    }

    // 2. Store session token in portal-isolated key
    if (typeof window !== 'undefined') {
      localStorage.setItem(tokenKey, res.token);
      sessionStorage.setItem(tokenKey, res.token);
      // Legacy fallback keys
      if (isExplicitSuper) {
        localStorage.setItem('edkl_superadmin_token', res.token);
        sessionStorage.setItem('edkl_superadmin_token', res.token);
      } else if (isExplicitStaff) {
        localStorage.setItem('edkl_staff_token', res.token);
        sessionStorage.setItem('edkl_staff_token', res.token);
      } else {
        localStorage.setItem('edkl_admin_token', res.token);
        sessionStorage.setItem('edkl_admin_token', res.token);
      }

      if (res.user?.phone) {
        localStorage.setItem('edkl_karna_phone', res.user.phone);
        localStorage.setItem('edkl_staff_phone', res.user.phone);
      }
      if (res.user?.name) {
        localStorage.setItem('edkl_karna_name', res.user.name);
        localStorage.setItem('edkl_staff_name', res.user.name);
      }
      localStorage.setItem('edkl_karna_role', res.role);
      localStorage.setItem('edkl_staff_role', res.role);
      if (res.user) {
        localStorage.setItem('edkl_current_user', JSON.stringify(res.user));
        sessionStorage.setItem('edkl_current_user', JSON.stringify(res.user));
      }
    }

    // 3. Update React context
    const roleStr = res.role === 'SUPER_ADMIN' ? 'superadmin' : res.role === 'STAFF' ? 'staff' : 'admin';
    const effectiveRole = isExplicitStaff ? 'staff' : roleStr;
    setPassword(res.token);
    setRole(effectiveRole as any);
    if (res.user) {
      setCurrentUser(res.user);
    }
    setIsAuthenticated(true);
    toast.success(res.user?.location ? `Welcome, ${res.user.name}! (${res.user.location})` : `Welcome, ${res.user.name}!`);
    refreshPrograms();
  };

  const handleGoogleAdminResponse = async (response: any) => {
    if (!response.credential) return;
    try {
      setLoading(true);
      setError('');
      const res = await authApi.googleLogin(response.credential);

      if (res.success && res.token) {
        handleSuccessfulAuth(res);
      } else {
        setError(res.error || 'Google authentication failed or account is not authorized.');
      }
    } catch (err: any) {
      setError(err.message || 'Error processing Google sign-in.');
    } finally {
      setLoading(false);
    }
  };

  // Handle WhatsApp OTP Send
  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    if (cleanPhone.length !== 10 || !/^[6-9]\d{9}$/.test(cleanPhone)) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (isExplicitSuper && cleanPhone !== '8320594829') {
      setError('Access Denied: Krishna access is strictly reserved for authorized administrator.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      const purpose = isExplicitSuper ? 'SUPER_ADMIN_LOGIN' : (isExplicitStaff ? 'STAFF_LOGIN' : 'ADMIN_LOGIN');
      const res = await authApi.sendOtp(cleanPhone, purpose);

      if (res.success) {
        setOtpStep(true);
        setResendCooldown(45);
        toast.success('6-digit verification code sent to your WhatsApp!');
        setTimeout(() => otpInputRefs.current[0]?.focus(), 150);
      } else {
        setError(res.error || 'Failed to send WhatsApp verification code.');
      }
    } catch (err: any) {
      setError(err.message || 'Error sending verification code. Please check your network.');
    } finally {
      setLoading(false);
    }
  };

  // Handle OTP digit changes
  const handleOtpDigitChange = (index: number, val: string) => {
    if (!/^\d*$/.test(val)) return;
    const next = [...otpDigits];
    next[index] = val.slice(-1);
    setOtpDigits(next);

    if (val && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }

    const fullCode = next.join('');
    if (fullCode.length === 6 && !next.includes('') && !loading && !isVerifyingRef.current) {
      handleVerifyOtp(fullCode);
    }
  };

  // Handle OTP Verify
  const handleVerifyOtp = async (codeOverride?: string) => {
    if (loading || isVerifyingRef.current) return;
    const code = codeOverride || otpDigits.join('');
    if (code.length !== 6) {
      setError('Please enter all 6 digits of the code.');
      return;
    }

    try {
      isVerifyingRef.current = true;
      setLoading(true);
      setError('');
      const cleanPhone = phone.replace(/\D/g, '').slice(-10);
      const purpose = isExplicitSuper ? 'SUPER_ADMIN_LOGIN' : (isExplicitStaff ? 'STAFF_LOGIN' : 'ADMIN_LOGIN');
      const res = await authApi.verifyOtp(cleanPhone, code, purpose);

      if (res.success && res.token) {
        handleSuccessfulAuth(res);
      } else {
        setError(res.error || 'Invalid verification code. Please try again.');
      }
    } catch (err: any) {
      setError(err.message || 'Verification error. Please try again.');
    } finally {
      setLoading(false);
      isVerifyingRef.current = false;
    }
  };

  // Handle Email & Password Login (Connected with Clerk Backend)
  const handleEmailPasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!passwordInput) {
      setError('Please enter your account password.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      const res = await authApi.emailPasswordLogin({ email: cleanEmail, password: passwordInput });

      if (res.success && res.token) {
        handleSuccessfulAuth(res);
      } else {
        setError(res.error || 'Authentication failed. Please verify your email and password.');
      }
    } catch (err: any) {
      setError(err.message || 'Error processing email & password login.');
    } finally {
      setLoading(false);
    }
  };

  // Portal title & subtitle
  const portalTitle = isExplicitSuper
    ? 'Krishna Command'
    : (isExplicitStaff ? 'Karna Gate Scanner' : 'Vidura Operations');

  const portalSubtitle = isExplicitSuper
    ? 'Master Management & Financial Center'
    : (isExplicitStaff ? 'Gate Check-In & Ticket Verification' : 'Event Operations & Registration Desk');

  const portalBadge = isExplicitSuper
    ? '/1177/krishna'
    : (isExplicitStaff ? '/0703/karna' : '/0703/vidura');

  const roleUi = isExplicitSuper
    ? {
        glow: 'from-purple-200/35 via-amber-100/20 to-transparent',
        bottomGlow: 'from-purple-100/30 via-transparent to-transparent',
        badge: 'bg-purple-50 border-purple-200 text-purple-900',
        iconBox: 'bg-purple-50 border-purple-200 text-purple-700',
        emailTabActive: 'bg-white text-purple-800 shadow-xs border border-purple-100/80 font-black',
        emailTabDot: 'bg-purple-600',
        inputFocus: 'focus:ring-purple-500/20 focus:border-purple-600',
        submitBtn: 'from-purple-700 via-purple-800 to-purple-950 hover:from-purple-800 hover:to-purple-950 shadow-purple-950/25',
        cardShadow: 'shadow-purple-950/10'
      }
    : isExplicitStaff
      ? {
          glow: 'from-emerald-200/35 via-amber-100/20 to-transparent',
          bottomGlow: 'from-emerald-100/30 via-transparent to-transparent',
          badge: 'bg-emerald-50 border-emerald-200 text-emerald-900',
          iconBox: 'bg-emerald-50 border-emerald-200 text-emerald-700',
          emailTabActive: 'bg-white text-emerald-800 shadow-xs border border-emerald-100/80 font-black',
          emailTabDot: 'bg-emerald-600',
          inputFocus: 'focus:ring-emerald-500/20 focus:border-emerald-600',
          submitBtn: 'from-emerald-700 via-emerald-800 to-teal-900 hover:from-emerald-800 hover:to-teal-950 shadow-emerald-950/25',
          cardShadow: 'shadow-emerald-950/10'
        }
      : {
          glow: 'from-rose-200/35 via-amber-100/25 to-transparent',
          bottomGlow: 'from-rose-100/30 via-transparent to-transparent',
          badge: 'bg-rose-50 border-rose-200 text-rose-900',
          iconBox: 'bg-rose-50 border-rose-200 text-rose-700',
          emailTabActive: 'bg-white text-rose-800 shadow-xs border border-rose-100/80 font-black',
          emailTabDot: 'bg-rose-600',
          inputFocus: 'focus:ring-rose-500/20 focus:border-rose-600',
          submitBtn: 'from-rose-700 via-rose-800 to-rose-900 hover:from-rose-800 hover:to-rose-950 shadow-rose-950/25',
          cardShadow: 'shadow-rose-950/10'
        };

  return (
    <div className="min-h-dvh bg-[#FAF9F6] text-slate-900 flex flex-col justify-between items-center p-4 sm:p-6 pb-safe relative overflow-x-clip font-sans select-none">
      {/* Background Subtle Glows */}
      <div className={`absolute top-[-10%] left-1/2 -translate-x-1/2 w-[650px] h-[380px] bg-gradient-to-b ${roleUi.glow} rounded-full blur-3xl pointer-events-none`} />
      <div className={`absolute bottom-[-10%] left-1/2 -translate-x-1/2 w-[550px] h-[300px] bg-gradient-to-t ${roleUi.bottomGlow} rounded-full blur-2xl pointer-events-none`} />

      {/* Top Header Branding */}
      <header className="w-full max-w-lg pt-2 sm:pt-6 flex items-center justify-between gap-2 z-10">
        <Link href="/" className="flex items-center gap-2.5 min-h-[40px]">
          <Image src="/logo.png" alt="Ek Duje Ke Liye Logo" width={36} height={36} style={{ width: 'auto' }} className="h-8 sm:h-9 w-auto object-contain" />
          <span className="font-extrabold text-slate-900 text-sm tracking-tight hidden sm:inline">
            Ek Duje Ke Liye
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <span className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-lg border tracking-wider ${roleUi.badge}`}>
            {portalTitle}
          </span>
          <span className="text-[10px] font-mono font-bold text-slate-500 bg-stone-100 px-2 py-1 rounded-md border border-stone-200">
            {portalBadge}
          </span>
        </div>
      </header>

      {/* Central Login Card */}
      <main className="max-w-lg w-full my-auto z-10 py-6 space-y-6">
        <div className={`bg-white/95 backdrop-blur-xl border border-stone-200/90 rounded-3xl p-5 sm:p-8 shadow-2xl ${roleUi.cardShadow} space-y-6`}>
          {/* Brand & Heading */}
          <div className="text-center space-y-2">
            <div className={`inline-flex p-3 rounded-2xl border shadow-xs mb-1 ${roleUi.iconBox}`}>
              <ShieldCheckIcon className="w-7 h-7" />
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              {portalTitle}
            </h1>
            <p className="text-xs text-slate-500 font-medium">
              {portalSubtitle}
            </p>
          </div>

          {/* Clean 2-Way Channel Switcher */}
          <div className="flex rounded-2xl bg-stone-100/90 p-1 border border-stone-200/60">
            <button
              type="button"
              onClick={() => { setAuthChannel('phone'); setOtpStep(false); }}
              className={`flex-1 flex items-center justify-center gap-1.5 min-h-[44px] py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${authChannel === 'phone'
                  ? 'bg-white text-emerald-800 shadow-xs border border-emerald-100/80 font-black'
                  : 'text-stone-500 hover:text-stone-900'
                }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>WhatsApp OTP</span>
            </button>
            <button
              type="button"
              onClick={() => { setAuthChannel('emailPassword'); }}
              className={`flex-1 flex items-center justify-center gap-1.5 min-h-[44px] py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${authChannel === 'emailPassword'
                  ? roleUi.emailTabActive
                  : 'text-stone-500 hover:text-stone-900'
                }`}
            >
              <span className={`w-2 h-2 rounded-full ${roleUi.emailTabDot}`} />
              <span>Email & Password</span>
            </button>
          </div>

          {/* Error Message */}
          {error && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold rounded-2xl flex items-center gap-2 animate-in fade-in">
              <AlertTriangleIcon className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* SIGN-IN FORM */}
          <div>
            {/* METHOD 1: WHATSAPP MOBILE OTP */}
            {authChannel === 'phone' && (
              <div>
                {!otpStep ? (
                  <form onSubmit={handleSendOtp} className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-stone-700 mb-1.5">
                        Registered Mobile Number
                      </label>
                      <div className="relative rounded-2xl shadow-xs">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                          <span className="text-stone-600 font-bold text-sm bg-stone-100 px-2 py-1 rounded-lg border border-stone-200/80">
                            🇮🇳 +91
                          </span>
                        </div>
                        <input
                          type="tel"
                          required
                          autoFocus
                          maxLength={10}
                          value={phone}
                          onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                          placeholder="Enter 10-digit mobile number"
                          className="block w-full pl-24 pr-4 py-3.5 bg-stone-50/50 border border-stone-300 rounded-2xl text-stone-900 text-base font-semibold placeholder:text-stone-400 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition-all font-mono"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading || phone.replace(/\D/g, '').length !== 10}
                      className="w-full flex justify-center items-center py-3.5 px-4 text-white font-bold text-sm uppercase tracking-wider rounded-2xl shadow-lg bg-gradient-to-r from-emerald-600 via-emerald-700 to-teal-700 hover:from-emerald-700 hover:to-teal-800 shadow-emerald-700/25 disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
                    >
                      {loading ? (
                        <span className="inline-flex items-center gap-2">
                          <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                          </svg>
                          Sending WhatsApp OTP...
                        </span>
                      ) : (
                        'Send WhatsApp OTP →'
                      )}
                    </button>
                  </form>
                ) : (
                  <div className="space-y-4">
                    <div className="text-center space-y-1">
                      <p className="text-xs font-bold text-stone-800">
                        Enter the 6-digit WhatsApp code sent to:
                      </p>
                      <p className="text-xs font-mono font-black text-emerald-700">
                        +91 {phone.replace(/\D/g, '').slice(-10)}
                      </p>
                    </div>

                    {/* 6-Digit Code Inputs */}
                    <div className="flex justify-between gap-1 sm:gap-2.5">
                      {otpDigits.map((digit, idx) => (
                        <input
                          key={idx}
                          ref={(el) => { otpInputRefs.current[idx] = el; }}
                          type="text"
                          inputMode="numeric"
                          maxLength={1}
                          value={digit}
                          onChange={(e) => handleOtpDigitChange(idx, e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Backspace' && !otpDigits[idx] && idx > 0) {
                              otpInputRefs.current[idx - 1]?.focus();
                            }
                          }}
                          className="flex-1 min-w-[38px] max-w-[48px] h-12 sm:h-14 text-center text-lg sm:text-xl font-mono font-black bg-stone-50 border border-stone-300 focus:bg-white focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/30 rounded-xl sm:rounded-2xl outline-none transition-all text-stone-900"
                        />
                      ))}
                    </div>

                    <button
                      type="button"
                      disabled={loading || otpDigits.join('').length !== 6}
                      onClick={() => handleVerifyOtp()}
                      className="w-full flex justify-center items-center py-3.5 px-4 text-white font-bold text-sm uppercase tracking-wider rounded-2xl shadow-lg bg-gradient-to-r from-emerald-600 via-emerald-700 to-teal-700 hover:from-emerald-700 hover:to-teal-800 shadow-emerald-700/25 disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
                    >
                      {loading ? (
                        <span className="inline-flex items-center gap-2">
                          <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                          </svg>
                          Verifying Session...
                        </span>
                      ) : (
                        'Verify & Continue'
                      )}
                    </button>

                    <div className="flex items-center justify-between pt-2 text-xs font-bold">
                      <button
                        type="button"
                        onClick={() => { setOtpStep(false); setOtpDigits(['', '', '', '', '', '']); }}
                        className="text-stone-500 hover:text-rose-700 transition-colors cursor-pointer"
                      >
                        ← Change phone number
                      </button>
                      <button
                        type="button"
                        disabled={resendCooldown > 0 || loading}
                        onClick={handleSendOtp}
                        className="text-emerald-700 hover:text-emerald-900 disabled:opacity-40 transition-colors cursor-pointer"
                      >
                        {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Code'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* METHOD 2: EMAIL & PASSWORD (CONNECTED WITH CLERK) */}
            {authChannel === 'emailPassword' && (
              <form onSubmit={handleEmailPasswordLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-stone-700 mb-1.5">
                    Authorized Email Address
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
                      className={`block w-full min-h-[48px] pl-11 pr-4 py-3.5 bg-stone-50/50 border border-stone-300 rounded-2xl text-stone-900 text-base md:text-sm font-semibold placeholder:text-stone-400 placeholder:font-normal focus:outline-none focus:ring-2 ${roleUi.inputFocus} transition-all`}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-stone-700 mb-1.5">
                    Account Password
                  </label>
                  <div className="relative rounded-2xl shadow-xs">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                      <svg className="w-5 h-5 text-stone-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                      </svg>
                    </div>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder="Enter your password"
                      className={`block w-full min-h-[48px] pl-11 pr-11 py-3.5 bg-stone-50/50 border border-stone-300 rounded-2xl text-stone-900 text-base md:text-sm font-semibold placeholder:text-stone-400 placeholder:font-normal focus:outline-none focus:ring-2 ${roleUi.inputFocus} transition-all`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 px-3.5 flex items-center text-stone-400 hover:text-stone-600 cursor-pointer min-w-[44px]"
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
                  disabled={loading || !email.trim().includes('@') || !passwordInput}
                  className={`w-full min-h-[48px] flex justify-center items-center py-3.5 px-4 text-white font-bold text-sm uppercase tracking-wider rounded-2xl shadow-lg bg-gradient-to-r ${roleUi.submitBtn} disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer`}
                >
                  {loading ? (
                    <span className="inline-flex items-center gap-2">
                      <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      Verifying with Clerk...
                    </span>
                  ) : (
                    'Sign In with Email & Password →'
                  )}
                </button>
              </form>
            )}
          </div>

          {/* OR CONTINUE WITH GOOGLE (BOTTOM BUTTON) */}
          <div className="relative my-4 flex items-center justify-center">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-stone-200"></div>
            </div>
            <span className="relative bg-white px-3 text-[10px] font-bold uppercase tracking-wider text-stone-400">
              Or continue with
            </span>
          </div>

          <div className="space-y-2 flex flex-col items-center">
            {/* Optional Google One-Tap / SSO Button container */}
            <div id="googleAdminSignInContainer" className="flex justify-center w-full min-h-[44px]" />

            {!isGoogleReady && (
              <button
                type="button"
                disabled={isGoogleLoading}
                onClick={handleGoogleAdminClick}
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

          {/* Return link */}
          <div className="pt-2 border-t border-stone-100 text-center">
            <Link
              href="/"
              className="inline-flex items-center justify-center min-h-[40px] px-3 text-xs font-bold text-stone-500 hover:text-stone-900 transition-colors"
            >
              ← Return to Public Website
            </Link>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full max-w-md pb-4 text-center text-[11px] text-stone-400 font-medium z-10">
        &copy; {new Date().getFullYear()} Ek Duje Ke Liye
      </footer>
    </div>
  );
};
