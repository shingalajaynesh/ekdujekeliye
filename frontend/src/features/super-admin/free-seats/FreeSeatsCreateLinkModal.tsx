import React from 'react';
import type { Program } from '../../../types/event';
import type { FreeSeatLinkType } from '../../../types/freeSeats';
import { SparklesIcon, XIcon } from '../../../components/Icons';
import { formatToDDMMYYYY } from '@/utils/dateFormat';
import { getEventZonesList } from '@/utils/eventTiers';

export interface FreeSeatsCreateLinkModalProps {
  isCreateModalOpen: boolean;
  setIsCreateModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleCreateLink: (e: React.FormEvent<Element>) => Promise<void>;
  newProgramId: string;
  setNewProgramId: React.Dispatch<React.SetStateAction<string>>;
  setNewTargetZoneId: React.Dispatch<React.SetStateAction<string>>;
  programs: Program[];
  setNewAllowAnyTier: React.Dispatch<React.SetStateAction<boolean>>;
  setNewLinkType: React.Dispatch<React.SetStateAction<FreeSeatLinkType>>;
  newAllowAnyTier: boolean;
  currentEventForModal: Program | undefined;
  newTargetZoneId: string;
  newName: string;
  setNewName: React.Dispatch<React.SetStateAction<string>>;
  newCode: string;
  setNewCode: React.Dispatch<React.SetStateAction<string>>;
  newMaxSeats: number;
  setNewMaxSeats: React.Dispatch<React.SetStateAction<number>>;
  newNotes: string;
  setNewNotes: React.Dispatch<React.SetStateAction<string>>;
  isCreating: boolean;
}

