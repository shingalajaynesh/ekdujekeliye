import type { LinkTier } from './TrackingLinksPage';
import React from 'react';
import { XIcon, ShieldCheckIcon } from '../../../components/Icons';
import toast from 'react-hot-toast';

export interface TrackingLinkCreateModalProps {
  isCreateModalOpen: boolean;
  setIsCreateModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleCreateLink: (e: React.FormEvent<Element>) => Promise<void>;
  newName: string;
  setNewName: React.Dispatch<React.SetStateAction<string>>;
  newCode: string;
  setNewCode: React.Dispatch<React.SetStateAction<string>>;
  newPhone: string;
  setNewPhone: React.Dispatch<React.SetStateAction<string>>;
  newAllowedTiers: string[];
  createTiers: LinkTier[];
  setNewAllowedTiers: React.Dispatch<React.SetStateAction<string[]>>;
  newNotes: string;
  setNewNotes: React.Dispatch<React.SetStateAction<string>>;
  isCreating: boolean;
}

export function TrackingLinkCreateModal({ isCreateModalOpen, setIsCreateModalOpen, handleCreateLink, newName, setNewName, newCode, setNewCode, newPhone, setNewPhone, newAllowedTiers, createTiers, setNewAllowedTiers, newNotes, setNewNotes, isCreating }: TrackingLinkCreateModalProps) {
  return (
    <>
      {/* CREATE TRACKING LINK MODAL */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl border border-slate-200 relative">
            <div className="flex items-center justify-between pb-3.5 border-b border-slate-200">
              <div className="space-y-0.5">
                <h3 className="text-base font-black text-slate-900">Create New Tracking Link</h3>
                <p className="text-xs text-slate-500">નવી ઓનલાઇન કેમ્પેઈન ટ્રેકિંગ લિંક બનાવો</p>
              </div>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition cursor-pointer"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateLink} className="space-y-4">
              {/* Partner Name */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800">
                  Partner / Associate Name (પાર્ટનરનું નામ) <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={e => {
                    setNewName(e.target.value);
                    if (!newCode) {
                      const slug = e.target.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
                      setNewCode(slug.slice(0, 15));
                    }
                  }}
                  placeholder="e.g. Jaydeep Vekariya"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-rose-500 focus:bg-white transition"
                />
              </div>

              {/* Code */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800">
                  Referral / Tracking Code (રેફરલ કોડ) <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newCode}
                  onChange={e => setNewCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
                  placeholder="e.g. JAYDEEP"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-mono uppercase tracking-wider text-slate-900 focus:outline-none focus:border-rose-500 focus:bg-white transition"
                />
                <span className="text-[10px] text-slate-500 block">લિંક URL: ...?ref={newCode || 'CODE'}</span>
              </div>

              {/* WhatsApp Phone */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800">
                  Partner WhatsApp Mobile (પાર્ટનરનો મોબાઈલ નંબર)
                </label>
                <input
                  type="tel"
                  value={newPhone}
                  onChange={e => setNewPhone(e.target.value)}
                  placeholder="e.g. 9724502954"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-rose-500 focus:bg-white transition"
                />
              </div>

              {/* Target Seating Tiers (Multi-Select) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800">
                    Seating Tiers / બેઠક શ્રેણીઓ <span className="text-rose-600">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      if (newAllowedTiers.length === createTiers.length) {
                        setNewAllowedTiers(createTiers.slice(0, 1).map(t => t.id));
                      } else {
                        setNewAllowedTiers(createTiers.map(t => t.id));
                      }
                    }}
                    className="text-[10px] font-bold text-rose-700 hover:underline cursor-pointer"
                  >
                    {newAllowedTiers.length === createTiers.length ? `Reset (${createTiers[0]?.name || 'first tier'} only)` : `Select all ${createTiers.length} tiers`}
                  </button>
                </div>
                <div className="space-y-1.5 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                  {createTiers.map(tier => {
                    const isChecked = newAllowedTiers.includes(tier.id);
                    return (
                      <label
                        key={tier.id}
                        className={`flex items-center justify-between p-2 rounded-lg text-xs cursor-pointer transition border ${
                          isChecked
                            ? 'bg-rose-50/70 border-rose-200 text-rose-950 font-bold'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100/60'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {
                              if (isChecked) {
                                if (newAllowedTiers.length === 1) {
                                  toast.error('ઓછામાં ઓછી એક બેઠક શ્રેણી પસંદ કરવી જરૂરી છે');
                                  return;
                                }
                                setNewAllowedTiers(prev => prev.filter(id => id !== tier.id));
                              } else {
                                setNewAllowedTiers(prev => [...prev, tier.id]);
                              }
                            }}
                            className="rounded border-slate-300 text-rose-600 focus:ring-rose-500 cursor-pointer"
                          />
                          <span>{tier.name}</span>
                        </div>
                        <span className="font-mono font-extrabold text-slate-900">
                          ₹{tier.price.toLocaleString('en-IN')}
                        </span>
                      </label>
                    );
                  })}
                </div>
                <span className="text-[10px] text-slate-500 block">
                  {newAllowedTiers.length > 1
                    ? `આ લિંક પરથી યુગલ પસંદ કરેલ ${newAllowedTiers.length} શ્રેણીઓમાંથી કોઈપણ પસંદ કરી શકશે.`
                    : 'આ લિંક પર ફક્ત આ એક જ શ્રેણી દેખાશે.'}
                </span>
              </div>

              {/* Strict Notice */}
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl space-y-1 text-emerald-900">
                <div className="font-extrabold text-xs flex items-center gap-1.5">
                  <ShieldCheckIcon className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Strict Online Payment Enforcement</span>
                </div>
                <p className="text-[11px] leading-relaxed text-emerald-800 font-medium">
                  આ ટ્રેકિંગ લિંક માટે ફક્ત <strong>Razorpay ઓનલાઇન પેમેન્ટ</strong> સ્વીકારાશે. રોકડ (Cash) રજીસ્ટ્રેશન બ્લોક રહેશે.
                </p>
              </div>

              {/* Notes */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800">Notes (નોંધ - ઓપ્શનલ)</label>
                <input
                  type="text"
                  value={newNotes}
                  onChange={e => setNewNotes(e.target.value)}
                  placeholder="e.g. Surat Youth Chapter"
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-rose-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2.5 border border-slate-300 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                >
                  રદ કરો
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="px-5 py-2.5 bg-rose-700 hover:bg-rose-800 text-white font-extrabold text-xs rounded-xl transition shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isCreating ? 'બની રહ્યું છે...' : 'લિંક બનાવો (Create Link)'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
