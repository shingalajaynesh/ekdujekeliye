'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { apiClient, clearApiClientCache } from '../../../services/apiClient';
import { authApi } from '../../../services/authApi';
import { useAdmin } from '../context/AdminContext';
import { ShieldCheckIcon, AlertTriangleIcon, WhatsappIcon, KeyIcon, FingerprintIcon, InfoIcon } from '../../../components/Icons';
import { QuickUnlockModal } from './QuickUnlockModal';
import toast from 'react-hot-toast';

interface AdminLoginProps {
  isStaffPortal?: boolean;
  isSuperAdmin?: boolean;
}

export const AdminLogin: React.FC<AdminLoginProps> = ({ isStaffPortal = false, isSuperAdmin = false }) => {
  const { setPassword, setIsAuthenticated, setRole, refreshPrograms, setCurrentUser } = useAdmin();

  // Mode: 'otp' (Mobile Number via WhatsApp) vs 'password' (Master / Static Password)
  const [loginMode, setLoginMode] = useState<'otp' | 'password'>('otp');

  // Master Password State
  const [inputPass, setInputPass] = useState('');
  const [showPass, setShowPass] = useState(false);

  // WhatsApp Mobile OTP State
  const [phone, setPhone] = useState('');
  const [otpStep, setOtpStep] = useState(false);
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [mockOtp, setMockOtp] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const isVerifyingRef = useRef(false);

  // Fast Biometrics & Quick Unlock State
  const [savedPhone, setSavedPhone] = useState('');
  const [showQuickUnlock, setShowQuickUnlock] = useState(false);

  // Common State
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const isExplicitSuper = isSuperAdmin || (typeof window !== 'undefined' && (window.location.pathname.startsWith('/super-admin') || window.location.pathname.startsWith('/1908/super-admin')));

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const ph = localStorage.getItem('edkl_staff_phone') || '';
      if (ph) {
        setSavedPhone(ph);
        if (!phone) setPhone(ph);
      }
    }
  }, []);

  // Resend Countdown Timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Handle Master Password Sign-In
  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPass = inputPass.trim();
    if (!cleanPass) return;

    try {
      setLoading(true);
      setError('');
      const res = await apiClient<{ role: 'superadmin' | 'admin' | 'staff'; authenticated: boolean }>('/api/auth/verify', {
        authPassword: cleanPass,
        skipCache: true
      });

      if (res.authenticated) {
        if (isExplicitSuper && res.role !== 'superadmin') {
          setError('Access Denied: This portal requires Administrator privileges.');
          setLoading(false);
          return;
        }

        const effectiveRole = isStaffPortal ? 'staff' : res.role;

        if (typeof window !== 'undefined') {
          // Clear any conflicting staff tokens so that apiClient and SuperAdminApp use the freshly authenticated master credentials
          localStorage.removeItem('edkl_staff_token');
          sessionStorage.removeItem('edkl_staff_token');
          localStorage.removeItem('edkl_staff_phone');
          localStorage.removeItem('edkl_staff_role');
          localStorage.removeItem('edkl_staff_name');
          localStorage.removeItem('edkl_current_user');
          sessionStorage.removeItem('edkl_current_user');
          clearApiClientCache();

          if (isExplicitSuper || res.role === 'superadmin') {
            sessionStorage.setItem('superAdminPassword', cleanPass);
            sessionStorage.setItem('superAdminRole', 'superadmin');
            sessionStorage.setItem('adminPassword', cleanPass);
            sessionStorage.setItem('adminRole', 'superadmin');
          } else if (isStaffPortal) {
            sessionStorage.setItem('staffPassword', cleanPass);
            sessionStorage.setItem('staffRole', effectiveRole);
          } else {
            sessionStorage.setItem('adminPassword', cleanPass);
            sessionStorage.setItem('adminRole', effectiveRole);
          }
        }

        setCurrentUser(null);
        setPassword(cleanPass);
        setRole(effectiveRole);
        setIsAuthenticated(true);
        refreshPrograms();
      }
    } catch (err: unknown) {
      const rawMsg = err instanceof Error ? err.message : '';
      const msg = rawMsg && !rawMsg.includes('status') && !rawMsg.includes('credentials')
        ? rawMsg
        : 'Invalid access password. Please verify the password (case-sensitive) and try again.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  // Handle WhatsApp Mobile OTP - Send
  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    if (cleanPhone.length !== 10 || !/^[6-9]\d{9}$/.test(cleanPhone)) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    if (isExplicitSuper && cleanPhone !== '8320594829') {
      setError('Access Denied: Super Administrator access is strictly reserved for +91 8320594829. For Staff and Admin access, please visit /1908/admin or /1908/staff.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      const purpose = isExplicitSuper ? 'SUPER_ADMIN_LOGIN' : (isStaffPortal ? 'STAFF_LOGIN' : 'ADMIN_LOGIN');
      const res = await authApi.sendOtp(cleanPhone, purpose);

      if (res.success) {
        setOtpStep(true);
        setResendCooldown(45);
        if (res.mockOtp) setMockOtp(res.mockOtp);
        toast.success('6-digit code sent to your WhatsApp!');
        setTimeout(() => otpInputRefs.current[0]?.focus(), 150);
      } else {
        setError(res.error || 'Failed to send WhatsApp verification code.');
      }
    } catch (err: any) {
      setError(err.message || 'Error sending WhatsApp code. Please check your network.');
    } finally {
      setLoading(false);
    }
  };

  // Handle WhatsApp OTP digit changes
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

  // Handle WhatsApp Mobile OTP - Verify
  const handleVerifyOtp = async (codeOverride?: string) => {
    if (loading || isVerifyingRef.current) return;
    const code = codeOverride || otpDigits.join('');
    if (code.length !== 6) {
      setError('Please enter all 6 digits of the code.');
      return;
    }

    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    try {
      isVerifyingRef.current = true;
      setLoading(true);
      setError('');
      const purpose = isExplicitSuper ? 'SUPER_ADMIN_LOGIN' : (isStaffPortal ? 'STAFF_LOGIN' : 'ADMIN_LOGIN');
      const res = await authApi.verifyOtp(cleanPhone, code, purpose);

      if (res.success && res.token) {
        if (isExplicitSuper && res.role !== 'SUPER_ADMIN') {
          setError('Access Denied: Only the authorized Super Administrator (+91 8320594829) can log in to this portal.');
          setLoading(false);
          return;
        }

        if (typeof window !== 'undefined') {
          localStorage.setItem('edkl_staff_token', res.token);
          sessionStorage.setItem('edkl_staff_token', res.token);
          localStorage.setItem('edkl_staff_phone', cleanPhone);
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
        toast.success(`Welcome, ${res.user.name}!`);

        // If user has STAFF role and logged in from /1908/admin, route to /1908/staff
        if (res.role === 'STAFF' && !isStaffPortal && typeof window !== 'undefined') {
          window.location.href = '/1908/staff';
          return;
        }

        refreshPrograms();
      } else {
        setError(res.error || 'Incorrect verification code. Please check WhatsApp.');
      }
    } catch (err: any) {
      setError(err.message || 'Verification failed. Please try again.');
    } finally {
      setLoading(false);
      isVerifyingRef.current = false;
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-slate-900 flex flex-col justify-between items-center p-4 sm:p-6 relative overflow-hidden">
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
          <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-lg bg-purple-50 border border-purple-200 text-purple-900 tracking-wider">
            {isExplicitSuper ? 'Administrator Portal' : isStaffPortal ? 'Staff Gate Portal' : 'Admin Operations'}
          </span>
          <span className="text-[10px] font-mono font-bold text-slate-400 bg-slate-100 px-2 py-1 rounded-md">
            /1908
          </span>
        </div>
      </header>

      {/* Central Login Card */}
      <main className="max-w-lg w-full my-auto z-10 py-6 space-y-6">
        <div className="bg-white border border-slate-200/90 rounded-3xl p-5 sm:p-8 shadow-2xl shadow-slate-900/5 space-y-6">
          {/* Brand & Heading */}
          <div className="text-center space-y-2">
            <div className="inline-flex p-3 rounded-2xl bg-purple-50 border border-purple-200 text-purple-700 shadow-xs mb-1">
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
                className="w-full py-3.5 bg-gradient-to-r from-purple-700 via-indigo-700 to-purple-800 hover:from-purple-800 hover:to-indigo-800 text-white font-extrabold text-xs sm:text-sm rounded-2xl shadow-lg shadow-purple-700/20 flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-[0.99]"
              >
                <FingerprintIcon className="w-4 h-4 text-white" />
                <span>Fast 1-Touch Face ID / PIN (+91 {savedPhone.slice(-10)})</span>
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

          {/* Login Mode Switcher Tabs */}
          <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-2xl border border-slate-200">
            <button
              type="button"
              onClick={() => { setLoginMode('otp'); setError(''); }}
              className={`py-2.5 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 ${loginMode === 'otp'
                  ? 'bg-white text-purple-950 shadow-sm border border-slate-200/60'
                  : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              <WhatsappIcon className="w-4 h-4 text-emerald-600" />
              <span>WhatsApp Mobile OTP</span>
            </button>
            <button
              type="button"
              onClick={() => { setLoginMode('password'); setError(''); }}
              className={`py-2.5 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 ${loginMode === 'password'
                  ? 'bg-white text-purple-950 shadow-sm border border-slate-200/60'
                  : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              <KeyIcon className="w-4 h-4 text-slate-700" />
              <span>Master Password</span>
            </button>
          </div>

          {/* Error Message */}
          {error && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold rounded-2xl flex items-center gap-2 animate-in fade-in">
              <AlertTriangleIcon className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* TAB 1: WHATSAPP MOBILE OTP SIGN-IN */}
          {loginMode === 'otp' && (
            <div>
              {!otpStep ? (
                <form onSubmit={handleSendOtp} className="space-y-4">
                  <div>
                    <label className="block text-[11px] font-extrabold text-slate-700 uppercase tracking-wider mb-1.5">
                      Your Registered Mobile Number (10 Digits)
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
                        placeholder={isExplicitSuper ? '8320594829' : '9876543210'}
                        className="w-full pl-14 pr-4 py-3 bg-slate-50 border border-slate-300 focus:bg-white focus:border-purple-600 focus:ring-2 focus:ring-purple-600/20 rounded-2xl text-slate-900 font-mono text-base font-bold outline-none transition-all"
                      />
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                      {isExplicitSuper
                        ? 'Super Administrator Command: Access is strictly authorized for +91 8320594829. A 6-digit verification code will be sent to your WhatsApp.'
                        : 'Enter your 10-digit registered mobile number. A 6-digit verification code will be sent to your WhatsApp.'}
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || phone.replace(/\D/g, '').length !== 10}
                    className="w-full py-3.5 bg-gradient-to-r from-purple-700 via-indigo-700 to-purple-800 hover:from-purple-800 hover:to-indigo-800 disabled:opacity-50 text-white font-extrabold text-xs sm:text-sm rounded-2xl shadow-lg shadow-purple-700/20 cursor-pointer transition-all active:scale-[0.99] flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Sending WhatsApp Code...</span>
                      </>
                    ) : (
                      <span>Send Verification Code to WhatsApp →</span>
                    )}
                  </button>
                </form>
              ) : (
                <div className="space-y-4">
                  <div className="text-center space-y-1">
                    <p className="text-xs font-bold text-slate-800">
                      Enter the 6-digit code sent to WhatsApp:
                    </p>
                    <p className="text-xs font-mono font-black text-purple-700">
                      +91 {phone.replace(/\D/g, '').slice(-10)}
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
                        className="w-9 sm:w-11 md:w-12 h-12 sm:h-14 text-center text-lg sm:text-xl font-mono font-black bg-slate-50 border border-slate-300 focus:bg-white focus:border-purple-600 rounded-xl outline-none transition-all"
                      />
                    ))}
                  </div>

                  {/* Test Mode Mock OTP Quick-Fill Badge */}
                  {mockOtp && (
                    <div className="text-center">
                      <button
                        type="button"
                        onClick={() => {
                          const digits = mockOtp.split('');
                          setOtpDigits(digits);
                          handleVerifyOtp(mockOtp);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 rounded-xl text-xs font-bold cursor-pointer transition-all"
                      >
                        <ShieldCheckIcon className="w-3.5 h-3.5 text-amber-700" />
                        <span>Development Code: {mockOtp} (Click to Auto-Fill)</span>
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={loading || otpDigits.join('').length !== 6}
                    onClick={() => handleVerifyOtp()}
                    className="w-full py-3.5 bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-600 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-50 text-white font-extrabold text-xs sm:text-sm rounded-2xl shadow-lg shadow-emerald-600/20 cursor-pointer transition-all active:scale-[0.99] flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Verifying Session...</span>
                      </>
                    ) : (
                      <span>Verify & Enter Command Center →</span>
                    )}
                  </button>

                  <div className="flex items-center justify-between pt-2 text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => { setOtpStep(false); setOtpDigits(['', '', '', '', '', '']); }}
                      className="text-slate-500 hover:text-purple-700 transition-colors cursor-pointer"
                    >
                      ← Change mobile number
                    </button>
                    <button
                      type="button"
                      disabled={resendCooldown > 0 || loading}
                      onClick={handleSendOtp}
                      className="text-purple-700 hover:text-purple-900 disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Code'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: MASTER PASSWORD SIGN-IN */}
          {loginMode === 'password' && (
            <form onSubmit={handlePasswordLogin} className="space-y-4">
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="block text-[11px] font-extrabold text-slate-700 uppercase tracking-wider">
                    {isExplicitSuper
                      ? 'Administrator Master Password'
                      : isStaffPortal
                        ? 'Staff Access Password'
                        : 'Access Password (Admin / Staff)'}
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="text-[11px] font-bold text-purple-700 hover:text-purple-900 cursor-pointer"
                  >
                    {showPass ? 'Hide' : 'Show'}
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    autoFocus
                    value={inputPass}
                    onChange={(e) => setInputPass(e.target.value)}
                    placeholder={
                      isExplicitSuper
                        ? 'Enter administrator password...'
                        : isStaffPortal
                          ? 'Enter staff password...'
                          : 'Enter admin or staff password...'
                    }
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-300 focus:bg-white focus:border-purple-600 focus:ring-2 focus:ring-purple-600/20 rounded-2xl text-slate-900 text-base outline-none transition-all"
                  />
                </div>
                <p className="text-[11px] text-slate-500 mt-1.5">
                  Used for break-glass administrative or offline access.
                </p>
              </div>

              <button
                type="submit"
                disabled={loading || !inputPass.trim()}
                className="w-full py-3.5 bg-gradient-to-r from-purple-700 via-indigo-700 to-purple-800 hover:from-purple-800 hover:to-indigo-800 disabled:opacity-50 text-white font-extrabold text-xs sm:text-sm rounded-2xl shadow-lg shadow-purple-700/20 cursor-pointer transition-all active:scale-[0.99] flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Authenticating Session...</span>
                  </>
                ) : (
                  <span>Sign In with Master Password</span>
                )}
              </button>
            </form>
          )}

          {/* Security Subtext */}
          <div className="pt-2 border-t border-slate-100 text-center space-y-2">
            <div className="flex items-center justify-center gap-1.5 text-[10px] text-slate-400 font-semibold">
              <ShieldCheckIcon className="w-3.5 h-3.5 text-slate-400" />
              <span>Protected internal system &bull; Authorized personnel only</span>
            </div>
            <Link
              href="/"
              className="inline-block text-xs font-bold text-slate-500 hover:text-purple-700 transition-colors"
            >
              ← Return to Public Website
            </Link>
          </div>
        </div>

        {/* AUTHORIZED ACCESS GUIDE & SYSTEM OVERVIEW */}
        <div className="bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4 text-left">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-3.5">
            <div className="w-8 h-8 rounded-xl bg-purple-50 border border-purple-200/70 flex items-center justify-center text-purple-700 flex-shrink-0">
              <InfoIcon className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">
                System Access &amp; Operational Guide
              </h3>
              <p className="text-[11px] text-slate-500">
                Production sign-in guide for Event Administrators &amp; Operations Staff
              </p>
            </div>
          </div>

          <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
            <div className="flex items-start gap-2.5">
              <span className="flex items-center justify-center w-5 h-5 rounded-full bg-purple-100 text-purple-800 text-[10px] font-black flex-shrink-0 mt-0.5">
                1
              </span>
              <p>
                <strong className="text-slate-900 font-bold">System Scope:</strong> Ek Duje Ke Liye EventOS is the secure platform for event gate scanning, attendee registration check-in, VIP ticketing, and multi-event operational management.
              </p>
            </div>

            <div className="flex items-start gap-2.5">
              <span className="flex items-center justify-center w-5 h-5 rounded-full bg-purple-100 text-purple-800 text-[10px] font-black flex-shrink-0 mt-0.5">
                2
              </span>
              <p>
                <strong className="text-slate-900 font-bold">User Provisioning:</strong> In production, an Administrator registers your 10-digit mobile number in the Admin Team management portal, assigning specific events and operational permissions.
              </p>
            </div>

            <div className="flex items-start gap-2.5">
              <span className="flex items-center justify-center w-5 h-5 rounded-full bg-purple-100 text-purple-800 text-[10px] font-black flex-shrink-0 mt-0.5">
                3
              </span>
              <p>
                <strong className="text-slate-900 font-bold">Signing In:</strong> Select <span className="text-purple-800 font-semibold">WhatsApp Mobile OTP</span>, enter your registered 10-digit mobile number, and input the 6-digit verification code delivered to your WhatsApp.
              </p>
            </div>

            <div className="flex items-start gap-2.5">
              <span className="flex items-center justify-center w-5 h-5 rounded-full bg-purple-100 text-purple-800 text-[10px] font-black flex-shrink-0 mt-0.5">
                4
              </span>
              <p>
                <strong className="text-slate-900 font-bold">Biometrics &amp; Quick PIN:</strong> First sign-in maintains an active 21-day session. After periods of inactivity, your device can unlock in 1 second using Face ID, Fingerprint, or your 4-digit PIN.
              </p>
            </div>

            <div className="flex items-start gap-2.5">
              <span className="flex items-center justify-center w-5 h-5 rounded-full bg-purple-100 text-purple-800 text-[10px] font-black flex-shrink-0 mt-0.5">
                5
              </span>
              <p>
                <strong className="text-slate-900 font-bold">Authorized Gateway:</strong> Public paths are restricted to protect operational data. Access is granted exclusively through authorized administrative links.
              </p>
            </div>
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
      <footer className="w-full max-w-lg pb-4 text-center text-[11px] text-slate-400 font-medium z-10">
        &copy; {new Date().getFullYear()} Ek Duje Ke Liye &bull; Mr. Manish Vaghasiya
      </footer>
    </div>
  );
};
