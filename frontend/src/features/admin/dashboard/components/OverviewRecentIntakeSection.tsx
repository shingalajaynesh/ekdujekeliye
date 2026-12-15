'use client';

import React from 'react';
import { DashboardSummary } from '../../../../services/admin/dashboardApi';
import { useAdmin } from '../../context/AdminContext';

export type IntakeFeedFilter = 'all' | 'missing_photo' | 'pending' | 'approved';
/** Overview section 7: latest submissions with search and filter (filter state lives in the parent so section 6 can set it). */
export interface OverviewRecentIntakeSectionProps {
  canViewRegistrations: boolean;
  handleInspectSubmission: (inquiryId?: string) => void;
  intakeFilter: IntakeFeedFilter;
  intakeSearchQuery: string;
  recentSubmissions: DashboardSummary['recentSubmissions'];
  roleAccentBtn: string;
  roleAccentPill: string;
  roleAccentText: string;
  roleBadgeInverted: string;
  setIntakeFilter: React.Dispatch<React.SetStateAction<IntakeFeedFilter>>;
  setIntakeSearchQuery: React.Dispatch<React.SetStateAction<string>>;
}

export const OverviewRecentIntakeSection: React.FC<OverviewRecentIntakeSectionProps> = ({ canViewRegistrations, handleInspectSubmission, intakeFilter, intakeSearchQuery, recentSubmissions, roleAccentBtn, roleAccentPill, roleAccentText, roleBadgeInverted, setIntakeFilter, setIntakeSearchQuery }) => {
  const { setActiveSection, programs } = useAdmin();
  const safeRecentSubmissions = React.useMemo(() => {
    return Array.isArray(recentSubmissions) ? recentSubmissions.filter(Boolean) : [];
  }, [recentSubmissions]);

  const filteredSubmissions = React.useMemo(() => {
    if (!safeRecentSubmissions || safeRecentSubmissions.length === 0) return [];
    return safeRecentSubmissions.filter((sub) => {
      if (!sub) return false;
      if (intakeSearchQuery.trim()) {
        const q = intakeSearchQuery.toLowerCase().trim();
        const couple = String(sub.coupleName || `${sub.husbandName || ''} ${sub.wifeName || ''} ${sub.partner1Name || ''} ${sub.partner2Name || ''}`).toLowerCase();
        const token = String(sub.inquiryId || '').toLowerCase();
        const city = String(sub.city || '').toLowerCase();
        const phone = String(sub.phoneNumber || '');
        if (!couple.includes(q) && !token.includes(q) && !city.includes(q) && !phone.includes(q)) {
          return false;
        }
      }
      const photoStr = typeof sub.couplePhoto === 'string' ? sub.couplePhoto : '';
      const isPhotoMissing = !photoStr || photoStr === '/sample_couple.png' || photoStr.includes('sample_couple');
      if (intakeFilter === 'missing_photo') {
        return isPhotoMissing;
      }
      if (intakeFilter === 'pending') {
        return sub.status === 'pending';
      }
      if (intakeFilter === 'approved') {
        return sub.status === 'approved';
      }
      return true;
    });
  }, [safeRecentSubmissions, intakeSearchQuery, intakeFilter]);

  const enrichedSubmissions = React.useMemo(() => {
    return filteredSubmissions.map((sub) => {
      const coupleDisplayName =
        sub.coupleName ||
        (sub.husbandName && sub.wifeName
          ? `${sub.husbandName} & ${sub.wifeName}`
          : sub.partner1Name && sub.partner2Name
            ? `${sub.partner1Name} & ${sub.partner2Name}`
            : 'Couple');
      const photoStr = typeof sub.couplePhoto === 'string' ? sub.couplePhoto : '';
      const isPhotoMissing = !photoStr || photoStr === '/sample_couple.png' || photoStr.includes('sample_couple');
      const rawPhone = sub.phoneNumber ? String(sub.phoneNumber) : '';
      const cleanPhone = rawPhone ? rawPhone.replace(/\D/g, '').slice(-10) : '';
      // Name the couple's own event; never a fixed event name.
      const eventName = programs.find((p) => p.id === sub.programId || p.slug === sub.programId)?.name;
      const waPhotoReminderUrl = cleanPhone
        ? `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(
          `Namaste ${coupleDisplayName},\n\nGreetings from Ek Duje Ke Liye. To finalize and print your official pass for ${eventName || 'the seminar'}, please upload your couple photo here:\nhttps://www.ekdujekeliye.in/pass/${sub.inquiryId || ''}\n\nWarm regards,\nEk Duje Ke Liye Team`
        )}`
        : null;
      const isCaptured = sub.paymentStatus === 'captured' || sub.paymentStatus === 'paid' || sub.status === 'approved' || Boolean(sub.isVip);
      const isFailed = sub.paymentStatus === 'failed';
      return {
        sub,
        coupleDisplayName,
        isPhotoMissing,
        waPhotoReminderUrl,
        isCaptured,
        isFailed
      };
    });
  }, [filteredSubmissions, programs]);

  // 7. Live Recent Registration Intake Stream
  return (
    <div id="live-intake-feed" className="bg-white border border-stone-200/90 rounded-2xl p-4 sm:p-6 shadow-xs space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-stone-100">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-stone-600 bg-stone-100 px-2.5 py-0.5 rounded-lg border border-stone-200">
              Live Intake Feed
            </span>
            <span className="text-xs font-semibold text-stone-500">
              Showing {enrichedSubmissions.length} of {recentSubmissions?.length || 0} recent submissions
            </span>
          </div>
          <h3 className="text-base font-extrabold text-stone-900 tracking-tight mt-1">
            Recent Couple Submissions & Photo Readiness
          </h3>
        </div>
        <div className="flex items-center gap-2">
          {canViewRegistrations && (
            <button
              type="button"
              onClick={() => setActiveSection('registrations')}
              className={`inline-flex items-center gap-1.5 text-xs font-extrabold hover:underline cursor-pointer whitespace-nowrap min-h-[36px] ${roleAccentText}`}
            >
              <span>View All Registrations</span>
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Filter Pills & Live Search Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: 'All Submissions', count: safeRecentSubmissions.length },
            { id: 'pending', label: 'Pending Review', count: safeRecentSubmissions.filter((s) => s?.status === 'pending').length },
            { id: 'approved', label: 'Approved Passes', count: safeRecentSubmissions.filter((s) => s?.status === 'approved').length },
            {
              id: 'missing_photo',
              label: 'Missing Photos',
              count: safeRecentSubmissions.filter((s) => {
                const photoStr = typeof s?.couplePhoto === 'string' ? s.couplePhoto : '';
                return !photoStr || photoStr === '/sample_couple.png' || photoStr.includes('sample_couple');
              }).length
            }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setIntakeFilter(tab.id as any)}
              className={`px-3 py-1.5 min-h-[38px] sm:min-h-[34px] rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${intakeFilter === tab.id
                  ? `${roleAccentBtn} shadow-2xs font-extrabold`
                  : 'bg-stone-50 hover:bg-stone-100 text-stone-700 border border-stone-200'
                }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono font-black ${intakeFilter === tab.id
                    ? roleBadgeInverted
                    : tab.id === 'missing_photo' && tab.count > 0
                      ? 'bg-rose-100 text-[#881337]'
                      : 'bg-stone-200 text-stone-700'
                  }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* Quick Search Box */}
        <div className="relative w-full sm:w-64 lg:w-72">
          <input
            type="text"
            value={intakeSearchQuery}
            onChange={(e) => setIntakeSearchQuery(e.target.value)}
            placeholder="Search couple, token, city, phone..."
            className="w-full min-h-[42px] sm:min-h-[38px] text-base md:text-xs font-semibold px-3 py-1.5 pl-8 pr-8 rounded-xl border border-stone-200 bg-stone-50 text-stone-800 placeholder-stone-400 focus:outline-hidden focus:border-[#881337] focus:bg-white transition-all"
          />
          <svg
            className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          {intakeSearchQuery && (
            <button
              type="button"
              onClick={() => setIntakeSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 text-xs font-bold w-6 h-6 flex items-center justify-center cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Submissions Responsive Feed (Cards < lg, Table lg+) */}
      {enrichedSubmissions.length > 0 ? (
        <>
          {/* Mobile & Tablet Card Feed */}
          <div className="lg:hidden space-y-2.5">
            {enrichedSubmissions.map(({ sub, coupleDisplayName, isPhotoMissing, waPhotoReminderUrl, isCaptured, isFailed }) => (
              <div
                key={`card-${sub.inquiryId}`}
                className="p-3.5 rounded-xl border border-stone-200 bg-stone-50/50 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-extrabold text-stone-900">
                        {sub.inquiryId}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white text-stone-700 border border-stone-200">
                        {sub.zoneName || (sub.isVip ? 'VIP Tier' : 'Standard')}
                      </span>
                    </div>
                    <div className="font-extrabold text-sm text-stone-900 mt-1 truncate">
                      {coupleDisplayName}
                    </div>
                    <div className="text-[11px] font-mono text-stone-500 flex items-center gap-2 flex-wrap">
                      {sub.phoneNumber && <span>{sub.phoneNumber}</span>}
                      <span>&bull;</span>
                      <span className="font-sans font-semibold">{sub.city || '—'}</span>
                    </div>
                  </div>

                  <span
                    className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full shrink-0 ${sub.status === 'approved'
                        ? 'bg-emerald-50 text-[#047857] border border-emerald-200'
                        : sub.status === 'rejected'
                          ? 'bg-rose-50 text-[#9F1239] border border-rose-200'
                          : 'bg-amber-50 text-[#D97706] border border-amber-200'
                      }`}
                  >
                    {sub.status}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {isPhotoMissing ? (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-50 text-[#9F1239] border border-rose-200 inline-flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#9F1239]" />
                      Photo Missing
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-[#047857] border border-emerald-200 inline-flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#047857]" />
                      Photo Ready
                    </span>
                  )}

                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      isCaptured
                        ? 'bg-emerald-50 text-[#047857] border border-emerald-200'
                        : isFailed
                          ? 'bg-rose-50 text-[#9F1239] border border-rose-200'
                          : 'bg-amber-50 text-[#D97706] border border-amber-200'
                    }`}
                  >
                    {isCaptured ? 'Paid / Captured' : isFailed ? 'Payment Failed' : 'Payment Pending'}
                  </span>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-200/70">
                  {isPhotoMissing && waPhotoReminderUrl && (
                    <a
                      href={waPhotoReminderUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 sm:flex-initial min-h-[40px] text-xs font-bold text-[#047857] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 rounded-xl transition-all inline-flex items-center justify-center gap-1.5"
                      title="Send WhatsApp photo upload reminder to couple"
                    >
                      <span>Request Photo</span>
                      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 19.5l15-15m0 0H8.25m11.25 0v11.25" />
                      </svg>
                    </a>
                  )}
                  {canViewRegistrations && (
                    <button
                      type="button"
                      onClick={() => handleInspectSubmission(sub.inquiryId)}
                      className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer inline-flex items-center justify-center gap-1 ${roleAccentPill} border`}
                    >
                      Inspect →
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden lg:block overflow-x-auto border border-stone-200 rounded-xl">
            <table className="w-full text-left text-xs min-w-[700px]">
              <thead className="bg-stone-100 text-stone-700 font-extrabold uppercase text-[10px] tracking-wider border-b border-stone-200">
                <tr>
                  <th className="py-2.5 px-3.5 whitespace-nowrap">Token ID</th>
                  <th className="py-2.5 px-3.5 whitespace-nowrap">Couple Name & Contact</th>
                  <th className="py-2.5 px-3.5 whitespace-nowrap">City</th>
                  <th className="py-2.5 px-3.5 whitespace-nowrap">Ticket Tier</th>
                  <th className="py-2.5 px-3.5 whitespace-nowrap">Photo Status</th>
                  <th className="py-2.5 px-3.5 whitespace-nowrap">Payment</th>
                  <th className="py-2.5 px-3.5 whitespace-nowrap">Status</th>
                  <th className="py-2.5 px-3.5 text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 font-medium text-stone-700">
                {enrichedSubmissions.map(({ sub, coupleDisplayName, isPhotoMissing, waPhotoReminderUrl, isCaptured, isFailed }) => (
                  <tr key={sub.inquiryId} className="hover:bg-stone-50 transition-colors">
                    <td className="py-2.5 px-3.5 font-mono font-bold text-stone-900 whitespace-nowrap">
                      {sub.inquiryId}
                    </td>
                    <td className="py-2.5 px-3.5 whitespace-nowrap">
                      <div className="font-bold text-stone-900">{coupleDisplayName}</div>
                      {sub.phoneNumber && (
                        <div className="text-[11px] font-mono text-stone-500">{sub.phoneNumber}</div>
                      )}
                    </td>
                    <td className="py-2.5 px-3.5 text-stone-600 whitespace-nowrap">
                      {sub.city || '—'}
                    </td>
                    <td className="py-2.5 px-3.5 whitespace-nowrap">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-stone-100 text-stone-800 border border-stone-200 whitespace-nowrap">
                        {sub.zoneName || (sub.isVip ? 'VIP Tier' : 'Standard')}
                      </span>
                    </td>
                    <td className="py-2.5 px-3.5 whitespace-nowrap">
                      {isPhotoMissing ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-50 text-[#9F1239] border border-rose-200 whitespace-nowrap inline-flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#9F1239]" />
                          Photo Missing
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-[#047857] border border-emerald-200 whitespace-nowrap inline-flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#047857]" />
                          Photo Ready
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3.5 whitespace-nowrap">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap ${
                          isCaptured
                            ? 'bg-emerald-50 text-[#047857] border border-emerald-200'
                            : isFailed
                              ? 'bg-rose-50 text-[#9F1239] border border-rose-200'
                              : 'bg-amber-50 text-[#D97706] border border-amber-200'
                        }`}
                      >
                        {isCaptured ? 'Captured' : isFailed ? 'Failed' : 'Pending'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3.5 whitespace-nowrap">
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full whitespace-nowrap ${sub.status === 'approved'
                            ? 'bg-emerald-50 text-[#047857] border border-emerald-200'
                            : sub.status === 'rejected'
                              ? 'bg-rose-50 text-[#9F1239] border border-rose-200'
                              : 'bg-amber-50 text-[#D97706] border border-amber-200'
                          }`}
                      >
                        {sub.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2">
                        {isPhotoMissing && waPhotoReminderUrl && (
                          <a
                            href={waPhotoReminderUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[10px] font-bold text-[#047857] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2 py-1 rounded-md transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1"
                            title="Send WhatsApp photo upload reminder to couple"
                          >
                            <span>Request Photo</span>
                            <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 19.5l15-15m0 0H8.25m11.25 0v11.25" />
                            </svg>
                          </a>
                        )}
                        {canViewRegistrations && (
                          <button
                            type="button"
                            onClick={() => handleInspectSubmission(sub.inquiryId)}
                            className={`text-[11px] font-extrabold hover:underline cursor-pointer whitespace-nowrap ${roleAccentText}`}
                          >
                            Inspect →
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <div className="text-center py-8 text-xs text-stone-500 font-medium bg-stone-50 rounded-xl border border-stone-200 space-y-2">
          <div>No couple registrations match the selected filter criteria.</div>
          {(intakeFilter !== 'all' || intakeSearchQuery) && (
            <button
              type="button"
              onClick={() => {
                setIntakeFilter('all');
                setIntakeSearchQuery('');
              }}
              className={`text-xs font-bold hover:underline cursor-pointer ${roleAccentText}`}
            >
              Reset Filters
            </button>
          )}
        </div>
      )}
    </div>
  );
};
