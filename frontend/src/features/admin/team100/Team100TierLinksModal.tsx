import { CANONICAL_5_TIERS } from './team100Shared';
import React from 'react';
import type { Team100Member } from '../../../types/team100';
import { DollarSignIcon, ExternalLinkIcon, CopyIcon, WhatsappIcon, AlertTriangleIcon } from '../../../components/Icons';

export interface Team100TierLinksModalProps {
  selectedMemberForLinks: Team100Member | null;
  setSelectedMemberForLinks: React.Dispatch<React.SetStateAction<Team100Member | null>>;
  handleCopy: (text: string, label: string) => void;
  togglingTierId: string | null;
  handleToggleTierInModal: (tierId: string) => Promise<void>;
  copiedCode: string | null;
}

export function Team100TierLinksModal({ selectedMemberForLinks, setSelectedMemberForLinks, handleCopy, togglingTierId, handleToggleTierInModal, copiedCode }: Team100TierLinksModalProps) {
  return (
    <>
      {/* Shareable 5 Tiers Links Drawer/Modal */}
      {selectedMemberForLinks && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-xs animate-fade-in overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-xl border border-slate-200 relative my-auto">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-50 border border-rose-200 text-rose-800">
                  Tier Links Generator
                </span>
                <h3 className="text-base font-black text-slate-900 mt-1">
                  {selectedMemberForLinks.name} — Seating Tier Links
                </h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Links isolate the registration form to that single ticket tier.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMemberForLinks(null)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 font-bold transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 pt-4">
              {/* Ambassador Card Info */}
              <div className="p-3 rounded-xl border border-rose-200 bg-rose-50/50 flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-black text-slate-900 block">{selectedMemberForLinks.name}</span>
                  <span className="text-[11px] text-slate-600 font-mono font-bold block">
                    Phone: {selectedMemberForLinks.phone} &bull; Code: {selectedMemberForLinks.referralCode}
                  </span>
                  <span className="text-[10px] text-emerald-800 font-bold flex items-center gap-1 mt-1">
                    <DollarSignIcon className="w-3 h-3 text-emerald-700 shrink-0" />
                    <span>Amount Collector: <strong>{selectedMemberForLinks.name}</strong> (Registrations via these links mark as confirmed Cash collected by {selectedMemberForLinks.name})</span>
                  </span>
                </div>
                <span className="text-[10px] font-black text-rose-800 bg-rose-100 px-2.5 py-0.5 rounded-full border border-rose-200">
                  5 Distinct Tier Links
                </span>
              </div>

              {/* Public Live Tracking Scoreboard Link */}
              <div className="p-3 rounded-xl border border-indigo-200 bg-indigo-50/40 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-indigo-600 animate-pulse" />
                    <span className="text-xs font-black text-slate-900">પબ્લિક સ્કોરબોર્ડ ટ્રેકિંગ લિંક (Live Tracker)</span>
                  </div>
                  <span className="text-[11px] font-mono text-indigo-900 truncate block mt-0.5 select-all">
                    {`${typeof window !== 'undefined' ? window.location.origin : ''}/track/${encodeURIComponent(selectedMemberForLinks.referralCode)}`}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <a
                    href={`/track/${encodeURIComponent(selectedMemberForLinks.referralCode)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 bg-white hover:bg-slate-100 border border-indigo-200 text-indigo-900 rounded-lg transition shadow-2xs"
                    title="Open live scoreboard"
                  >
                    <ExternalLinkIcon className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      const url = `${window.location.origin}/track/${encodeURIComponent(selectedMemberForLinks.referralCode)}`;
                      handleCopy(url, 'Public Live Tracker Link');
                    }}
                    className="px-2 py-1 bg-white hover:bg-slate-100 border border-indigo-200 text-indigo-900 font-bold text-xs rounded-lg transition flex items-center gap-1 shadow-2xs cursor-pointer"
                    title="Copy tracking link"
                  >
                    <CopyIcon className="w-3 h-3" />
                    <span>Copy</span>
                  </button>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(
                      `નમસ્તે! હું ${selectedMemberForLinks.name} (Team 100). એક દુજે કે લિયે મેગા સેમિનાર 2026 માટે અત્યાર સુધી કેટલા કપલ્સ નોંધાયા તે લાઇવ જોવા માટે અમારું ટ્રેકિંગ સ્કોરબોર્ડ જુઓ:\n\n📊 સ્કોરબોર્ડ: ${typeof window !== 'undefined' ? window.location.origin : ''}/track/${encodeURIComponent(selectedMemberForLinks.referralCode)}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition shadow-2xs"
                    title="Share scoreboard on WhatsApp"
                  >
                    <WhatsappIcon className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              {/* Individual 5 Tiers */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black text-slate-800 uppercase tracking-wide">
                    5 Distinct Ticket Tier Links:
                  </label>
                  <span className="text-[10px] font-bold text-slate-400">
                    {CANONICAL_5_TIERS.filter(canonical => {
                      const existing = (selectedMemberForLinks.promoCodes || []).find(p => p.tierId === canonical.tierId || p.tierPrice === canonical.tierPrice);
                      return canonical.tierPrice === 999 ? (existing ? (existing.isActive !== undefined ? existing.isActive : true) : true) : Boolean(existing?.isActive);
                    }).length} / 5 Active
                  </span>
                </div>

                {CANONICAL_5_TIERS.map((canonical) => {
                  const currentCodes = Array.isArray(selectedMemberForLinks.promoCodes) ? selectedMemberForLinks.promoCodes : [];
                  const cleanFirst = (selectedMemberForLinks.name || '').trim().split(/\s+/)[0].toUpperCase().replace(/[^A-Z0-9]/g, '') || 'EDKL';
                  const existing = currentCodes.find(p =>
                    p.tierId === canonical.tierId ||
                    p.tierPrice === canonical.tierPrice ||
                    (p.tierName && p.tierName.toLowerCase().includes(canonical.tierName.toLowerCase()))
                  );
                  const isHeartbeat = canonical.tierPrice === 999;
                  const isActive = isHeartbeat
                    ? (existing ? (existing.isActive !== undefined ? existing.isActive : true) : true)
                    : Boolean(existing?.isActive);
                  const code = existing?.code || `${cleanFirst}${canonical.prefix}`;

                  const origin = typeof window !== 'undefined' ? window.location.origin : '';
                  const tierLink = `${origin}/event/${selectedMemberForLinks.programId || 'prog-25oct-mega-seminar-2026'}?ref=${selectedMemberForLinks.referralCode}&tier=${canonical.tierId}`;
                  const waText = `નમસ્તે! હું ${selectedMemberForLinks.name} (Team 100). એક દુજે કે લિયે મેગા સેમિનાર ${canonical.tierName} પાસ (₹${canonical.tierPrice.toLocaleString('en-IN')}) માટે મારી ખાસ લિંક દ્વારા રજીસ્ટ્રેશન કરો:\n\n👉 રજીસ્ટ્રેશન ફોર્મ લિંક: ${tierLink}`;
                  const waUrl = `https://wa.me/?text=${encodeURIComponent(waText)}`;

                  return (
                    <div
                      key={canonical.tierId}
                      className={`p-3.5 rounded-xl border transition-all ${
                        isActive
                          ? 'border-emerald-300 bg-emerald-50/20 shadow-xs'
                          : 'border-slate-200 bg-slate-50/60 opacity-80'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-black text-slate-900">{canonical.tierName}</span>
                            <span className="text-xs font-mono font-black text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                              ₹{canonical.tierPrice.toLocaleString('en-IN')}
                            </span>
                            <span className="text-[10px] text-slate-500 font-bold bg-white px-1.5 py-0.5 rounded border border-slate-200">
                              {canonical.gate}
                            </span>
                            <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${
                              isActive
                                ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                                : 'bg-slate-200 text-slate-700'
                            }`}>
                              {isActive ? 'Active (Live)' : 'Disabled'}
                            </span>
                          </div>
                          <span className="text-[10px] font-mono text-slate-500 font-bold block pt-0.5">
                            Internal System Code: <strong className="text-slate-800">{code}</strong> (Auto-applied silently)
                          </span>
                        </div>

                        {/* 1-Click Interactive ON/OFF Switch */}
                        <button
                          type="button"
                          disabled={togglingTierId === canonical.tierId}
                          onClick={() => handleToggleTierInModal(canonical.tierId)}
                          className={`px-3 py-1 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1 shrink-0 ${
                            isActive
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                              : 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                          }`}
                          title={isActive ? 'Click to deactivate this tier' : 'Click to activate this tier'}
                        >
                          {togglingTierId === canonical.tierId ? (
                            <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <span>{isActive ? '✓ ON' : 'OFF'}</span>
                          )}
                        </button>
                      </div>

                      {/* Direct URL preview */}
                      <div className="mt-2 p-2 bg-white rounded-lg border border-slate-200 font-mono text-[10px] text-slate-700 select-all truncate flex items-center justify-between gap-2 shadow-2xs">
                        <span className="truncate">{tierLink}</span>
                        <button
                          type="button"
                          onClick={() => handleCopy(tierLink, `${canonical.tierName} Link`)}
                          className="text-[10px] font-black text-rose-700 hover:text-rose-900 shrink-0 cursor-pointer"
                        >
                          {copiedCode === tierLink ? 'Copied!' : 'Copy'}
                        </button>
                      </div>

                      {/* Action buttons */}
                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        {isActive ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleCopy(tierLink, `${canonical.tierName} Link`)}
                              className="flex-1 py-1.5 px-3 bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs"
                            >
                              <CopyIcon className="w-3.5 h-3.5" />
                              <span>{copiedCode === tierLink ? 'Copied!' : `Copy ₹${canonical.tierPrice} Link`}</span>
                            </button>
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="py-1.5 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 shadow-2xs"
                              title="Share this tier link on WhatsApp"
                            >
                              <WhatsappIcon className="w-4 h-4 text-emerald-600" />
                              <span>Share WhatsApp</span>
                            </a>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={togglingTierId === canonical.tierId}
                            onClick={() => handleToggleTierInModal(canonical.tierId)}
                            className="w-full py-1.5 px-3 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-lg text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1"
                          >
                            <AlertTriangleIcon className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                            <span>Link is currently disabled. Click to Turn ON &rarr;</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 pt-3 border-t border-slate-100 text-right">
              <button
                type="button"
                onClick={() => setSelectedMemberForLinks(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