export function FreeSeatsCreateLinkModal({ isCreateModalOpen, setIsCreateModalOpen, handleCreateLink, newProgramId, setNewProgramId, setNewTargetZoneId, programs, setNewAllowAnyTier, setNewLinkType, newAllowAnyTier, currentEventForModal, newTargetZoneId, newName, setNewName, newCode, setNewCode, newMaxSeats, setNewMaxSeats, newNotes, setNewNotes, isCreating }: FreeSeatsCreateLinkModalProps) {
  return (
    <>
      {/* CREATE MODAL */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in-50">
          <div className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-7 shadow-2xl space-y-5 border border-slate-200 max-h-[calc(100dvh-2rem)] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <SparklesIcon className="w-5 h-5 text-rose-600" />
                <h3 className="text-base font-black text-slate-900">
                  નવી ફ્રી સીટ લિંક બનાવો (Create Free Link)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateLink} className="space-y-4">
              {/* Event Slot */}
              <div>
                <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1">
                  ઇવેન્ટ સ્લોટ (Target Event) *
                </label>
                <select
                  required
                  value={newProgramId}
                  onChange={(e) => {
                    setNewProgramId(e.target.value);
                    setNewTargetZoneId('');
                  }}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                >
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatToDDMMYYYY(p.date)})
                    </option>
                  ))}
                </select>
              </div>

              {/* Dynamic Tier Mode Selector */}
              <div className="space-y-2">
                <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider">
                  ટિકિટ શ્રેણી / ગ્લોબલ પસંદગી (Tier Selection Mode) *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setNewAllowAnyTier(false);
                      setNewLinkType('GUEST_CUSTOM_TIER');
                    }}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      !newAllowAnyTier
                        ? 'bg-blue-600 text-white border-blue-700 shadow-md ring-2 ring-blue-600/20'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    <span className="text-xs font-black block">1. Specific Event Tier</span>
                    <span className={`text-[10px] ${!newAllowAnyTier ? 'text-blue-100' : 'text-slate-500'}`}>
                      ઇવેન્ટની એક ચોક્કસ શ્રેણી ફિક્સ કરો
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setNewAllowAnyTier(true);
                      setNewLinkType('GUEST_ANY_TIER');
                    }}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      newAllowAnyTier
                        ? 'bg-indigo-600 text-white border-indigo-700 shadow-md ring-2 ring-indigo-600/20'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    <span className="text-xs font-black block">2. Any Tier (Global Dynamic)</span>
                    <span className={`text-[10px] ${newAllowAnyTier ? 'text-indigo-100' : 'text-slate-500'}`}>
                      ગેસ્ટ ફોર્મ પર લાઈવ શ્રેણી જાતે પસંદ કરશે
                    </span>
                  </button>
                </div>
              </div>

              {/* Dynamic Tier Picker from selected Event */}
              {!newAllowAnyTier ? (
                <div className="p-3.5 bg-blue-50/70 border border-blue-200 rounded-2xl space-y-2">
                  <label className="block text-[11px] font-black text-blue-950 uppercase tracking-wider">
                    બેઠક શ્રેણી પસંદ કરો (Dynamic Event Tiers) *
                  </label>
                  {(() => {
                    const zoneOptions = getEventZonesList(currentEventForModal);
                    if (zoneOptions.length === 0) {
                      return (
                        <p className="text-xs font-bold text-slate-600">
                          આ ઇવેન્ટ માટે જનરલ કોમ્પ્લિમેન્ટરી પાસ (₹{Number(currentEventForModal?.price || 0).toLocaleString('en-IN')}) લાગુ પડશે.
                        </p>
                      );
                    }
                    return (
                      <select
                        value={newTargetZoneId}
                        onChange={(e) => setNewTargetZoneId(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-white border border-blue-300 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      >
                        {zoneOptions.map((z) => (
                          <option key={z.id} value={z.id}>
                            {z.name} — ₹{Number(z.price || 0).toLocaleString('en-IN')}{z.gate ? ` (ગેટ: ${z.gate})` : ''}
                          </option>
                        ))}
                      </select>
                    );
                  })()}
                </div>
              ) : (
                <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-2xl text-[11px] font-bold text-indigo-900">
                  આ લિંક પર કપલ રજીસ્ટ્રેશન વખતે ઇવેન્ટની તમામ ઉપલબ્ધ કેટેગરીઝમાંથી કોઈપણ એક જાતે પસંદ કરી શકશે.
                </div>
              )}

              {/* Link Name / Person */}
              <div>
                <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1">
                  નામ / Title (e.g. Kinjal Patel / VIP Guest Sharma) *
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Kinjal Dave (Influencer) or Mukeshbhai Guest"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                />
              </div>

              {/* Slug Code & Max Seats */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1">
                    કસ્ટમ સ્લગ કોડ (Slug Code)
                  </label>
                  <input
                    type="text"
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''))}
                    placeholder="e.g. kinjal-inf, guest-sharma"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-900 outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                  />
                  <span className="text-[9px] text-slate-400 block mt-0.5">
                    ખાલી રાખશો તો આપમેળે જનરેટ થશે
                  </span>
                </div>

                <div>
                  <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1">
                    મહત્તમ બેઠકો ક્વોટા (Max Seats)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={newMaxSeats}
                    onChange={(e) => setNewMaxSeats(parseInt(e.target.value, 10) || 0)}
                    placeholder="0 = Unlimited"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                  />
                  <span className="text-[9px] text-slate-400 block mt-0.5">
                    0 = અનલિમિટેડ બેઠકો
                  </span>
                </div>
              </div>

              {/* Admin Notes */}
              <div>
                <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1">
                  નોંધ / રિમાર્કસ (Optional Remarks)
                </label>
                <input
                  type="text"
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="e.g. Approved by Super Admin for marketing campaign"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-900 outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                />
              </div>

              <div className="pt-3 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                >
                  રદ કરો (Cancel)
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-purple-600 hover:from-rose-700 hover:to-purple-700 text-white text-xs font-black shadow-md transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isCreating ? 'લિંક બની રહી છે...' : 'લિંક જનરેટ કરો'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
