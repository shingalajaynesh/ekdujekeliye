import React from 'react';
import type { Team100Member, Team100PromoCode } from '../../../types/team100';
import type { Program } from '../../../types/event';
import { formatToDDMMYYYY } from '../../../utils/dateFormat';
import { TagIcon } from '../../../components/Icons';

export interface Team100MemberFormModalProps {
  isModalOpen: boolean;
  editingMember: Team100Member | null;
  setIsModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleSubmit: (e: React.FormEvent<Element>) => Promise<void>;
  formName: string;
  setFormName: React.Dispatch<React.SetStateAction<string>>;
  formPhone: string;
  setFormPhone: React.Dispatch<React.SetStateAction<string>>;
  formAllocatedSeats: number;
  setFormAllocatedSeats: React.Dispatch<React.SetStateAction<number>>;
  setFormTargetCount: React.Dispatch<React.SetStateAction<number>>;
  formProgramId: string;
  setFormProgramId: React.Dispatch<React.SetStateAction<string>>;
  programs: Program[];
  setFormStatus: React.Dispatch<React.SetStateAction<"ACTIVE" | "INACTIVE">>;
  formStatus: "ACTIVE" | "INACTIVE";
  formPromoCodes: Team100PromoCode[];
  setFormPromoCodes: React.Dispatch<React.SetStateAction<Team100PromoCode[]>>;
  formNotes: string;
  setFormNotes: React.Dispatch<React.SetStateAction<string>>;
  submitting: boolean;
}

export function Team100MemberFormModal({ isModalOpen, editingMember, setIsModalOpen, handleSubmit, formName, setFormName, formPhone, setFormPhone, formAllocatedSeats, setFormAllocatedSeats, setFormTargetCount, formProgramId, setFormProgramId, programs, setFormStatus, formStatus, formPromoCodes, setFormPromoCodes, formNotes, setFormNotes, submitting }: Team100MemberFormModalProps) {
  return (
    <>
      {/* Add / Edit Ambassador Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-xs animate-fade-in overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-xl border border-slate-200 relative my-auto">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-50 border border-rose-200 text-rose-800">
                  {editingMember ? 'Edit Ambassador' : 'Enroll Ambassador'}
                </span>
                <h3 className="text-base font-black text-slate-900 mt-1">
                  {editingMember ? `Edit "${editingMember.name}"` : 'Enroll in TEAM 100'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 font-bold transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5 pt-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Ambassador Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Rahul Parmar"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 focus:bg-white focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 rounded-xl text-xs text-slate-900 font-medium outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  WhatsApp Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  maxLength={10}
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value.replace(/\D/g, ''))}
                  placeholder="10-digit mobile number (e.g. 9876543210)"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 focus:bg-white focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 rounded-xl text-xs font-mono text-slate-900 font-bold outline-none transition-all"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Allocated Seats (Option C Quota) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={formAllocatedSeats}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10) || 50;
                      setFormAllocatedSeats(val);
                      setFormTargetCount(val);
                    }}
                    placeholder="e.g. 50"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 focus:bg-white focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 rounded-xl text-xs text-slate-900 font-bold outline-none transition-all"
                  />
                  <span className="text-[10px] text-slate-400 block mt-0.5">Auto-approved quota</span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Event Program Slot *
                  </label>
                  <select
                    value={formProgramId}
                    onChange={(e) => setFormProgramId(e.target.value)}
                    disabled={!!editingMember}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 focus:bg-white focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 rounded-xl text-xs text-slate-900 font-medium outline-none transition-all disabled:opacity-60"
                  >
                    {programs.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({formatToDDMMYYYY(p.date)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Status Toggle in Edit Modal for instant reactivation */}
              {editingMember && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Ambassador Link Status (Reactivation)
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setFormStatus('ACTIVE')}
                      className={`flex-1 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                        formStatus === 'ACTIVE'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      ✓ ACTIVE (Open Link)
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormStatus('INACTIVE')}
                      className={`flex-1 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                        formStatus === 'INACTIVE'
                          ? 'bg-rose-600 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      ✕ INACTIVE (Pause Link)
                    </button>
                  </div>
                  <span className="text-[10px] text-slate-400 block mt-1">
                    Tip: If link was Housefull, increasing Allocated Seats above and setting status to ACTIVE reactivates the link instantly.
                  </span>
                </div>
              )}

              {/* 5 Tiers Activation & Toggles in Edit Modal */}
              {editingMember && formPromoCodes.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-800">
                      5 Ticket Tiers Activation &amp; Links:
                    </label>
                    <span className="text-[10px] text-slate-400 font-medium">999 is ON by default</span>
                  </div>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {formPromoCodes.map((p, idx) => (
                      <div key={idx} className="flex items-center justify-between p-2 rounded-xl border border-slate-200 bg-slate-50">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-extrabold text-slate-900">{p.tierName}</span>
                            <span className="text-[10px] font-mono font-bold text-rose-700 bg-rose-50 px-1.5 py-0.2 rounded border border-rose-200">₹{p.tierPrice}</span>
                            <span className="text-[10px] font-mono text-slate-500 font-bold">{p.code}</span>
                          </div>
                          <span className="text-[10px] text-slate-500">
                            {p.isActive ? 'Active for this Ambassador' : 'Disabled (Cannot register)'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setFormPromoCodes(prev =>
                              prev.map((item, i) => (i === idx ? { ...item, isActive: !item.isActive } : item))
                            );
                          }}
                          className={`px-3 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${
                            p.isActive
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                          }`}
                        >
                          {p.isActive ? 'ON' : 'OFF'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Internal Remarks / Notes
                </label>
                <input
                  type="text"
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="e.g. Surat Youth Chapter Lead"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 focus:bg-white focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 rounded-xl text-xs text-slate-900 font-medium outline-none transition-all"
                />
              </div>

              {!editingMember && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 space-y-1">
                  <p className="font-bold flex items-center gap-1 text-amber-950">
                    <TagIcon className="w-3.5 h-3.5 text-amber-700" />
                    <span>Auto-Generated 5 Tier Promo Codes:</span>
                  </p>
                  <p className="text-amber-800 leading-relaxed">
                    By default, the <strong>Heartbeat (₹999)</strong> link is active upon enrollment. You can toggle ON any of the remaining 4 tiers at any time via Edit.
                  </p>
                </div>
              )}

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 bg-rose-700 hover:bg-rose-800 text-white font-extrabold rounded-xl text-xs transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : editingMember ? 'Update Member' : 'Enroll Ambassador'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
