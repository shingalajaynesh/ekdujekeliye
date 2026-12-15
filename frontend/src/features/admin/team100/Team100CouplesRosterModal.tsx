import { formatSubmissionTime, getDirectWhatsAppUrl } from './team100Shared';
import React from 'react';
import type { Team100Member, Team100MemberRegistrationsResponse, Team100CoupleRegistration } from '../../../types/team100';
import { PhoneIcon, WhatsappIcon, ExternalLinkIcon, SearchIcon, UsersIcon, CheckCircleIcon } from '../../../components/Icons';

export interface Team100CouplesRosterModalProps {
  selectedMemberForCouples: Team100Member | null;
  setSelectedMemberForCouples: React.Dispatch<React.SetStateAction<Team100Member | null>>;
  memberCouplesData: Team100MemberRegistrationsResponse | null;
  isSuperAdmin: boolean;
  canViewRegistrations: boolean;
  handleOpenInRegistrations: (member: Team100Member) => void;
  couplesSearchQuery: string;
  setCouplesSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  couplesLoading: boolean;
  filteredModalCouples: Team100CoupleRegistration[];
}

export function Team100CouplesRosterModal({ selectedMemberForCouples, setSelectedMemberForCouples, memberCouplesData, isSuperAdmin, canViewRegistrations, handleOpenInRegistrations, couplesSearchQuery, setCouplesSearchQuery, couplesLoading, filteredModalCouples }: Team100CouplesRosterModalProps) {
  return (
    <>
      {/* Registered Couples Roster Modal */}
      {selectedMemberForCouples && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-fade-in overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 relative my-auto max-h-[90vh] flex flex-col">
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-4 border-b border-slate-200 flex-shrink-0">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-50 border border-rose-200 text-rose-800">
                    Ambassador Registrations Roster
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-100 text-slate-700 border border-slate-200">
                    Ref: {selectedMemberForCouples.referralCode}
                  </span>
                </div>
                <h3 className="text-lg font-black text-slate-900 mt-1 flex items-center gap-2">
                  <span>{selectedMemberForCouples.name}</span>
                  <a
                    href={`tel:+91${selectedMemberForCouples.phone}`}
                    className="text-xs font-mono font-bold text-slate-500 hover:text-rose-600 inline-flex items-center gap-0.5"
                    title="Call Ambassador"
                  >
                    <PhoneIcon className="w-3 h-3 text-slate-400" />
                    <span>{selectedMemberForCouples.phone}</span>
                  </a>
                  <a
                    href={getDirectWhatsAppUrl(selectedMemberForCouples.phone)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-emerald-600 hover:text-emerald-700"
                    title="WhatsApp Ambassador"
                  >
                    <WhatsappIcon className="w-3.5 h-3.5" />
                  </a>
                </h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  All couples registered through this ambassador&apos;s direct tier links and referral code.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMemberForCouples(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 font-bold transition-colors cursor-pointer text-sm"
              >
                ✕
              </button>
            </div>

            {/* Quick Metrics Bar & Direct Navigation */}
            <div className="py-3 border-b border-slate-100 flex-shrink-0 flex flex-wrap items-center justify-between gap-3 bg-slate-50/60 -mx-5 sm:-mx-6 px-5 sm:px-6">
              <div className="flex items-center gap-4 flex-wrap text-xs">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 block uppercase">Total Couples</span>
                  <strong className="text-slate-900 text-sm font-black">
                    {memberCouplesData ? memberCouplesData.summary.totalCouples : selectedMemberForCouples.registeredCount}
                  </strong>
                </div>
                <div className="h-6 w-px bg-slate-200" />
                <div>
                  <span className="text-[10px] font-bold text-emerald-600 block uppercase">Confirmed (Paid)</span>
                  <strong className="text-emerald-700 text-sm font-black">
                    {memberCouplesData ? memberCouplesData.summary.confirmedCouples : selectedMemberForCouples.registeredCount}
                  </strong>
                </div>
                <div className="h-6 w-px bg-slate-200" />
                <div>
                  <span className="text-[10px] font-bold text-amber-600 block uppercase">Pending Cash</span>
                  <strong className="text-amber-700 text-sm font-black">
                    {memberCouplesData ? memberCouplesData.summary.pendingCouples : 0}
                  </strong>
                </div>
                {isSuperAdmin && (
                  <>
                    <div className="h-6 w-px bg-slate-200" />
                    <div>
                      <span className="text-[10px] font-bold text-emerald-800 block uppercase">Total Revenue (આવક)</span>
                      <strong className="text-emerald-800 text-sm font-black bg-emerald-100/80 px-2 py-0.5 rounded border border-emerald-200">
                        ₹{(memberCouplesData ? memberCouplesData.summary.totalRevenue : (selectedMemberForCouples.totalRevenue || 0)).toLocaleString('en-IN')}
                      </strong>
                    </div>
                  </>
                )}
              </div>

              {canViewRegistrations && (
                <button
                  type="button"
                  onClick={() => handleOpenInRegistrations(selectedMemberForCouples)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer ml-auto"
                  title="Filter and manage these couples directly in the Registrations tab"
                >
                  <span>Open in Registrations Tab</span>
                  <ExternalLinkIcon className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* In-Modal Search Toolbar */}
            <div className="pt-3 pb-2 flex-shrink-0">
              <div className="relative">
                <SearchIcon className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search couple by husband name, wife name, phone, or token ID..."
                  value={couplesSearchQuery}
                  onChange={(e) => setCouplesSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all"
                />
              </div>
            </div>

            {/* Couples List Container */}
            <div className="flex-1 overflow-y-auto min-h-[220px] max-h-[50vh] pr-1 divide-y divide-slate-100">
              {couplesLoading ? (
                <div className="py-16 text-center space-y-2">
                  <div className="w-7 h-7 border-3 border-rose-600 border-t-transparent rounded-full animate-spin mx-auto" />
                  <p className="text-xs font-bold text-slate-500">Loading couples roster for {selectedMemberForCouples.name}...</p>
                </div>
              ) : filteredModalCouples.length === 0 ? (
                <div className="py-16 text-center space-y-2">
                  <div className="w-10 h-10 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
                    <UsersIcon className="w-5 h-5" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-800">
                    {couplesSearchQuery ? 'No matching couples found' : 'No Registrations Yet'}
                  </h4>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    {couplesSearchQuery
                      ? 'Try searching with a different name or phone number.'
                      : `When couples register via ${selectedMemberForCouples.name}'s referral links, their full details and payment status will appear here.`}
                  </p>
                </div>
              ) : (
                <div className="space-y-2 pt-1">
                  {filteredModalCouples.map((c) => {
                    const isPaid = c.paymentStatus === 'captured' || c.status === 'approved';
                    const cleanPhone = String(c.phoneNumber || c.husbandPhone || '').replace(/\D/g, '').slice(-10);
                    return (
                      <div
                        key={c.inquiryId}
                        className="p-3 rounded-xl border border-slate-200/80 bg-white hover:bg-slate-50/70 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        {/* Token ID & Couple Name */}
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono font-extrabold text-xs px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
                              {c.inquiryId}
                            </span>
                            <span className="text-[10px] font-bold bg-amber-50 text-amber-900 border border-amber-200 px-1.5 py-0.5 rounded">
                              {c.zoneName || 'Heartbeat'}
                            </span>
                            {c.promoCode && (
                              <span className="text-[9px] font-mono font-semibold px-1 py-0.5 bg-slate-100 text-slate-600 rounded border border-slate-200">
                                {c.promoCode}
                              </span>
                            )}
                          </div>
                          <h4 className="font-extrabold text-slate-900 text-sm">
                            {c.husbandName} &amp; {c.wifeName} {c.surname ? `(${c.surname})` : ''}
                          </h4>
                          <span className="text-[10px] text-slate-400 block font-medium">
                            Registered: {formatSubmissionTime(c.createdAt)}
                          </span>
                        </div>

                        {/* Contact & Payment Status */}
                        <div className="flex items-center gap-3 sm:text-right flex-wrap sm:flex-nowrap">
                          {/* Phone & WhatsApp */}
                          <div className="space-y-1">
                            <a
                              href={`tel:+91${cleanPhone}`}
                              className="font-mono font-bold text-xs text-slate-900 hover:text-rose-600 flex items-center sm:justify-end gap-1 transition-colors"
                            >
                              <PhoneIcon className="w-3 h-3 text-slate-400" />
                              <span>{cleanPhone || c.phoneNumber}</span>
                            </a>
                            <a
                              href={getDirectWhatsAppUrl(cleanPhone)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 rounded border border-emerald-200 transition-colors"
                              title="Chat on WhatsApp"
                            >
                              <WhatsappIcon className="w-3 h-3 text-emerald-600" />
                              <span>WhatsApp</span>
                            </a>
                          </div>

                          {/* Payment & Amount Pill */}
                          <div className="space-y-1 sm:min-w-[110px] text-left sm:text-right">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase whitespace-nowrap ${
                                isPaid
                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border border-amber-300'
                              }`}
                            >
                              {isPaid ? <CheckCircleIcon className="w-3 h-3 text-emerald-600" /> : <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />}
                              <span>{isSuperAdmin && Boolean(c.amount) ? `₹${c.amount.toLocaleString('en-IN')} ` : ''}{isPaid ? 'PAID' : 'PENDING'}</span>
                            </span>
                            <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded border bg-amber-50 border-amber-300 text-amber-950 block text-center whitespace-nowrap shadow-2xs">
                              {c.paymentProvider === 'cash' || c.paymentProvider === 'manual' || (c.paymentProvider === 'razorpay' && !c.promoCode?.startsWith('pay_'))
                                ? `CASH: ${selectedMemberForCouples.name.toUpperCase()}`
                                : c.paymentProvider.toUpperCase()}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 flex-shrink-0">
              <span>
                Showing {filteredModalCouples.length} of {memberCouplesData?.registrations.length || 0} couples
              </span>
              <button
                type="button"
                onClick={() => setSelectedMemberForCouples(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-colors cursor-pointer"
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
