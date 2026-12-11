'use client';

import React, { FormEvent } from 'react';
import { SparklesIcon, XIcon } from '@/components/Icons';
import { VipCategory, VipLinkItem, VIP_TIER_PRESETS } from '../types';
import { formatToDDMMYYYY } from '@/utils/dateFormat';
import { getEventZonesList } from '@/utils/eventTiers';

interface VipLinkModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingLink: VipLinkItem | null;
  linkCategory: VipCategory;
  setLinkCategory: (cat: VipCategory) => void;
  linkName: string;
  setLinkName: (val: string) => void;
  linkSponsorName: string;
  setLinkSponsorName: (val: string) => void;
  linkInviterName: string;
  setLinkInviterName: (val: string) => void;
  linkInviterPhone: string;
  setLinkInviterPhone: (val: string) => void;
  linkTargetZoneId: string;
  setLinkTargetZoneId: (val: string) => void;
  linkAllowAnyTier: boolean;
  setLinkAllowAnyTier: (val: boolean) => void;
  linkCode: string;
  setLinkCode: (val: string) => void;
  linkProgramId: string;
  setLinkProgramId: (val: string) => void;
  linkMaxSeats: number;
  setLinkMaxSeats: (val: number) => void;
  linkStatus: 'ACTIVE' | 'HOUSEFULL' | 'CLOSED';
  setLinkStatus: (val: 'ACTIVE' | 'HOUSEFULL' | 'CLOSED') => void;
  linkNotes: string;
  setLinkNotes: (val: string) => void;
  savingLink: boolean;
  programs: Array<{ id: string; name?: string; date?: string; hasZones?: boolean; zones?: any[] }>;
  onSave: (e: FormEvent) => void;
}

