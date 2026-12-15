import React from 'react';
import type { Program } from '../../../types/event';
import { EditIcon, XIcon, CopyIcon, LockIcon, CheckCircle2Icon, BanIcon, RefreshCwIcon } from '../../../components/Icons';
import { getEventZonesList } from '@/utils/eventTiers';
import { FreeSeatStatus, FreeSeatLinkItem, FreeSeatLinkType } from '../../../types/freeSeats';

export interface FreeSeatsEditLinkModalProps {
  isEditModalOpen: boolean;
  editingLink: FreeSeatLinkItem | null;
  setIsEditModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setEditingLink: React.Dispatch<React.SetStateAction<FreeSeatLinkItem | null>>;
  handleSaveEdit: (e: React.FormEvent<Element>) => Promise<void>;
  copyLinkUrl: (code: string) => void;
  editName: string;
  setEditName: React.Dispatch<React.SetStateAction<string>>;
  setEditAllowAnyTier: React.Dispatch<React.SetStateAction<boolean>>;
  setEditLinkType: React.Dispatch<React.SetStateAction<FreeSeatLinkType>>;
  editLinkType: FreeSeatLinkType;
  editAllowAnyTier: boolean;
  editEventForModal: Program | undefined;
  currentEventForModal: Program | undefined;
  editTargetZoneId: string;
  setEditTargetZoneId: React.Dispatch<React.SetStateAction<string>>;
  editMaxSeats: number;
  setEditMaxSeats: React.Dispatch<React.SetStateAction<number>>;
  editStatus: FreeSeatStatus;
  setEditStatus: React.Dispatch<React.SetStateAction<FreeSeatStatus>>;
  editNotes: string;
  setEditNotes: React.Dispatch<React.SetStateAction<string>>;
  isSavingEdit: boolean;
}

