'use client';

import React, { useState, useEffect } from 'react';
import { StaffUserItem, staffUsersApi } from '../../../../services/admin/staffUsersApi';
import { ClockIcon, XIcon, RefreshCwIcon } from '../../../../components/Icons';
import { formatIstDateTime, formatRemainingDuration, isoToIstDateTimeInput, istDateTimeInputToIso } from './featureIcons';
import toast from 'react-hot-toast';

interface AccessTimingModalProps {
  user: StaffUserItem | null;
  onClose: () => void;
  onUpdated: () => Promise<void> | void;
}

export const AccessTimingModal: React.FC<AccessTimingModalProps> = ({ user, onClose, onUpdated }) => {
  const [accessMode, setAccessMode] = useState<'PERMANENT' | 'TEMPORARY'>('PERMANENT');
  const [startsAtInput, setStartsAtInput] = useState('');
  const [expiresAtInput, setExpiresAtInput] = useState('');
  const [note, setNote] = useState('');
  const [revokeOnSave, setRevokeOnSave] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    setAccessMode(user.accessMode === 'TEMPORARY' ? 'TEMPORARY' : 'PERMANENT');
    setStartsAtInput(isoToIstDateTimeInput(user.accessStartsAt));
    setExpiresAtInput(isoToIstDateTimeInput(user.accessExpiresAt));
    setNote(user.accessExpiryNote || '');
    setRevokeOnSave(false);
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [user, onClose]);

  if (!user) return null;

  const applyQuickPreset = async (presetMinutes: number, label: string) => {
    setSaving(true);
    const tid = toast.loading(`Setting ${label} access for ${user.name}...`);
    try {
      await staffUsersApi.updateAccessTiming(user.id, {
        presetMinutes,
        accessExpiryNote: note.trim() || `${label} temporary grant`
      });
      toast.success(`${user.name} granted ${label} access.`, { id: tid });
      await onUpdated();
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update access timing.', { id: tid });
    } finally {
      setSaving(false);
    }
  };

  const applyExtend = async (extendMinutes: number, label: string) => {
    setSaving(true);
    const tid = toast.loading(`Extending access by ${label}...`);
    try {
      await staffUsersApi.updateAccessTiming(user.id, { extendMinutes });
      toast.success(`Extended ${user.name}'s access by ${label}.`, { id: tid });
      await onUpdated();
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'Failed to extend access.', { id: tid });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    const startsIso = accessMode === 'TEMPORARY' ? (istDateTimeInputToIso(startsAtInput) || new Date().toISOString()) : null;
    const expiresIso = accessMode === 'TEMPORARY' ? istDateTimeInputToIso(expiresAtInput) : null;

    if (accessMode === 'TEMPORARY' && !expiresIso) {
      toast.error('Expiry date & time is required for temporary access.');
      return;
    }

    setSaving(true);
    const tid = toast.loading('Updating access schedule...');
    try {
      await staffUsersApi.updateAccessTiming(user.id, {
        accessMode,
        accessStartsAt: startsIso,
        accessExpiresAt: expiresIso,
        accessExpiryNote: note.trim(),
        revokeSessions: revokeOnSave
      });
      toast.success('Access timing updated.', { id: tid });
      await onUpdated();
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'Failed to save timing.', { id: tid });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-7 max-w-lg w-full shadow-2xl border border-slate-200 space-y-5 max-h-[90dvh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center">
              <ClockIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900">Temporary Access Timing</h3>
              <p className="text-xs text-slate-500">{user.name} &bull; +91 {user.phone}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        {/* Live Status */}
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-600">Current Mode:</span>
            <span className={`font-black px-2 py-0.5 rounded-full text-[11px] ${user.accessMode === 'TEMPORARY' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
              {user.accessMode === 'TEMPORARY' ? 'TEMPORARY' : 'PERMANENT'}
            </span>
          </div>
          {user.accessMode === 'TEMPORARY' && (
            <>
              <div className="flex items-center justify-between text-slate-600">
                <span>Starts (IST):</span>
                <span className="font-mono font-semibold">{formatIstDateTime(user.accessStartsAt)}</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>Expires (IST):</span>
                <span className="font-mono font-semibold text-rose-700">
                  {formatIstDateTime(user.accessExpiresAt)} ({formatRemainingDuration(user.accessExpiresAt)})
                </span>
              </div>
            </>
          )}
        </div>

        {/* 1-Click Presets */}
        <div className="space-y-2">
          <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 block">
            Instant Presets (Start Now)
          </span>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {[
              { label: '30 Mins', mins: 30 },
              { label: '1 Hour', mins: 60 },
              { label: '2 Hours', mins: 120 },
              { label: '4 Hours', mins: 240 },
              { label: '8 Hours', mins: 480 },
              { label: '24 Hours', mins: 1440 },
              { label: '3 Days', mins: 4320 },
              { label: '7 Days', mins: 10080 }
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                disabled={saving}
                onClick={() => applyQuickPreset(p.mins, p.label)}
                className="min-h-[38px] px-2.5 py-2 bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-900 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {p.label}
              </button>
            ))}
          </div>
          {user.accessMode === 'TEMPORARY' && (
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                disabled={saving}
                onClick={() => applyExtend(60, '1 Hour')}
                className="flex-1 min-h-[38px] px-3 py-1.5 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 rounded-xl text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5"
              >
                <RefreshCwIcon className="w-3.5 h-3.5" />
                <span>Extend +1h</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => applyExtend(1440, '24 Hours')}
                className="flex-1 min-h-[38px] px-3 py-1.5 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 rounded-xl text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5"
              >
                <RefreshCwIcon className="w-3.5 h-3.5" />
                <span>Extend +24h</span>
              </button>
            </div>
          )}
        </div>

        {/* Custom Schedule Form */}
        <form onSubmit={handleSaveCustom} className="space-y-3 border-t border-slate-100 pt-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAccessMode('PERMANENT')}
              className={`flex-1 py-2 rounded-xl text-xs font-bold border cursor-pointer ${accessMode === 'PERMANENT'
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
            >
              Permanent Access
            </button>
            <button
              type="button"
              onClick={() => setAccessMode('TEMPORARY')}
              className={`flex-1 py-2 rounded-xl text-xs font-bold border cursor-pointer ${accessMode === 'TEMPORARY'
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
            >
              Custom Window (IST)
            </button>
          </div>

          {accessMode === 'TEMPORARY' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">Start Time (IST)</label>
                <input
                  type="datetime-local"
                  value={startsAtInput}
                  onChange={(e) => setStartsAtInput(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-xs font-mono text-slate-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">Expiry Time (IST) *</label>
                <input
                  type="datetime-local"
                  required
                  value={expiresAtInput}
                  onChange={(e) => setExpiresAtInput(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-xs font-mono text-slate-900 focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label className="text-[11px] font-bold text-slate-700 block mb-1">Reason / Duty Note</label>
            <input
              type="text"
              placeholder="e.g. Temporary event shift"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-xs text-slate-900 focus:outline-none"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-rose-700 cursor-pointer">
            <input
              type="checkbox"
              checked={revokeOnSave}
              onChange={(e) => setRevokeOnSave(e.target.checked)}
              className="w-4 h-4 text-rose-600 rounded"
            />
            <span>Force logout existing active sessions on save</span>
          </label>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[40px] px-5 py-2 bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs rounded-xl shadow-md cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Access Schedule'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
