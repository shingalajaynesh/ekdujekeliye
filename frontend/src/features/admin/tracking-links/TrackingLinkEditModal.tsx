import type { LinkTier } from './TrackingLinksPage';
import React from 'react';
import type { TrackingLink } from '../../../types/tracking';
import { XIcon } from '../../../components/Icons';
import toast from 'react-hot-toast';

export interface TrackingLinkEditModalProps {
  isEditModalOpen: boolean;
  editingLink: TrackingLink | null;
  setIsEditModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setEditingLink: React.Dispatch<React.SetStateAction<TrackingLink | null>>;
  handleSaveEdit: (e: React.FormEvent<Element>) => Promise<void>;
  editName: string;
  setEditName: React.Dispatch<React.SetStateAction<string>>;
  editStatus: "ACTIVE" | "INACTIVE";
  setEditStatus: React.Dispatch<React.SetStateAction<"ACTIVE" | "INACTIVE">>;
  editPhone: string;
  setEditPhone: React.Dispatch<React.SetStateAction<string>>;
  editAllowedTiers: string[];
  editTiers: LinkTier[];
  setEditAllowedTiers: React.Dispatch<React.SetStateAction<string[]>>;
  editNotes: string;
  setEditNotes: React.Dispatch<React.SetStateAction<string>>;
  isSavingEdit: boolean;
}

export function TrackingLinkEditModal({ isEditModalOpen, editingLink, setIsEditModalOpen, setEditingLink, handleSaveEdit, editName, setEditName, editStatus, setEditStatus, editPhone, setEditPhone, editAllowedTiers, editTiers, setEditAllowedTiers, editNotes, setEditNotes, isSavingEdit }: TrackingLinkEditModalProps) {
  return (
    <>
      {/* EDIT TRACKING LINK MODAL */}
      {isEditModalOpen && editingLink && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl border border-slate-200 relative">
            <div className="flex items-center justify-between pb-3.5 border-b border-slate-200">
              <div className="space-y-0.5">
                <h3 className="text-base font-black text-slate-900">Edit Tracking Link</h3>
                <p className="text-xs text-slate-500">
                  ટ્રેકિંગ લિંક &bull; <span className="font-mono font-bold text-rose-700">{editingLink.code}</span>
                </p>
              </div>
              <button
                onClick={() => {
                  setIsEditModalOpen(false);
                  setEditingLink(null);
                }}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition cursor-pointer"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              {/* Partner Name */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800">
                  Partner / Associate Name (પાર્ટનરનું નામ) <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={e => setEditName(e.target.value)}
                  placeholder="Partner Name"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-rose-500 focus:bg-white transition"
                />
              </div>

              {/* Status & Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-800">Status (સ્ટેટસ)</label>
                  <select
                    value={editStatus}
                    onChange={e => setEditStatus(e.target.value as 'ACTIVE' | 'INACTIVE')}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-rose-500 focus:bg-white cursor-pointer"
                  >
                    <option value="ACTIVE">ACTIVE (સક્રિય)</option>
                    <option value="INACTIVE">INACTIVE (નિષ્ક્રિય)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-800">WhatsApp Mobile</label>
                  <input
                    type="tel"
                    value={editPhone}
                    onChange={e => setEditPhone(e.target.value)}
                    placeholder="Mobile Number"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-rose-500 focus:bg-white transition"
                  />
                </div>
              </div>

              {/* Allowed Seating Tiers (Multi-Select) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800">
                    Allowed Seating Tiers / ઉપલબ્ધ બેઠક શ્રેણીઓ <span className="text-rose-600">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      if (editAllowedTiers.length === editTiers.length) {
                        setEditAllowedTiers(editTiers.slice(0, 1).map(t => t.id));
                      } else {
                        setEditAllowedTiers(editTiers.map(t => t.id));
                      }
                    }}
                    className="text-[10px] font-bold text-rose-700 hover:underline cursor-pointer"
                  >
                    {editAllowedTiers.length === editTiers.length ? `Reset (${editTiers[0]?.name || 'first tier'} only)` : `Select all ${editTiers.length} tiers`}
                  </button>
                </div>
                <div className="space-y-1.5 bg-slate-50 p-2.5 rounded-xl border border-slate-200 max-h-48 overflow-y-auto">
                  {editTiers.map(tier => {
                    const isChecked = editAllowedTiers.includes(tier.id);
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
                                if (editAllowedTiers.length === 1) {
                                  toast.error('ઓછામાં ઓછી એક બેઠક શ્રેણી પસંદ કરવી જરૂરી છે');
                                  return;
                                }
                                setEditAllowedTiers(prev => prev.filter(id => id !== tier.id));
                              } else {
                                setEditAllowedTiers(prev => [...prev, tier.id]);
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
                  આ લિંક પરથી ફક્ત પસંદ કરેલ {editAllowedTiers.length} બેઠક શ્રેણી(ઓ) જ રજીસ્ટ્રેશન માટે ખુલ્લી રહેશે.
                </span>
              </div>

              {/* Notes */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800">Notes (નોંધ)</label>
                <input
                  type="text"
                  value={editNotes}
                  onChange={e => setEditNotes(e.target.value)}
                  placeholder="Notes..."
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-rose-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditModalOpen(false);
                    setEditingLink(null);
                  }}
                  className="px-4 py-2.5 border border-slate-300 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                >
                  રદ કરો
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="px-5 py-2.5 bg-rose-700 hover:bg-rose-800 text-white font-extrabold text-xs rounded-xl transition shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isSavingEdit ? 'સેવ થઈ રહ્યું છે...' : 'અપડેટ કરો (Save Changes)'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
