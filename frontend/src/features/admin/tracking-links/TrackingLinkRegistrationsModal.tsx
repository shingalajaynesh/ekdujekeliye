import React from 'react';
import type { TrackingLink, TrackingRegistrationItem } from '../../../types/tracking';
import { XIcon, SearchIcon } from '../../../components/Icons';

export interface TrackingLinkRegistrationsModalProps {
  selectedLinkForRegistrations: TrackingLink | null;
  registrations: TrackingRegistrationItem[];
  setSelectedLinkForRegistrations: React.Dispatch<React.SetStateAction<TrackingLink | null>>;
  regSearchQuery: string;
  setRegSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  loadingRegistrations: boolean;
  filteredModalRegistrations: TrackingRegistrationItem[];
}

export function TrackingLinkRegistrationsModal({ selectedLinkForRegistrations, registrations, setSelectedLinkForRegistrations, regSearchQuery, setRegSearchQuery, loadingRegistrations, filteredModalRegistrations }: TrackingLinkRegistrationsModalProps) {
  return (
    <>
      {/* VIEW REGISTRATIONS MODAL */}
      {selectedLinkForRegistrations && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-4xl w-full p-6 space-y-5 shadow-2xl border border-slate-200 relative max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-3.5 border-b border-slate-200">
              <div className="space-y-0.5">
                <h3 className="text-base font-black text-slate-900">
                  Registered Couples: {selectedLinkForRegistrations.name}
                </h3>
                <p className="text-xs text-slate-500 font-mono">
                  Code: {selectedLinkForRegistrations.code} &bull; Total: {registrations.length} registrations
                </p>
              </div>
              <button
                onClick={() => setSelectedLinkForRegistrations(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition cursor-pointer"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            {/* Filter */}
            <div className="relative">
              <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={regSearchQuery}
                onChange={e => setRegSearchQuery(e.target.value)}
                placeholder="Search registered couples by name, phone, or token..."
                className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-rose-500"
              />
            </div>

            {/* Table */}
            <div className="overflow-y-auto flex-1 border border-slate-200 rounded-xl">
              {loadingRegistrations ? (
                <div className="p-8 text-center text-xs text-slate-500 font-bold">
                  વિગતો લોડ થઈ રહી છે...
                </div>
              ) : filteredModalRegistrations.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  આ ટ્રેકિંગ લિંક પર હજી કોઈ રજીસ્ટ્રેશન નોંધાયું નથી.
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 sticky top-0 border-b border-slate-200">
                    <tr className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 px-3">Inquiry ID</th>
                      <th className="py-2.5 px-3">Couple Name</th>
                      <th className="py-2.5 px-3">Phone</th>
                      <th className="py-2.5 px-3">Amount</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredModalRegistrations.map(r => (
                      <tr key={r.inquiryId} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-mono font-bold text-rose-700">{r.inquiryId}</td>
                        <td className="py-2.5 px-3 font-bold text-slate-900">{r.coupleName}</td>
                        <td className="py-2.5 px-3 text-slate-600">{r.phone}</td>
                        <td className="py-2.5 px-3 font-bold text-emerald-700">₹{r.amount}</td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold text-[10px] uppercase border ${
                              r.paymentStatus === 'captured' || r.status === 'approved'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {r.paymentStatus === 'captured' || r.status === 'approved' ? 'Confirmed' : 'Pending'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-500 text-[10px]">
                          {r.registeredAt ? new Date(r.registeredAt).toLocaleDateString('en-IN') : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSelectedLinkForRegistrations(null)}
                className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800 transition cursor-pointer"
              >
                બંધ કરો
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