export function VipLinkModal({
  isOpen,
  onClose,
  editingLink,
  linkCategory,
  setLinkCategory,
  linkName,
  setLinkName,
  linkSponsorName,
  setLinkSponsorName,
  linkInviterName,
  setLinkInviterName,
  linkInviterPhone,
  setLinkInviterPhone,
  linkTargetZoneId,
  setLinkTargetZoneId,
  linkAllowAnyTier,
  setLinkAllowAnyTier,
  linkCode,
  setLinkCode,
  linkProgramId,
  setLinkProgramId,
  linkMaxSeats,
  setLinkMaxSeats,
  linkStatus,
  setLinkStatus,
  linkNotes,
  setLinkNotes,
  savingLink,
  programs,
  onSave
}: VipLinkModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-4 sm:p-6 shadow-2xl space-y-5 border border-amber-100 animate-in fade-in-50 zoom-in-95 max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <SparklesIcon className="w-5 h-5 text-amber-500" />
            <h3 className="text-base font-extrabold text-slate-900">
              {editingLink ? 'Edit VIP Link & Quota' : 'Create Specific VIP Link'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={onSave} className="space-y-3.5">
          {/* Category Tier Selector */}
          <div>
            <label className="block text-[10px] font-extrabold text-slate-700 uppercase tracking-wider mb-1">
              VIP Category / Tier *
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {VIP_TIER_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setLinkCategory(preset.id);
                    if (!editingLink) {
                      setLinkMaxSeats(preset.defaultSeats);
                    }
                  }}
                  className={`p-2 rounded-xl text-left border text-xs font-bold transition-all cursor-pointer flex flex-col justify-between gap-1 ${
                    linkCategory === preset.id
                      ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  <span className="text-xs font-extrabold leading-tight">{preset.label}</span>
                  {preset.defaultSeats > 0 && (
                    <span
                      className={`text-[9px] ${
                        linkCategory === preset.id ? 'text-amber-100' : 'text-slate-400'
                      }`}
                    >
                      ({preset.defaultSeats} Seats)
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Link Name */}
          <div>
            <label className="block text-[10px] font-extrabold text-slate-700 uppercase tracking-wider mb-1">
              Link Name / Title *
            </label>
            <input
              type="text"
              required
              value={linkName}
              onChange={(e) => setLinkName(e.target.value)}
              placeholder="e.g. Title Sponsor - Shrimad Group"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 rounded-xl text-xs text-slate-900 font-medium outline-none transition-all"
            />
          </div>

          {/* Sponsor / Group Name */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-extrabold text-slate-700 uppercase tracking-wider mb-1">
                Sponsor / Group Name
              </label>
              <input
                type="text"
                value={linkSponsorName}
                onChange={(e) => setLinkSponsorName(e.target.value)}
                placeholder="e.g. Shrimad Diamonds"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 rounded-xl text-xs text-slate-900 font-medium outline-none transition-all"
              />
            </div>

            <div>
              <label className="block text-[10px] font-extrabold text-slate-700 uppercase tracking-wider mb-1">
                Invited By Person (Host Name)
              </label>
              <input
                type="text"
                value={linkInviterName}
                onChange={(e) => setLinkInviterName(e.target.value)}
                placeholder="e.g. Shri Mukeshbhai Patel / XYZ"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 rounded-xl text-xs text-slate-900 font-medium outline-none transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-extrabold text-slate-700 uppercase tracking-wider mb-1">
              Host / Inviter Mobile Number (Optional)
            </label>
            <input
              type="tel"
              maxLength={10}
              value={linkInviterPhone}
              onChange={(e) => setLinkInviterPhone(e.target.value.replace(/\D/g, ''))}
              placeholder="e.g. 9876543210 (For personalized greeting & contact)"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 rounded-xl text-xs text-slate-900 font-mono font-medium outline-none transition-all"
            />
          </div>

          {/* Slug Code */}
          <div>
            <label className="block text-[10px] font-extrabold text-slate-700 uppercase tracking-wider mb-1">
              Custom Code (Slug) *
            </label>
            <input
              type="text"
              required
              value={linkCode}
              onChange={(e) =>
                setLinkCode(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''))
              }
              placeholder="e.g. title-sponsor-20, trustees-vip"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 rounded-xl text-xs font-mono text-slate-900 font-bold outline-none transition-all"
            />
            <span className="text-[10px] text-slate-400 block mt-1">
              URL:{' '}
              <strong className="text-amber-700 font-mono">
                /vip-entry?code={linkCode || 'code'}
              </strong>
            </span>
          </div>

          {/* Event Slot Selector */}
          <div>
            <label className="block text-[10px] font-extrabold text-slate-700 uppercase tracking-wider mb-1">
              Event Program Slot *
            </label>
            <select
              value={linkProgramId}
              onChange={(e) => {
                setLinkProgramId(e.target.value);
                setLinkTargetZoneId('');
                setLinkAllowAnyTier(false);
              }}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 rounded-xl text-xs text-slate-900 font-medium outline-none transition-all"
            >
              <option value="">-- Any / All Event Slots --</option>
              {programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({formatToDDMMYYYY(p.date)})
                </option>
              ))}
            </select>
          </div>

          {/* Dynamic Tier / Zone or Global Any-Tier Selector */}
          {(() => {
            const selectedProg = programs.find((p) => p.id === linkProgramId);
            const zones = getEventZonesList(selectedProg);
            if (!zones || zones.length === 0) return null;

            const selectValue = linkAllowAnyTier ? '__ANY_TIER__' : linkTargetZoneId;

            return (
              <div className="p-3 bg-amber-50/70 border border-amber-200/80 rounded-2xl space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-[10px] font-black text-amber-950 uppercase tracking-wider">
                    Ticket Tier / Global Selection *
                  </label>
                  <span className="text-[9px] font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">
                    Dynamic ({zones.length} Tiers)
                  </span>
                </div>
                <select
                  value={selectValue}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '__ANY_TIER__') {
                      setLinkAllowAnyTier(true);
                      setLinkTargetZoneId('');
                    } else {
                      setLinkAllowAnyTier(false);
                      setLinkTargetZoneId(val);
                    }
                  }}
                  className="w-full px-3.5 py-2.5 bg-white border border-amber-300 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 rounded-xl text-xs text-slate-900 font-bold outline-none transition-all"
                >
                  <option value="">-- General VIP (No Specific Tier) --</option>
                  <option value="__ANY_TIER__">
                    ★ Any Event Tier (VIP Guest chooses dynamically)
                  </option>
                  {zones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.name} (₹{Number(z.price || 0).toLocaleString('en-IN')}){z.gate ? ` — Gate: ${z.gate}` : ''}{z.badge ? ` [${z.badge}]` : ''}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-amber-800 leading-relaxed">
                  {linkAllowAnyTier
                    ? 'Guests opening this link will dynamically see all open categories configured on this event and select one.'
                    : 'Guests registering with this link will automatically be allocated to this tier and its gate/kit.'}
                </p>
              </div>
            );
          })()}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-extrabold text-slate-700 uppercase tracking-wider mb-1">
                Max Seats Quota
              </label>
              <input
                type="number"
                min={0}
                value={linkMaxSeats}
                onChange={(e) => setLinkMaxSeats(parseInt(e.target.value, 10) || 0)}
                placeholder="0 = Unlimited"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 rounded-xl text-xs text-slate-900 font-bold outline-none transition-all"
              />
              <span className="text-[9px] text-slate-400 block mt-0.5">
                (0 = unlimited seats)
              </span>
            </div>

            <div>
              <label className="block text-[10px] font-extrabold text-slate-700 uppercase tracking-wider mb-1">
                Status
              </label>
              <select
                value={linkStatus}
                onChange={(e) => setLinkStatus(e.target.value as any)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 rounded-xl text-xs text-slate-900 font-bold outline-none transition-all"
              >
                <option value="ACTIVE">ACTIVE (Open)</option>
                <option value="HOUSEFULL">HOUSEFULL (Closed)</option>
                <option value="CLOSED">CLOSED</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-extrabold text-slate-700 uppercase tracking-wider mb-1">
              Admin Notes / Remarks (Optional)
            </label>
            <input
              type="text"
              value={linkNotes}
              onChange={(e) => setLinkNotes(e.target.value)}
              placeholder="e.g. Reserved for Shri ABC / Sponsor"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 rounded-xl text-xs text-slate-900 font-medium outline-none transition-all"
            />
          </div>

          <div className="pt-2 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingLink}
              className="flex-1 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-extrabold rounded-xl text-xs transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {savingLink ? 'Saving...' : editingLink ? 'Update Link' : 'Create VIP Link'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
