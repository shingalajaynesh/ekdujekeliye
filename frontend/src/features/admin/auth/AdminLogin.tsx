'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { authApi } from '../../../services/authApi';
import { useAdmin } from '../context/AdminContext';
import { ShieldCheckIcon, AlertTriangleIcon, WhatsappIcon, FingerprintIcon, InfoIcon } from '../../../components/Icons';
import { QuickUnlockModal } from './QuickUnlockModal';
import toast from 'react-hot-toast';

interface AdminLoginProps {
  isStaffPortal?: boolean;
  isSuperAdmin?: boolean;
}

export const AdminLogin: React.FC<AdminLoginProps> = ({ isStaffPortal = false, isSuperAdmin = false }) => {
  const { setPassword, setIsAuthenticated, setRole, refreshPrograms, setCurrentUser } = useAdmin();

  const isExplicitSuper = isSuperAdmin || (typeof window !== 'undefined' && (
    window.location.pathname.startsWith('/1177/krishna') ||
    window.location.pathname.startsWith('/krishna') ||
    window.location.pathname.startsWith('/super-admin')
  ));

  const isExplicitStaff = isStaffPortal || (typeof window !== 'undefined' && (
    window.location.pathname.startsWith('/0703/karna') ||
    window.location.pathname.startsWith('/karna') ||
    window.location.pathname.startsWith('/staff')
  ));

  // Auth Channel: 'email' or 'phone' (Default to email while WhatsApp is restricted)
  const [authChannel, setAuthChannel] = useState<'email' | 'phone'>('email');

  // Input states
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [otpStep, setOtpStep] = useState(false);
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [resendCooldown, setResendCooldown] = useState(0);
  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const isVerifyingRef = useRef(false);

  // Fast Biometrics & Quick Unlock State
  const [savedPhone, setSavedPhone] = useState('');
  const [showQuickUnlock, setShowQuickUnlock] = useState(false);

  // Common State
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const ph = localStorage.getItem('edkl_staff_phone') || '';
      if (ph) {
        setSavedPhone(ph);
      }
    }
  }, []);

  // Google GSI Client Setup for Admin/Staff Portal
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
          callback: handleGoogleAdminResponse,
          auto_select: false
        });
        const container = document.getElementById('googleAdminSignInContainer');
        if (container) {
          google.accounts.id.renderButton(
            container,
            { theme: 'outline', size: 'large', width: 340, shape: 'pill' }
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
  }, [isExplicitSuper, isStaffPortal]);

  const handleGoogleAdminResponse = async (response: any) => {
    if (!response.credential) return;
    try {
      setLoading(true);
      setError('');
      const res = await authApi.googleLogin(response.credential);

      if (res.success && res.token) {
        if (isExplicitSuper && res.role !== 'SUPER_ADMIN') {
          setError('Access Denied: This Google account is not authorized for Super Administrator access.');
          setLoading(false);
          return;
        }

        if (typeof window !== 'undefined') {
          localStorage.setItem('edkl_staff_token', res.token);
          sessionStorage.setItem('edkl_staff_token', res.token);
          if (res.user?.phone) localStorage.setItem('edkl_staff_phone', res.user.phone);
          if (res.user?.name) localStorage.setItem('edkl_staff_name', res.user.name);
          localStorage.setItem('edkl_staff_role', res.role);
          if (res.user) {
            localStorage.setItem('edkl_current_user', JSON.stringify(res.user));
            sessionStorage.setItem('edkl_current_user', JSON.stringify(res.user));
          }
        }

        const roleStr = res.role === 'SUPER_ADMIN' ? 'superadmin' : res.role === 'STAFF' ? 'staff' : 'admin';
        const effectiveRole = isStaffPortal ? 'staff' : roleStr;
        setPassword(res.token);
        setRole(effectiveRole as any);
        if (res.user) {
          setCurrentUser(res.user);
        }
        setIsAuthenticated(true);
        toast.success(res.user?.location ? `Welcome, ${res.user.name}! (${res.user.location})` : `Welcome, ${res.user.name}!`);
        refreshPrograms();
      } else {
        setError(res.error || 'Google authentication failed or account is not authorized.');
      }
    } catch (err: any) {
      setError(err.message || 'Error processing Google sign-in.');
    } finally {
      setLoading(false);
    }
  };

  // Resend Countdown Timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const currentTarget = authChannel === 'email' ? email.trim().toLowerCase() : phone.replace(/\D/g, '').slice(-10);

  // Handle OTP Send (Email or WhatsApp)
  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();

    if (authChannel === 'email') {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        setError('Please enter a valid email address.');
        return;
      }
    } else {
      const cleanPhone = phone.replace(/\D/g, '').slice(-10);
      if (cleanPhone.length !== 10 || !/^[6-9]\d{9}$/.test(cleanPhone)) {
        setError('Please enter a valid 10-digit Indian mobile number.');
        return;
      }
      if (isExplicitSuper && cleanPhone !== '8320594829') {
        setError('Access Denied: Super Administrator access is strictly reserved for +91 8320594829.');
        return;
      }
    }

    try {
      setLoading(true);
      setError('');
      const purpose = isExplicitSuper ? 'SUPER_ADMIN_LOGIN' : (isStaffPortal ? 'STAFF_LOGIN' : 'ADMIN_LOGIN');
      const res = await authApi.sendOtp(currentTarget, purpose);

      if (res.success) {
        setOtpStep(true);
        setResendCooldown(45);
        toast.success(authChannel === 'email' ? '6-digit verification code sent to your email!' : '6-digit code sent to your WhatsApp!');
        setTimeout(() => otpInputRefs.current[0]?.focus(), 150);
      } else {
        setError(res.error || 'Failed to send verification code.');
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
      const purpose = isExplicitSuper ? 'SUPER_ADMIN_LOGIN' : (isStaffPortal ? 'STAFF_LOGIN' : 'ADMIN_LOGIN');
      const res = await authApi.verifyOtp(currentTarget, code, purpose);

      if (res.success && res.token) {
        if (isExplicitSuper && res.role !== 'SUPER_ADMIN') {
          setError('Access Denied: Only the authorized Super Administrator can log in to this portal.');
          setLoading(false);
          return;
        }

        if (typeof window !== 'undefined') {
          localStorage.setItem('edkl_staff_token', res.token);
          sessionStorage.setItem('edkl_staff_token', res.token);
          if (res.user?.phone) localStorage.setItem('edkl_staff_phone', res.user.phone);
          if (res.user?.name) localStorage.setItem('edkl_staff_name', res.user.name);
          localStorage.setItem('edkl_staff_role', res.role);
          if (res.user) {
            localStorage.setItem('edkl_current_user', JSON.stringify(res.user));
            sessionStorage.setItem('edkl_current_user', JSON.stringify(res.user));
          }
        }

        const roleStr = res.role === 'SUPER_ADMIN' ? 'superadmin' : res.role === 'STAFF' ? 'staff' : 'admin';
        const effectiveRole = isStaffPortal ? 'staff' : roleStr;
        setPassword(res.token);
        setRole(effectiveRole as any);
        if (res.user) {
          setCurrentUser(res.user);
        }
        setIsAuthenticated(true);
        toast.success(res.user?.location ? `Welcome, ${res.user.name}! (${res.user.location})` : `Welcome, ${res.user.name}!`);

        if (res.role === 'STAFF' && !isExplicitStaff && typeof window !== 'undefined') {
          window.location.href = '/0703/karna';
        } else if (res.role === 'SUPER_ADMIN' && !isExplicitSuper && typeof window !== 'undefined') {
          window.location.href = '/1177/krishna';
        } else {
          refreshPrograms();
        }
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

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-slate-900 flex flex-col justify-between items-center p-4 sm:p-6 relative overflow-hidden font-sans select-none">
      {/* Background Subtle Glows */}
      <div className="absolute top-[-10%] left-1/2 -translate-x-1/2 w-[600px] h-[350px] bg-gradient-to-b from-rose-200/40 via-amber-100/30 to-transparent rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-[-10%] left-1/2 -translate-x-1/2 w-[500px] h-[300px] bg-gradient-to-t from-rose-100/30 via-transparent to-transparent rounded-full blur-2xl pointer-events-none" />

      {/* Top Header Branding */}
      <header className="w-full max-w-lg pt-4 sm:pt-6 flex items-center justify-between z-10">
        <Link href="/" className="flex items-center gap-2.5">
          <Image src="/logo.png" alt="Ek Duje Ke Liye Logo" width={36} height={36} className="h-8 sm:h-9 w-auto object-contain" />
          <span className="font-extrabold text-slate-900 text-sm tracking-tight hidden sm:inline">
            Ek Duje Ke Liye
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 tracking-wider">
            {isExplicitSuper ? 'Super Administrator' : isStaffPortal ? 'Staff Gate Portal' : 'Admin Operations'}
          </span>
          <span className="text-[10px] font-mono font-bold text-slate-500 bg-stone-100 px-2 py-1 rounded-md border border-stone-200">
            {isExplicitSuper ? '/1177/krishna' : isStaffPortal ? '/0703/karna' : '/0703/vidura'}
          </span>
        </div>
      </header>

      {/* Central Login Card */}
      <main className="max-w-lg w-full my-auto z-10 py-6 space-y-6">
        <div className="bg-white/95 backdrop-blur-xl border border-stone-200/90 rounded-3xl p-5 sm:p-8 shadow-2xl shadow-rose-900/5 space-y-6">
          {/* Brand & Heading */}
          <div className="text-center space-y-2">
            <div className="inline-flex p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 shadow-xs mb-1">
              <ShieldCheckIcon className="w-7 h-7" />
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              {isExplicitSuper ? 'Administrator Command' : isStaffPortal ? 'Staff Gate Operations' : 'EDKL EventOS'}
            </h1>
            <p className="text-xs text-slate-500 font-medium">
              {isExplicitSuper
                ? 'Master Multi-Event System Control & Permission Switchboard'
                : isStaffPortal
                  ? 'Mega Event Gate Scanner & Attendee Check-In'
                  : 'Event Operations, Registrations & Financial Command Center'}
            </p>
          </div>

          {/* Quick Unlock Option for Returning Staff */}
          {savedPhone && (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => setShowQuickUnlock(true)}
                className="w-full py-3 bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-xs sm:text-sm rounded-2xl border border-stone-200 flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-[0.99]"
              >
                <FingerprintIcon className="w-4 h-4 text-stone-700" />
                <span>Fast 1-Touch Face ID / PIN</span>
              </button>

              <div className="relative flex py-1 items-center">
                <div className="flex-grow border-t border-stone-200"></div>
                <span className="flex-shrink mx-3 text-stone-400 text-[10px] font-bold uppercase tracking-wider">
                  or sign in below
                </span>
                <div className="flex-grow border-t border-stone-200"></div>
              </div>
            </div>
          )}

          {/* Optional Google One-Tap / SSO Button */}
          <div id="googleAdminSignInContainer" className="flex justify-center empty:hidden" />

          {/* Channel Selector: WhatsApp vs Email & Google */}
          <div className="flex rounded-2xl bg-stone-100/90 p-1 border border-stone-200/60">
            <button
              type="button"
              onClick={() => { setAuthChannel('phone'); setOtpStep(false); }}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                authChannel === 'phone'
                  ? 'bg-white text-emerald-700 shadow-xs border border-emerald-100'
                  : 'text-stone-500 hover:text-stone-900'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>WhatsApp OTP</span>
            </button>
            <button
              type="button"
              onClick={() => { setAuthChannel('email'); setOtpStep(false); }}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                authChannel === 'email'
                  ? 'bg-white text-rose-800 shadow-xs border border-rose-100'
                  : 'text-stone-500 hover:text-stone-900'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-rose-600" />
              <span>Email & Google</span>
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
            {authChannel === 'email' ? (
              <div>
                {!otpStep ? (
                  <form onSubmit={handleSendOtp} className="space-y-4">
                    {/* Optional Google One-Tap / SSO Button container */}
                    <div id="googleAdminSignInContainer" className="flex justify-center empty:hidden pb-1" />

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
                          placeholder="e.g. admin@ekdujekeliye.in"
                          className="block w-full pl-11 pr-4 py-3.5 bg-stone-50/50 border border-stone-300 rounded-2xl text-stone-900 text-sm font-semibold placeholder:text-stone-400 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-600 transition-all"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading || !email.trim().includes('@')}
                      className="w-full flex justify-center items-center py-3.5 px-4 text-white font-bold text-sm uppercase tracking-wider rounded-2xl shadow-lg bg-gradient-to-r from-rose-700 via-rose-800 to-rose-900 hover:from-rose-800 hover:to-rose-950 shadow-rose-900/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
                    >
                      {loading ? (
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
                  <div className="space-y-4">
                    <div className="text-center space-y-1">
                      <p className="text-xs font-bold text-stone-800">
                        Enter the 6-digit code sent to your email:
                      </p>
                      <p className="text-xs font-mono font-black text-rose-800">
                        {email}
                      </p>
                    </div>

                    {/* 6-Digit Code Inputs */}
                    <div className="flex justify-between gap-1.5 sm:gap-2.5">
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
                          className="w-9 sm:w-11 md:w-12 h-12 sm:h-14 text-center text-lg sm:text-xl font-mono font-black bg-stone-50 border border-stone-300 focus:bg-white focus:border-rose-600 focus:ring-2 focus:ring-rose-500/30 rounded-xl sm:rounded-2xl outline-none transition-all text-stone-900"
                        />
                      ))}
                    </div>

                    <button
                      type="button"
                      disabled={loading || otpDigits.join('').length !== 6}
                      onClick={() => handleVerifyOtp()}
                      className="w-full flex justify-center items-center py-3.5 px-4 text-white font-bold text-sm uppercase tracking-wider rounded-2xl shadow-lg bg-gradient-to-r from-rose-700 via-rose-800 to-rose-900 hover:from-rose-800 hover:to-rose-950 shadow-rose-900/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
                    >
                      {loading ? (
                        <span className="inline-flex items-center gap-2">
                          <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                          </svg>
                          Verifying Code...
                        </span>
                      ) : (
                        'Verify & Access Portal'
                      )}
                    </button>

                    <div className="flex items-center justify-between pt-2 text-xs font-bold">
                      <button
                        type="button"
                        onClick={() => { setOtpStep(false); setOtpDigits(['', '', '', '', '', '']); }}
                        className="text-stone-500 hover:text-rose-700 transition-colors cursor-pointer"
                      >
                        ← Change email
                      </button>
                      <button
                        type="button"
                        disabled={resendCooldown > 0 || loading}
                        onClick={handleSendOtp}
                        className="text-rose-700 hover:text-rose-900 disabled:opacity-40 transition-colors cursor-pointer"
                      >
                        {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Code'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div>
                {!otpStep ? (
                  <form onSubmit={handleSendOtp} className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-stone-700 mb-1.5">
                        Registered Mobile Number
                      </label>
                      <div className="relative rounded-2xl shadow-xs">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                          <span className="text-stone-500 font-bold text-sm bg-stone-100 px-2 py-1 rounded-lg border border-stone-200/80">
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
                          className="block w-full pl-24 pr-4 py-3.5 bg-stone-50/50 border border-stone-300 rounded-2xl text-stone-900 text-base font-semibold placeholder:text-stone-400 placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-600 transition-all font-mono"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading || phone.replace(/\D/g, '').length !== 10}
                      className="w-full flex justify-center items-center py-3.5 px-4 text-white font-bold text-sm uppercase tracking-wider rounded-2xl shadow-lg bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 shadow-emerald-600/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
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
                        'Send WhatsApp OTP'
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
                    <div className="flex justify-between gap-1.5 sm:gap-2.5">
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
                          className="w-9 sm:w-11 md:w-12 h-12 sm:h-14 text-center text-lg sm:text-xl font-mono font-black bg-stone-50 border border-stone-300 focus:bg-white focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/30 rounded-xl sm:rounded-2xl outline-none transition-all text-stone-900"
                        />
                      ))}
                    </div>

                    <button
                      type="button"
                      disabled={loading || otpDigits.join('').length !== 6}
                      onClick={() => handleVerifyOtp()}
                      className="w-full flex justify-center items-center py-3.5 px-4 text-white font-bold text-sm uppercase tracking-wider rounded-2xl shadow-lg bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 shadow-emerald-600/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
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
          </div>

          {/* Return link */}
          <div className="pt-2 border-t border-stone-100 text-center">
            <Link
              href="/"
              className="inline-block text-xs font-bold text-stone-500 hover:text-rose-700 transition-colors"
            >
              ← Return to Public Website
            </Link>
          </div>
        </div>
      </main>

      {/* Quick 1-Second Biometric & PIN Unlock Modal */}
      {showQuickUnlock && (
        <QuickUnlockModal
          isOpen={true}
          onUnlocked={(token, user) => {
            if (typeof window !== 'undefined') {
              localStorage.setItem('edkl_staff_token', token);
              sessionStorage.setItem('edkl_staff_token', token);
              if (user?.phone) localStorage.setItem('edkl_staff_phone', user.phone);
              if (user?.name) localStorage.setItem('edkl_staff_name', user.name);
              if (user?.role) localStorage.setItem('edkl_staff_role', user.role);
            }
            const effectiveRole = isStaffPortal
              ? 'staff'
              : (user?.role === 'SUPER_ADMIN' ? 'superadmin' : user?.role === 'STAFF' ? 'staff' : 'admin');
            setRole(effectiveRole as any);
            setIsAuthenticated(true);
            setShowQuickUnlock(false);
            refreshPrograms();
          }}
          onSwitchAccount={() => setShowQuickUnlock(false)}
          staffPhone={savedPhone}
        />
      )}

      {/* Footer */}
      <footer className="w-full max-w-md pb-4 text-center text-[11px] text-stone-400 font-medium z-10">
        &copy; {new Date().getFullYear()} Ek Duje Ke Liye
      </footer>
    </div>
  );
};
