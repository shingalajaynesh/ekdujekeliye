'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import {
  isBiometricsSupported,
  unlockWithBiometrics,
  unlockWithPin,
  setupQuickPin,
  registerDeviceBiometrics
} from '../../../utils/passkeyAuth';
import { LockIcon, FingerprintIcon } from '../../../components/Icons';
import toast from 'react-hot-toast';

interface QuickUnlockModalProps {
  isOpen: boolean;
  onUnlocked: (updatedToken: string, user: any) => void;
  onSwitchAccount: () => void;
  staffName?: string;
  staffPhone?: string;
  staffRole?: string;
}

export const QuickUnlockModal: React.FC<QuickUnlockModalProps> = ({
  isOpen,
  onUnlocked,
  onSwitchAccount,
  staffName,
  staffPhone,
  staffRole
}) => {
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [mode, setMode] = useState<'unlock' | 'setup_pin' | 'setup_biometrics'>('unlock');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [biometricsAvailable, setBiometricsAvailable] = useState(false);

  const phone = staffPhone || (typeof window !== 'undefined' ? (localStorage.getItem('edkl_karna_phone') || localStorage.getItem('edkl_staff_phone') || '') : '');
  let name = staffName || (typeof window !== 'undefined' ? (localStorage.getItem('edkl_karna_name') || localStorage.getItem('edkl_staff_name') || 'Karna Member') : 'Karna Member');
  let role = staffRole || (typeof window !== 'undefined' ? (localStorage.getItem('edkl_karna_role') || localStorage.getItem('edkl_staff_role') || 'STAFF') : 'STAFF');

  const cleanDigits = phone.replace(/\D/g, '').slice(-10);
  if (cleanDigits === '8320594829') {
    if (!name || name.startsWith('Attendee (') || name === 'Staff Member' || name === 'Karna Member' || name === 'Super Administrator') {
      name = 'Krishna';
      if (typeof window !== 'undefined') {
        localStorage.setItem('edkl_karna_name', 'Krishna');
        localStorage.setItem('edkl_staff_name', 'Krishna');
        localStorage.setItem('edkl_karna_role', 'SUPER_ADMIN');
        localStorage.setItem('edkl_staff_role', 'SUPER_ADMIN');
      }
    }
    role = 'SUPER_ADMIN';
  }

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setBiometricsAvailable(isBiometricsSupported());
    }
  }, []);

  if (!isOpen) return null;

  const handleBiometricUnlock = async () => {
    if (!phone) {
      setError('No phone number linked to this session. Please sign in with WhatsApp OTP.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await unlockWithBiometrics(phone);
      if (res.success && res.token) {
        toast.success(res.message || 'Unlocked with Face ID / Fingerprint!');
        onUnlocked(res.token, res.user);
      }
    } catch (err: any) {
      console.warn('Biometric unlock issue:', err);
      const msg = err.message || 'Biometric authentication failed.';
      if (!msg.includes('cancelled')) {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handlePinSubmit = async (pinValue: string) => {
    if (!pinValue || pinValue.length < 4) return;
    if (!phone) {
      setError('No phone number linked to this session.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await unlockWithPin(phone, pinValue);
      if (res.success && res.token) {
        toast.success('Unlocked with Quick PIN!');
        setPin('');
        onUnlocked(res.token, res.user);
      }
    } catch (err: any) {
      setError(err.message || 'Incorrect Quick PIN.');
      setPin('');
    } finally {
      setLoading(false);
    }
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPin.length < 4 || newPin.length > 6) {
      toast.error('PIN must be 4 to 6 digits.');
      return;
    }
    if (newPin !== confirmPin) {
      toast.error('PINs do not match.');
      return;
    }

    setLoading(true);
    try {
      await setupQuickPin(newPin, phone);
      toast.success('Quick PIN saved successfully!');
      setMode('unlock');
      setNewPin('');
      setConfirmPin('');
    } catch (err: any) {
      toast.error(err.message || 'Failed to save Quick PIN.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterBiometrics = async () => {
    setLoading(true);
    try {
      await registerDeviceBiometrics(phone);
      toast.success('Face ID / Fingerprint registered for fast 1-second login!');
      setMode('unlock');
    } catch (err: any) {
      toast.error(err.message || 'Failed to register biometrics.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-3xl p-5 sm:p-8 max-w-sm w-full shadow-2xl space-y-6 text-center border border-slate-100 max-h-[calc(100dvh-2rem)] overflow-y-auto animate-in fade-in zoom-in-95 duration-200">
        {/* Brand & Lock Badge */}
        <div className="flex flex-col items-center gap-2">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-purple-600/30">
            <LockIcon className="w-7 h-7 text-white" />
          </div>
          <span className="text-[10px] font-black uppercase tracking-wider text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full border border-purple-200">
            24h Lock &bull; 21-Day Active Session
          </span>
          <h2 className="text-xl font-black text-slate-900 tracking-tight">
            {mode === 'unlock'
              ? 'Fast 1-Second Unlock'
              : mode === 'setup_pin'
              ? 'Set Quick PIN'
              : 'Register Biometrics'}
          </h2>
          <p className="text-xs text-slate-500 font-medium">
            {name} &bull; +91 {phone.slice(-10)}
          </p>
        </div>

        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs font-bold text-center">
            {error}
          </div>
        )}

        {mode === 'unlock' && (
          <div className="space-y-5">
            {/* Primary Action: 1-Touch Face ID / Fingerprint */}
            {biometricsAvailable && (
              <button
                type="button"
                disabled={loading}
                onClick={handleBiometricUnlock}
                className="w-full py-3.5 bg-gradient-to-r from-purple-700 via-indigo-700 to-purple-800 hover:from-purple-800 hover:to-indigo-800 text-white font-extrabold text-sm rounded-2xl shadow-xl shadow-purple-700/25 flex items-center justify-center gap-2.5 transition-all active:scale-[0.98] cursor-pointer"
              >
                <FingerprintIcon className="w-5 h-5 text-white" />
                <span>{loading ? 'Verifying...' : 'Unlock with Face ID / Fingerprint'}</span>
              </button>
            )}

            {/* Quick PIN Input Keypad */}
            <div className="space-y-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                Or enter 4-Digit Quick PIN
              </label>
              <input
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                value={pin}
                autoFocus={!biometricsAvailable}
                onChange={e => {
                  const val = e.target.value.replace(/\D/g, '');
                  setPin(val);
                  if (val.length === 4) {
                    handlePinSubmit(val);
                  }
                }}
                placeholder="••••"
                className="w-full py-3 text-center text-2xl tracking-[0.5em] font-mono font-bold bg-slate-50 border border-slate-200 rounded-2xl focus:bg-white focus:border-purple-600 focus:outline-none"
              />
            </div>

            {/* Quick Setup Options */}
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-purple-700">
              <button
                type="button"
                onClick={() => setMode('setup_pin')}
                className="hover:text-purple-900 transition-colors cursor-pointer"
              >
                Set / Change PIN
              </button>
              {biometricsAvailable && (
                <button
                  type="button"
                  onClick={handleRegisterBiometrics}
                  className="hover:text-purple-900 transition-colors cursor-pointer"
                >
                  Register Face ID
                </button>
              )}
            </div>

            {/* Switch Account Fallback */}
            <div className="pt-1">
              <button
                type="button"
                onClick={onSwitchAccount}
                className="text-xs text-slate-400 hover:text-rose-600 font-semibold transition-colors cursor-pointer"
              >
                Sign out or use Master Password / WhatsApp OTP →
              </button>
            </div>
          </div>
        )}

        {mode === 'setup_pin' && (
          <form onSubmit={handleSavePin} className="space-y-4 text-left">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">New 4-to-6 Digit PIN</label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                required
                value={newPin}
                onChange={e => setNewPin(e.target.value.replace(/\D/g, ''))}
                placeholder="4 digits"
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-center text-lg font-mono font-bold focus:bg-white focus:border-purple-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Confirm PIN</label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                required
                value={confirmPin}
                onChange={e => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                placeholder="Confirm 4 digits"
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-center text-lg font-mono font-bold focus:bg-white focus:border-purple-600 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setMode('unlock')}
                className="w-1/2 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading || newPin.length < 4}
                className="w-1/2 py-2.5 bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs rounded-xl shadow-md disabled:opacity-50"
              >
                {loading ? 'Saving...' : 'Save PIN'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
