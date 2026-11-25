'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Lock, KeyRound, Eye, EyeOff } from 'lucide-react';
import { mvApi } from '@/services/mvApi';

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      toast.error('Enter your username or phone and password.');
      return;
    }

    setSubmitting(true);
    try {
      await mvApi.login({
        identifier: identifier.trim(),
        password,
        pin: pin.trim() || undefined
      });
      toast.success('Signed in to private workspace');
      router.replace('/');
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
        <div className="text-center space-y-2 mb-6">
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-[#881337] border border-rose-200">
            <Lock className="h-5 w-5" />
          </div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#881337]">
            Private Booking & Billing System
          </p>
          <h1 className="text-xl font-bold text-slate-900">Office Operations Sign In</h1>
          <p className="text-xs text-slate-500">
            Authorized office, accounts, and creative team members only.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="mv-identifier" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Username, Phone, or Email
            </label>
            <input
              id="mv-identifier"
              type="text"
              autoComplete="username"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="e.g. office username or mobile"
              className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-slate-900 outline-none focus:border-[#881337] focus:ring-2 focus:ring-[#881337]/15"
            />
          </div>

          <div>
            <label htmlFor="mv-password" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                id="mv-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 pr-10 text-slate-900 outline-none focus:border-[#881337] focus:ring-2 focus:ring-[#881337]/15"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-slate-400 hover:text-slate-600"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {!showPin ? (
            <button
              type="button"
              onClick={() => setShowPin(true)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#881337] hover:underline"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Account requires security PIN?
            </button>
          ) : (
            <div>
              <label htmlFor="mv-pin" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Security PIN (if enabled for account)
              </label>
              <input
                id="mv-pin"
                type="password"
                inputMode="numeric"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="Optional 4-6 digit PIN"
                className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-slate-900 outline-none focus:border-[#881337] focus:ring-2 focus:ring-[#881337]/15"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[44px] rounded-xl bg-[#881337] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#9f1239] disabled:opacity-60 transition-colors"
          >
            {submitting ? 'Verifying credentials...' : 'Sign In to Workspace'}
          </button>
        </form>
      </div>
    </div>
  );
}
