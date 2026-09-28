'use client';

import React, { ChangeEvent, FormEvent } from 'react';
import toast from 'react-hot-toast';
import { SparklesIcon, XIcon, AlertTriangleIcon } from '@/components/Icons';
import { LuxurySelect } from '@/components/LuxurySelect';
import { formatToDDMMYYYY } from '@/utils/dateFormat';

interface ManualVipPassModalProps {
  isOpen: boolean;
  onClose: () => void;
  husbandName: string;
  setHusbandName: (val: string) => void;
  wifeName: string;
  setWifeName: (val: string) => void;
  surname: string;
  setSurname: (val: string) => void;
  phoneNumber: string;
  setPhoneNumber: (val: string) => void;
  programId: string;
  setProgramId: (val: string) => void;
  couplePhotoPreview: string | null;
  onPhotoSelect: (e: ChangeEvent<HTMLInputElement>) => void;
  issuing: boolean;
  issueError: string;
  issueSuccess: string;
  newPassUrl: string;
  programs: Array<{ id: string; name?: string; date?: string; time?: string }>;
  onSubmit: (e: FormEvent) => void;
}

export function ManualVipPassModal({
  isOpen,
  onClose,
  husbandName,
  setHusbandName,
  wifeName,
  setWifeName,
  surname,
  setSurname,
  phoneNumber,
  setPhoneNumber,
  programId,
  setProgramId,
  couplePhotoPreview,
  onPhotoSelect,
  issuing,
  issueError,
  issueSuccess,
  newPassUrl,
  programs,
  onSubmit
}: ManualVipPassModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-xl w-full p-4 sm:p-6 shadow-2xl border border-slate-200 space-y-4 sm:space-y-5 animate-in fade-in-50 zoom-in-95 my-auto max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center">
              <SparklesIcon className="w-5 h-5 flex-shrink-0" />
            </div>
            <div>
              <h3 className="font-extrabold text-slate-900 text-base">
                Issue Honorary VIP Guest Pass
              </h3>
              <p className="text-[11px] text-slate-500 font-medium">
                Generate digital couple admission pass with zero payment requirement.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-full transition-colors cursor-pointer"
            aria-label="Close"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        {issueError && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-bold flex items-center gap-2">
            <AlertTriangleIcon className="w-4 h-4 flex-shrink-0" />
            <span>{issueError}</span>
          </div>
        )}

        {issueSuccess && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl text-xs space-y-2.5">
            <span className="font-bold block">{issueSuccess}</span>
            {newPassUrl && (
              <div className="pt-2 border-t border-emerald-200 space-y-2">
                <span className="font-mono text-xs text-emerald-950 select-all break-all block bg-white p-2 rounded-xl border border-emerald-300">
                  {newPassUrl}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(newPassUrl);
                      toast.success('VIP Pass URL copied!');
                    }}
                    className="flex-1 py-2 bg-emerald-200 hover:bg-emerald-300 text-emerald-950 text-xs font-bold rounded-xl"
                  >
                    Copy Pass Link
                  </button>
                  <a
                    href={newPassUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl text-center"
                  >
                    Open Digital Pass →
                  </a>
                </div>
              </div>
            )}
          </div>
        )}

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[10px] font-extrabold text-slate-700 uppercase tracking-wider mb-1">
                Partner 1 / Husband Name *
              </label>
              <input
                type="text"
                required
                value={husbandName}
                onChange={(e) => setHusbandName(e.target.value)}
                placeholder="Partner 1 name"
                className="w-full px-3.5 py-3 bg-slate-50 border border-slate-300 focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 rounded-xl text-base text-slate-900 font-medium outline-none transition-all"
              />
            </div>
            <div>
              <label className="block text-[10px] font-extrabold text-slate-700 uppercase tracking-wider mb-1">
                Partner 2 / Wife Name *
              </label>
              <input
                type="text"
                required
                value={wifeName}
                onChange={(e) => setWifeName(e.target.value)}
                placeholder="Partner 2 name"
                className="w-full px-3.5 py-3 bg-slate-50 border border-slate-300 focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 rounded-xl text-base text-slate-900 font-medium outline-none transition-all"
              />
            </div>
            <div>
              <label className="block text-[10px] font-extrabold text-slate-700 uppercase tracking-wider mb-1">
                Family Surname *
              </label>
              <input
                type="text"
                required
                value={surname}
                onChange={(e) => setSurname(e.target.value)}
                placeholder="e.g. Shah, Patel, Vaghasiya"
                className="w-full px-3.5 py-3 bg-slate-50 border border-slate-300 focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 rounded-xl text-base text-slate-900 font-medium outline-none transition-all"
              />
            </div>
            <div>
              <label className="block text-[10px] font-extrabold text-slate-700 uppercase tracking-wider mb-1">
                WhatsApp Mobile Number *
              </label>
              <input
                type="tel"
                required
                maxLength={10}
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, ''))}
                placeholder="10-digit mobile number"
                className="w-full px-3.5 py-3 bg-slate-50 border border-slate-300 focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 rounded-xl text-base text-slate-900 font-medium outline-none transition-all"
              />
            </div>
          </div>

          <div>
            <LuxurySelect
              label="Event Program Slot *"
              value={programId}
              onChange={(val) => setProgramId(val)}
              placeholder="-- Select Event Slot --"
              options={programs.map((p) => ({
                value: p.id,
                label: p.name || p.id,
                sublabel: `${formatToDDMMYYYY(p.date) || ''} • ${p.time || '8:30 PM'}`
              }))}
            />
          </div>

          {/* Photo Upload */}
          <div>
            <label className="block text-[10px] font-extrabold text-slate-700 uppercase tracking-wider mb-1">
              Couple Photo (Optional)
            </label>
            <div className="flex items-center gap-3">
              {couplePhotoPreview && (
                <img
                  src={couplePhotoPreview}
                  alt="Preview"
                  className="w-14 h-14 rounded-xl object-cover border border-amber-300 shadow-xs flex-shrink-0"
                />
              )}
              <input
                type="file"
                accept="image/*"
                onChange={onPhotoSelect}
                className="text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-amber-50 file:text-amber-800 hover:file:bg-amber-100 cursor-pointer"
              />
            </div>
          </div>

          <div className="pt-2 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-2xl text-xs transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={issuing}
              className="flex-1 py-3 bg-amber-600 hover:bg-amber-700 text-white font-extrabold rounded-2xl text-xs transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {issuing ? 'Generating Pass...' : 'Issue VIP Pass'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