export function FreeSeatsEditLinkModal({ isEditModalOpen, editingLink, setIsEditModalOpen, setEditingLink, handleSaveEdit, copyLinkUrl, editName, setEditName, setEditAllowAnyTier, setEditLinkType, editLinkType, editAllowAnyTier, editEventForModal, currentEventForModal, editTargetZoneId, setEditTargetZoneId, editMaxSeats, setEditMaxSeats, editStatus, setEditStatus, editNotes, setEditNotes, isSavingEdit }: FreeSeatsEditLinkModalProps) {
  return (
    <>
      {/* EDIT MODAL */}
      {isEditModalOpen && editingLink && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in-50">
          <div className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-7 shadow-2xl space-y-5 border border-slate-200 max-h-[calc(100dvh-2rem)] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-blue-100 text-blue-700 rounded-xl">
                  <EditIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    ફ્રી સીટ લિંક એડિટ કરો (Edit Free Link)
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    નામ, સીટ ક્ષમતા, સ્ટેટસ અને કેટેગરી અપડેટ કરો
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsEditModalOpen(false);
                  setEditingLink(null);
                }}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              {/* Protected Slug Banner (Immutable) */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-between">
                <div className="space-y-0.5">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                    લિંક સ્લગ (Protected URL Slug)
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs sm:text-sm font-extrabold text-rose-700 bg-rose-50 px-2.5 py-0.5 rounded-md border border-rose-200">
                      /{editingLink.code}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyLinkUrl(editingLink.code)}
                      title="Copy Free Link URL"
                      className="p-1 text-slate-400 hover:text-slate-700 rounded transition cursor-pointer"
                    >
                      <CopyIcon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="text-right">
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-600 bg-slate-200/70 px-2.5 py-1 rounded-full border border-slate-300">
                    <LockIcon className="w-3 h-3 shrink-0" />
                    <span>Immutable</span>
                  </span>
                  <span className="block text-[9px] text-slate-400 mt-0.5">URL બદલી શકાશે નહીં</span>
                </div>
              </div>

              {/* Link Name / Person */}
              <div>
                <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1">
                  નામ / Title (e.g. Jasubhai Bombay / Kishan) *
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Link Title or Guest Name"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              {/* Edit Mode: Specific vs Any-Tier + Dynamic Zone Picker */}
              <div>
                <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1.5">
                  ટિકિટ શ્રેણી / ગ્લોબલ પસંદગી (Tier Mode)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditAllowAnyTier(false);
                      setEditLinkType(editLinkType === 'VVIP_GUEST' ? 'VVIP_GUEST' : 'GUEST_CUSTOM_TIER');
                    }}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      !editAllowAnyTier
                        ? 'bg-blue-600 text-white border-blue-700 shadow-sm ring-2 ring-blue-600/20'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    <span className="text-xs font-black block">Specific Event Tier</span>
                    <span className={`text-[10px] ${!editAllowAnyTier ? 'text-blue-100' : 'text-slate-500'}`}>
                      ચોક્કસ શ્રેણી ફિક્સ કરો
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEditAllowAnyTier(true);
                      setEditLinkType('GUEST_ANY_TIER');
                    }}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      editAllowAnyTier
                        ? 'bg-indigo-600 text-white border-indigo-700 shadow-sm ring-2 ring-indigo-600/20'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    <span className="text-xs font-black block">Any Tier (Dynamic)</span>
                    <span className={`text-[10px] ${editAllowAnyTier ? 'text-indigo-100' : 'text-slate-500'}`}>
                      ગેસ્ટ લાઈવ શ્રેણી પસંદ કરશે
                    </span>
                  </button>
                </div>
              </div>

              {/* Seating Tier Selection (bound to editingLink's own event) */}
              {!editAllowAnyTier ? (
                <div className="p-3.5 bg-blue-50/70 border border-blue-200 rounded-2xl space-y-1.5">
                  <label className="block text-[11px] font-black text-blue-950 uppercase tracking-wider">
                    પસંદ કરો બેઠક શ્રેણી (Ticket Tier) *
                  </label>
                  {(() => {
                    const editEvt = editEventForModal || currentEventForModal;
                    const zoneOptions = getEventZonesList(editEvt);
                    if (zoneOptions.length === 0) {
                      return (
                        <p className="text-xs font-bold text-slate-600">
                          જનરલ કોમ્પ્લિમેન્ટરી પાસ (₹{Number(editEvt?.price || 0).toLocaleString('en-IN')})
                        </p>
                      );
                    }
                    return (
                      <select
                        value={editTargetZoneId}
                        onChange={(e) => setEditTargetZoneId(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-white border border-blue-300 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      >
                        <option value="">-- બેઠક શ્રેણી પસંદ કરો --</option>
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

              {/* Max Seats & Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1">
                    બેઠક ક્ષમતા / Max Seats (Couples) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="500"
                    required
                    value={editMaxSeats}
                    onChange={(e) => setEditMaxSeats(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  />
                  <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 mt-1">
                    <span>વપરાયેલ: <strong className="text-rose-600">{editingLink.usedSeats || 0}</strong> કપલ્સ</span>
                    <span>બાકી: <strong className="text-emerald-600">{Math.max(0, editMaxSeats - (editingLink.usedSeats || 0))}</strong></span>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1">
                    સ્ટેટસ (Status) *
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as FreeSeatStatus)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  >
                    <option value="ACTIVE">ACTIVE (સક્રિય)</option>
                    <option value="HOUSEFULL">HOUSEFULL (હાઉસફુલ)</option>
                    <option value="CLOSED">CLOSED (બંધ)</option>
                  </select>
                  <span className="inline-flex items-center gap-1 text-[10px] text-slate-500 mt-1">
                    {editStatus === 'ACTIVE' ? (
                      <>
                        <CheckCircle2Icon className="w-3 h-3 text-emerald-600 shrink-0" />
                        <span>કપલ્સ રજીસ્ટર કરી શકશે</span>
                      </>
                    ) : (
                      <>
                        <BanIcon className="w-3 h-3 text-rose-600 shrink-0" />
                        <span>નવી એન્ટ્રી બ્લોક રહેશે</span>
                      </>
                    )}
                  </span>
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1">
                  નોંધ / Reference (Optional)
                </label>
                <input
                  type="text"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="e.g. VIP Guest / Phone / Reference"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              {/* Actions Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditModalOpen(false);
                    setEditingLink(null);
                  }}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                >
                  રદ કરો
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-98 text-white text-xs font-black transition-all shadow-md cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {isSavingEdit ? (
                    <>
                      <RefreshCwIcon className="w-3.5 h-3.5 animate-spin" />
                      <span>સેવ થઈ રહ્યું છે...</span>
                    </>
                  ) : (
                    <span>ફેરફારો સેવ કરો (Save Changes)</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
