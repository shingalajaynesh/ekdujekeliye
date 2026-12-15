import { formatToEventDateString, buildAllInclusivePolicyNote, EventDateModule } from './organizerAgreementHelpers';
import React from 'react';
import type { CreateAgreementPayload } from '../../../services/admin/organizerAgreementApi';
import type { Program } from '../../../types/event';

export interface OrganizerAgreementFormModalProps {
  showModal: boolean;
  editingId: string | null;
  setShowModal: React.Dispatch<React.SetStateAction<boolean>>;
  handleFormSubmit: (e: React.FormEvent<Element>) => Promise<void>;
  formData: CreateAgreementPayload;
  handleProgramSelect: (progId: string) => void;
  programs: Program[];
  setFormData: React.Dispatch<React.SetStateAction<CreateAgreementPayload>>;
  submitting: boolean;
}

export function OrganizerAgreementFormModal({ showModal, editingId, setShowModal, handleFormSubmit, formData, handleProgramSelect, programs, setFormData, submitting }: OrganizerAgreementFormModalProps) {
  return (
    <>
      {/* CREATE / EDIT MODAL (LUXURY OFFICIAL WEBSITE THEME) */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-stone-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-[#FFFDF9] rounded-3xl border border-stone-200/90 shadow-2xl max-w-2xl w-full p-5 sm:p-8 max-h-[92vh] overflow-y-auto space-y-6">
            <div className="flex items-center justify-between pb-3.5 border-b border-rose-100/80">
              <div className="space-y-0.5">
                <span className="text-[11px] font-black uppercase tracking-wider text-rose-800 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-rose-700" />
                  {editingId ? 'Edit Official Contract' : 'Official Agreement Generator'}
                </span>
                <h2 className="text-xl sm:text-2xl font-extrabold text-stone-900 tracking-tight">
                  {editingId ? 'Update Event Organizer Agreement' : 'Generate Event Organizer Agreement'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-500 hover:text-stone-800 flex items-center justify-center transition-colors"
                aria-label="Close modal"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-5 text-xs sm:text-sm">
              {/* Optional: Pick from existing system Events */}
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Prefill From Existing Event (Optional)
                </label>
                <select
                  value={formData.eventId || ''}
                  onChange={(e) => handleProgramSelect(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-stone-900 text-xs sm:text-sm font-semibold focus:border-rose-700 focus:ring-2 focus:ring-rose-700/20 transition-all"
                >
                  <option value="">-- Choose an Event to Auto-Fill (or enter manually) --</option>
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {p.city} ({formatToEventDateString(p.date || '')})
                    </option>
                  ))}
                </select>
              </div>

              {/* Event Name & City */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Program / Event Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.programName}
                    onChange={(e) => setFormData({ ...formData, programName: e.target.value })}
                    placeholder="e.g. Ek Duje Ke Liye"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-stone-900 font-semibold focus:border-rose-700 focus:ring-2 focus:ring-rose-700/20 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Event City *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.eventCity}
                    onChange={(e) => setFormData({ ...formData, eventCity: e.target.value })}
                    placeholder="e.g. Rajkot, Surat, Ahmedabad"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-stone-900 font-semibold focus:border-rose-700 focus:ring-2 focus:ring-rose-700/20 transition-all"
                  />
                </div>
              </div>

              {/* Event Date (Interactive Date Module) & Time & Venue */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-1">
                  <EventDateModule
                    value={formData.eventDate}
                    onChange={(dateStr) => setFormData({ ...formData, eventDate: dateStr })}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Event Time
                  </label>
                  <input
                    type="text"
                    value={formData.eventTime}
                    onChange={(e) => setFormData({ ...formData, eventTime: e.target.value })}
                    placeholder="e.g. 8:30 PM"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-stone-900 font-semibold focus:border-rose-700 focus:ring-2 focus:ring-rose-700/20 transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Venue Details *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.eventVenue}
                    onChange={(e) => setFormData({ ...formData, eventVenue: e.target.value })}
                    placeholder="e.g. Hemu Gadhavi Hall (Auditorium)"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-stone-900 font-semibold focus:border-rose-700 focus:ring-2 focus:ring-rose-700/20 transition-all"
                  />
                </div>
              </div>

              {/* Organizer Particulars */}
              <div className="p-4 sm:p-5 bg-white border border-stone-200/90 rounded-2xl shadow-2xs space-y-3">
                <div className="text-xs font-black text-stone-800 uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
                  <span>Organizer Particulars</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-[11px] font-bold text-stone-600 mb-1">
                      Organization / Trust / Company Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.organizerName}
                      onChange={(e) => setFormData({ ...formData, organizerName: e.target.value })}
                      placeholder="e.g. sapphire event & Shree Sound"
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-300 bg-white text-stone-900 font-medium focus:border-rose-700 focus:ring-2 focus:ring-rose-700/20"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-stone-600 mb-1">
                      Representative / Contact Person
                    </label>
                    <input
                      type="text"
                      value={formData.organizerRepresentative}
                      onChange={(e) => setFormData({ ...formData, organizerRepresentative: e.target.value })}
                      placeholder="e.g. Akshaybhai"
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-300 bg-white text-stone-900 font-medium focus:border-rose-700 focus:ring-2 focus:ring-rose-700/20"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-stone-600 mb-1">
                      Contact Phone (for WhatsApp)
                    </label>
                    <input
                      type="tel"
                      value={formData.organizerPhone}
                      onChange={(e) => setFormData({ ...formData, organizerPhone: e.target.value })}
                      placeholder="e.g. 9157192939"
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-300 bg-white text-stone-900 font-medium focus:border-rose-700 focus:ring-2 focus:ring-rose-700/20"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-stone-600 mb-1">
                      Contact Email
                    </label>
                    <input
                      type="email"
                      value={formData.organizerEmail}
                      onChange={(e) => setFormData({ ...formData, organizerEmail: e.target.value })}
                      placeholder="organizer@example.com"
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-300 bg-white text-stone-900 font-medium focus:border-rose-700 focus:ring-2 focus:ring-rose-700/20"
                    />
                  </div>
                </div>
              </div>

              {/* Commercial & Financial Terms (All-Inclusive Standard) */}
              <div className="p-4 sm:p-5 bg-stone-50 border border-stone-200 rounded-2xl space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-200/80 pb-3">
                  <div>
                    <div className="text-xs font-bold text-stone-900 uppercase tracking-wider flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-rose-800" />
                      <span>Commercial & Financial Terms</span>
                    </div>
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      All-Inclusive contract package: Speaker honorarium, round-trip travel logistics, and couple kits bundled.
                    </p>
                  </div>
                  <span className="text-[10px] sm:text-[11px] font-bold text-rose-800 bg-rose-50 px-2.5 py-1 rounded-md border border-rose-200/80 self-start sm:self-auto">
                    All-Inclusive Standard
                  </span>
                </div>

                {/* Quick Package Presets */}
                <div>
                  <label className="block text-[11px] font-bold text-stone-600 uppercase tracking-wider mb-1.5">
                    Quick Package Presets
                  </label>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        const fee = 325000;
                        setFormData((prev) => ({
                          ...prev,
                          manishVaghasiyaFee: fee,
                          remainingPayment: Math.max(0, fee - (prev.advancePayment || 0)),
                          specialTerms: buildAllInclusivePolicyNote(fee)
                        }));
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                        formData.manishVaghasiyaFee === 325000
                          ? 'bg-rose-800 border-rose-800 text-white shadow-xs'
                          : 'bg-white border-stone-300 text-stone-700 hover:bg-stone-100'
                      }`}
                    >
                      ₹3,25,000 (All-Inclusive)
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const fee = 300000;
                        setFormData((prev) => ({
                          ...prev,
                          manishVaghasiyaFee: fee,
                          remainingPayment: Math.max(0, fee - (prev.advancePayment || 0)),
                          specialTerms: buildAllInclusivePolicyNote(fee)
                        }));
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                        formData.manishVaghasiyaFee === 300000
                          ? 'bg-rose-800 border-rose-800 text-white shadow-xs'
                          : 'bg-white border-stone-300 text-stone-700 hover:bg-stone-100'
                      }`}
                    >
                      ₹3,00,000 Package
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const fee = 350000;
                        setFormData((prev) => ({
                          ...prev,
                          manishVaghasiyaFee: fee,
                          remainingPayment: Math.max(0, fee - (prev.advancePayment || 0)),
                          specialTerms: buildAllInclusivePolicyNote(fee)
                        }));
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                        formData.manishVaghasiyaFee === 350000
                          ? 'bg-rose-800 border-rose-800 text-white shadow-xs'
                          : 'bg-white border-stone-300 text-stone-700 hover:bg-stone-100'
                      }`}
                    >
                      ₹3,50,000 Package
                    </button>
                  </div>
                </div>

                {/* Financial Terms Fields */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-stone-700 mb-1">
                      Manish Vaghasiya Fee (₹) *
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formData.manishVaghasiyaFee === 0 ? '' : formData.manishVaghasiyaFee}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/\D/g, '');
                        const fee = raw === '' ? 0 : parseInt(raw, 10);
                        setFormData((prev) => ({
                          ...prev,
                          manishVaghasiyaFee: fee,
                          remainingPayment: Math.max(0, fee - (prev.advancePayment || 0)),
                          specialTerms: buildAllInclusivePolicyNote(fee)
                        }));
                      }}
                      placeholder="e.g. 325000"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-stone-900 font-extrabold text-sm focus:border-rose-700 focus:ring-2 focus:ring-rose-700/20"
                    />
                    <span className="text-[10px] text-stone-400 block mt-0.5">
                      Speaker Fee + Travel + Kits Total
                    </span>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-stone-700 mb-1">
                      Advance Received (₹)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formData.advancePayment === 0 ? '' : formData.advancePayment}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/\D/g, '');
                        const adv = raw === '' ? 0 : parseInt(raw, 10);
                        setFormData((prev) => ({
                          ...prev,
                          advancePayment: adv,
                          remainingPayment: Math.max(0, (prev.manishVaghasiyaFee || 0) - adv)
                        }));
                      }}
                      placeholder="0"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-emerald-800 font-extrabold text-sm focus:border-rose-700 focus:ring-2 focus:ring-rose-700/20"
                    />
                    <span className="text-[10px] text-stone-400 block mt-0.5">
                      Booking confirmation deposit
                    </span>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-stone-700 mb-1">
                      Remaining Payment Due (₹)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formData.remainingPayment === 0 ? '' : formData.remainingPayment}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/\D/g, '');
                        const rem = raw === '' ? 0 : parseInt(raw, 10);
                        setFormData((prev) => ({ ...prev, remainingPayment: rem }));
                      }}
                      placeholder="0"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-rose-800 font-extrabold text-sm focus:border-rose-700 focus:ring-2 focus:ring-rose-700/20"
                    />
                    <span className="text-[10px] text-stone-400 block mt-0.5">
                      Payable before taking stage
                    </span>
                  </div>
                </div>

                {/* Informational Couple Count & Hotel Policy */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] font-bold text-stone-600 mb-1">
                      Confirmed / Target Couple Count
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formData.confirmedCouples === 0 ? '' : formData.confirmedCouples}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/\D/g, '');
                        setFormData((prev) => ({ ...prev, confirmedCouples: raw === '' ? 0 : parseInt(raw, 10) }));
                      }}
                      placeholder="0 (or e.g. 250 couples)"
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-300 bg-white text-stone-900 text-xs font-semibold"
                    />
                    <span className="text-[10px] text-stone-500 block mt-0.5">
                      All couple kits bundled in package (zero per-couple surcharge)
                    </span>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-stone-600 mb-1">
                      Hotel Accommodation Scope
                    </label>
                    <div className="px-3.5 py-2 rounded-xl border border-stone-200 bg-stone-100 text-stone-900 text-xs font-bold flex items-center justify-between">
                      <span>2 Verified Rooms for 5 Persons</span>
                      <span className="text-[10px] bg-stone-200 text-stone-800 px-2 py-0.5 rounded uppercase font-extrabold">Organizer Scope</span>
                    </div>
                    <span className="text-[10px] text-stone-500 block mt-0.5">
                      Lodging & meals arranged separately by organizer
                    </span>
                  </div>
                </div>

                {/* Contract Policy & Legal Memorandum */}
                <div className="p-3.5 sm:p-4 bg-stone-100 border border-stone-300 rounded-xl space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-stone-900 uppercase tracking-wide flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-rose-800" />
                      Contract Policy & Legal Memorandum
                    </span>
                    <span className="text-[10px] font-bold bg-stone-200 text-stone-800 px-2 py-0.5 rounded">
                      Included in Agreement
                    </span>
                  </div>

                  <textarea
                    rows={3}
                    value={formData.specialTerms}
                    onChange={(e) => setFormData((prev) => ({ ...prev, specialTerms: e.target.value }))}
                    className="w-full text-xs text-stone-800 leading-relaxed font-normal bg-white p-3 rounded-lg border border-stone-200 focus:outline-hidden focus:border-rose-700"
                  />
                </div>
              </div>

              {/* Technical Riders & Strict AC Checkboxes */}
              <div className="p-4 sm:p-5 bg-stone-50 border border-stone-200 rounded-2xl space-y-3">
                <div className="text-xs font-bold text-stone-900 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-rose-800" />
                  <span>Technical Rider & Safety Policies</span>
                </div>

                <label className="flex items-center gap-2.5 cursor-pointer p-2.5 bg-white border border-stone-200 rounded-xl hover:border-rose-300 transition-colors">
                  <input
                    type="checkbox"
                    checked={formData.soundRiderEnabled}
                    onChange={(e) => setFormData({ ...formData, soundRiderEnabled: e.target.checked })}
                    className="w-4 h-4 rounded-sm text-rose-800 accent-rose-800"
                  />
                  <span className="text-xs text-stone-800 font-semibold">
                    Include Sound Technical Rider (Cordless Mics, FOH PA, Stage Monitors, Audio Playback)
                  </span>
                </label>

                <label className="flex items-center gap-2.5 cursor-pointer p-2.5 bg-white border border-stone-200 rounded-xl hover:border-rose-300 transition-colors">
                  <input
                    type="checkbox"
                    checked={formData.ledRiderEnabled}
                    onChange={(e) => setFormData({ ...formData, ledRiderEnabled: e.target.checked })}
                    className="w-4 h-4 rounded-sm text-rose-800 accent-rose-800"
                  />
                  <span className="text-xs text-stone-800 font-semibold">
                    Include LED, Video & Photography Rider (Live switching, audience emotional reaction capture)
                  </span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer p-3 bg-rose-50/80 border border-rose-300 rounded-xl hover:border-rose-400 transition-colors">
                  <input
                    type="checkbox"
                    checked={formData.mandatoryAcClause}
                    onChange={(e) => setFormData({ ...formData, mandatoryAcClause: e.target.checked })}
                    className="w-4 h-4 rounded-sm text-rose-800 accent-rose-800 mt-0.5 flex-shrink-0"
                  />
                  <div className="space-y-0.5">
                    <span className="text-xs text-rose-950 font-bold block">
                      Strict Hall AC & Vocal Protection Clause
                    </span>
                    <span className="text-[11px] text-rose-900 leading-relaxed block">
                      If poor audio acoustics or failed auditorium AC causes vocal strain or throat damage to Manish Vaghasiya, speaker has full statutory authority to stop session & claim additional damages.
                    </span>
                  </div>
                </label>
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-stone-200">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2.5 text-xs font-bold text-stone-600 hover:text-stone-900 rounded-xl hover:bg-stone-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 bg-rose-800 hover:bg-rose-900 text-white rounded-xl text-xs font-bold shadow-xs transition-colors disabled:opacity-50"
                >
                  {submitting ? 'Generating Agreement...' : editingId ? 'Update Agreement' : 'Generate Agreement Link'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
