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

  const isExplicitSuper = isSuperAdmin || (typeof window !== 'undefined' && (window.location.pathname.startsWith('/1177/krishna') || window.location.pathname.startsWith('/super-admin')));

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

        if (res.role === 'STAFF' && !isStaffPortal && typeof window !== 'undefined') {
          window.location.href = '/0703/karna';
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
    <div className="min-h-screen bg-slate-50/50 flex flex-col justify-between items-center p-4 sm:p-6 relative select-none font-sans text-slate-900">
      {/* Top Header */}
      <header className="w-full max-w-md pt-4 sm:pt-6 flex items-center justify-between z-10">
        <Link href="/" className="inline-flex items-center gap-2 text-slate-900 hover:text-slate-700 transition-colors">
          <div className="w-8 h-8 rounded-xl bg-slate-900 flex items-center justify-center font-serif font-black text-white text-xs">
            ED
          </div>
          <span className="font-serif font-bold text-sm tracking-tight text-slate-900">Ek Duje Ke Liye</span>
        </Link>
        <span className="text-[10px] uppercase font-mono font-bold tracking-wider px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
          Internal Portal
        </span>
      </header>

      {/* Central Login Card */}
      <main className="max-w-md w-full my-auto z-10 py-6">
        <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xl shadow-slate-200/50 space-y-6">
          {/* Brand & Heading */}
          <div className="text-center space-y-2">
            <div className="inline-flex p-3 rounded-2xl bg-slate-100 border border-slate-200 text-slate-800 shadow-xs mb-1">
              <ShieldCheckIcon className="w-6 h-6" />
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              {isExplicitSuper ? 'Administrator Login' : isStaffPortal ? 'Staff Operations Login' : 'Event Operations Login'}
            </h1>
            <p className="text-xs text-slate-500 font-medium">
              Enter your registered email or mobile to continue.
            </p>
          </div>

          {/* Quick Unlock Option for Returning Staff */}
          {savedPhone && (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => setShowQuickUnlock(true)}
                className="w-full py-3 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs sm:text-sm rounded-2xl border border-slate-200 flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-[0.99]"
              >
                <FingerprintIcon className="w-4 h-4 text-slate-700" />
                <span>Fast 1-Touch Face ID / PIN</span>
              </button>

              <div className="relative flex py-1 items-center">
                <div className="flex-grow border-t border-slate-200"></div>
                <span className="flex-shrink mx-3 text-slate-400 text-[10px] font-bold uppercase tracking-wider">
                  or sign in below
                </span>
                <div className="flex-grow border-t border-slate-200"></div>
              </div>
            </div>
          )}

          {/* Channel Selector: Email vs WhatsApp */}
          <div className="flex rounded-2xl bg-slate-100 p-1 border border-slate-200">
            <button
              type="button"
              onClick={() => { setAuthChannel('email'); setOtpStep(false); }}
              className={`flex-1 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                authChannel === 'email'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Email ID
            </button>
            <button
              type="button"
              onClick={() => { setAuthChannel('phone'); setOtpStep(false); }}
              className={`flex-1 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                authChannel === 'phone'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              WhatsApp OTP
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
            {!otpStep ? (
              <form onSubmit={handleSendOtp} className="space-y-4">
                {authChannel === 'email' ? (
                  <div>
                    <label className="block text-[11px] font-extrabold text-slate-700 uppercase tracking-wider mb-1.5">
                      Registered Email Address
                    </label>
                    <input
                      type="email"
                      required
                      autoFocus
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full px-4 py-3 bg-slate-50/70 border border-slate-300 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 rounded-2xl text-slate-900 text-sm font-semibold outline-none transition-all placeholder:text-slate-400 placeholder:font-normal"
                    />
                    <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                      A 6-digit verification code will be sent to your email.
                    </p>
                  </div>
                ) : (
                  <div>
                    <label className="block text-[11px] font-extrabold text-slate-700 uppercase tracking-wider mb-1.5">
                      Registered Mobile Number
                    </label>
                    <div className="relative flex items-center">
                      <span className="absolute left-4 text-sm font-bold text-slate-400 pointer-events-none">
                        +91
                      </span>
                      <input
                        type="tel"
                        required
                        autoFocus
                        maxLength={10}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                        placeholder="Enter 10-digit mobile number"
                        className="w-full pl-14 pr-4 py-3 bg-slate-50/70 border border-slate-300 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 rounded-2xl text-slate-900 font-mono text-base font-bold outline-none transition-all placeholder:text-slate-400 placeholder:font-normal"
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading || (authChannel === 'email' ? !email.includes('@') : phone.replace(/\D/g, '').length !== 10)}
                  className="w-full py-3.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-extrabold text-xs sm:text-sm rounded-2xl shadow-md cursor-pointer transition-all active:scale-[0.99] flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Sending Verification Code...</span>
                    </>
                  ) : (
                    <span>Send Verification Code →</span>
                  )}
                </button>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="text-center space-y-1">
                  <p className="text-xs font-bold text-slate-800">
                    Enter the 6-digit code sent to:
                  </p>
                  <p className="text-xs font-mono font-black text-slate-900">
                    {authChannel === 'email' ? email : `+91 ${phone.replace(/\D/g, '').slice(-10)}`}
                  </p>
                </div>

                {/* 6-Digit Code Inputs */}
                <div className="flex justify-center gap-1.5 sm:gap-2.5">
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
                      className="w-9 sm:w-11 md:w-12 h-12 sm:h-14 text-center text-lg sm:text-xl font-mono font-black bg-slate-50 border border-slate-300 focus:bg-white focus:border-slate-900 rounded-xl outline-none transition-all"
                    />
                  ))}
                </div>

                <button
                  type="button"
                  disabled={loading || otpDigits.join('').length !== 6}
                  onClick={() => handleVerifyOtp()}
                  className="w-full py-3.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-extrabold text-xs sm:text-sm rounded-2xl shadow-md cursor-pointer transition-all active:scale-[0.99] flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Verifying Session...</span>
                    </>
                  ) : (
                    <span>Verify & Continue →</span>
                  )}
                </button>

                <div className="flex items-center justify-between pt-2 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => { setOtpStep(false); setOtpDigits(['', '', '', '', '', '']); }}
                    className="text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
                  >
                    ← Change destination
                  </button>
                  <button
                    type="button"
                    disabled={resendCooldown > 0 || loading}
                    onClick={handleSendOtp}
                    className="text-slate-900 hover:text-slate-700 disabled:opacity-40 transition-colors cursor-pointer"
                  >
                    {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Code'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Google Sign-in Section */}
          <div className="pt-2 border-t border-slate-100 text-center space-y-3">
            <p className="text-[11px] text-slate-500 font-medium">
              Or sign in with Google:
            </p>
            <div id="googleAdminSignInContainer" className="flex justify-center min-h-[44px]" />
          </div>

          {/* Security Subtext */}
          <div className="pt-2 border-t border-slate-100 text-center space-y-2">
            <Link
              href="/"
              className="inline-block text-xs font-bold text-slate-500 hover:text-slate-900 transition-colors"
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
      <footer className="w-full max-w-md pb-4 text-center text-[11px] text-slate-400 font-medium z-10">
        &copy; {new Date().getFullYear()} Ek Duje Ke Liye
      </footer>
    </div>
  );
};
