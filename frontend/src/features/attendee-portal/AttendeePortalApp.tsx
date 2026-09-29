'use client';

import React, { useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useAttendeeDashboard } from './hooks/useAttendeeDashboard';
import { DashboardHeader } from './components/DashboardHeader';
import { DashboardSidebar } from './components/DashboardSidebar';
import { DashboardBottomNav } from './components/DashboardBottomNav';
import { HomeSection } from './components/HomeSection';
import { PassesSection } from './components/PassesSection';
import { ActivitiesSection } from './components/ActivitiesSection';
import { PaymentsSection } from './components/PaymentsSection';
import { MemoriesSection } from './components/MemoriesSection';
import { HistorySection } from './components/HistorySection';
import { ProfileSection } from './components/ProfileSection';
import { SupportSection } from './components/SupportSection';
import { AttendeeDashboardData, DashboardSection } from './types';
import { LanguageProvider, usePortalLanguage } from './i18n/LanguageContext';
import { SearchIcon, ChevronRightIcon, LockIcon, ShieldCheckIcon } from '@/components/Icons';
import './portal.css';

// 1. Loading & Error View (Rendered when data is null)
function AttendeePortalLoadingView({
  loading,
  error,
  reload
}: {
  loading: boolean;
  error: string;
  reload: () => void;
}) {
  const { t } = usePortalLanguage();

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-stone-900 font-sans selection:bg-rose-500/20 selection:text-rose-900 relative overflow-x-hidden flex items-center justify-center p-4">
      {/* Subtle Warm Luxury Ambient Glows */}
      <div
        className="fixed inset-0 pointer-events-none z-0 opacity-70"
        style={{
          backgroundImage: `
            radial-gradient(ellipse 65% 55% at 25% 10%, rgba(254, 205, 211, 0.45) 0%, transparent 70%),
            radial-gradient(ellipse 55% 45% at 85% 35%, rgba(254, 243, 199, 0.45) 0%, transparent 70%),
            radial-gradient(ellipse 60% 50% at 10% 85%, rgba(254, 215, 170, 0.35) 0%, transparent 70%)
          `,
          willChange: 'transform',
          transform: 'translateZ(0)'
        }}
      />

      <main className="relative z-10 w-full max-w-md bg-white border border-stone-200/80 rounded-3xl p-8 sm:p-10 shadow-2xl shadow-stone-900/10 text-center space-y-6">
        <Link href="/" className="inline-block hover:scale-105 active:scale-95 transition-transform touch-manipulation">
          <Image
            width={56}
            height={56}
            src="/logo.png"
            alt="Ek Duje Ke Liye"
            className="mx-auto"
            priority
          />
        </Link>

        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
            {loading ? t.common.loading : 'Account Unavailable'}
          </h1>
          <p
            role={error ? 'alert' : 'status'}
            className="text-stone-600 text-sm leading-relaxed"
          >
            {error || t.common.welcomeSubtitle}
          </p>
        </div>

        {loading ? (
          <div className="py-4">
            <div className="w-8 h-8 border-3 border-rose-600 border-t-transparent rounded-full animate-spin mx-auto" />
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={reload}
              className="w-full sm:w-auto px-6 py-3 bg-rose-600 hover:bg-rose-700 text-white font-extrabold rounded-2xl transition-all shadow-md shadow-rose-600/25 text-xs uppercase tracking-wider cursor-pointer touch-manipulation active:scale-95"
            >
              {t.common.tryAgain}
            </button>
            <Link
              href="/login"
              className="w-full sm:w-auto px-6 py-3 bg-white hover:bg-stone-50 text-stone-700 font-bold border border-stone-200 rounded-2xl text-xs uppercase tracking-wider transition-all touch-manipulation active:scale-95"
            >
              Sign In
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}

// 2. Outer Number Guard View (When non-couple number attempts to open full dashboard)
function AttendeePortalOuterGuardView({
  outerPhone,
  onSwitchAccount
}: {
  outerPhone?: string;
  onSwitchAccount: () => void;
}) {
  return (
    <div className="min-h-screen bg-[#FAF9F6] text-stone-900 font-sans selection:bg-rose-500/20 selection:text-rose-900 relative overflow-x-hidden flex items-center justify-center p-4">
      {/* Subtle Warm Luxury Ambient Glows */}
      <div
        className="fixed inset-0 pointer-events-none z-0 opacity-70"
        style={{
          backgroundImage: `
            radial-gradient(ellipse 65% 55% at 25% 10%, rgba(254, 205, 211, 0.45) 0%, transparent 70%),
            radial-gradient(ellipse 55% 45% at 85% 35%, rgba(254, 243, 199, 0.45) 0%, transparent 70%),
            radial-gradient(ellipse 60% 50% at 10% 85%, rgba(254, 215, 170, 0.35) 0%, transparent 70%)
          `,
          willChange: 'transform',
          transform: 'translateZ(0)'
        }}
      />

      <main className="relative z-10 w-full max-w-lg bg-white border border-stone-200/90 rounded-3xl p-6 sm:p-8 shadow-2xl shadow-stone-900/10 text-center space-y-6">
        <Link href="/" className="inline-block hover:scale-105 active:scale-95 transition-transform touch-manipulation">
          <Image
            width={56}
            height={56}
            src="/logo.png"
            alt="Ek Duje Ke Liye"
            className="mx-auto"
            priority
          />
        </Link>

        {/* Lock & Security Header */}
        <div className="space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200/80 text-amber-700 flex items-center justify-center mx-auto shadow-xs">
            <LockIcon className="w-6 h-6" />
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-stone-900 tracking-tight">
            Couple Privacy Protected
          </h1>
          <p className="text-stone-600 text-xs sm:text-sm leading-relaxed max-w-md mx-auto">
            The full couple dashboard contains private memories, ticket history, and booking details. To access this dashboard, please log in with one of the registered couple credentials.
          </p>
        </div>

        {/* Current outer phone badge */}
        {outerPhone && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-stone-100 text-stone-600 text-xs font-mono font-medium">
            <span>Current Number:</span>
            <span className="font-bold text-stone-900">{outerPhone}</span>
            <span className="text-[10px] text-amber-700 bg-amber-100/80 px-1.5 py-0.5 rounded font-sans font-bold">External</span>
          </div>
        )}

        {/* 4 Authorized Ways to Log In */}
        <div className="bg-stone-50 border border-stone-200/80 rounded-2xl p-4 text-left space-y-3">
          <h3 className="text-xs font-extrabold text-stone-900 uppercase tracking-wider flex items-center gap-1.5">
            <ShieldCheckIcon className="w-4 h-4 text-emerald-600" />
            4 Authorized Login Credentials:
          </h3>
          <ul className="space-y-2 text-xs text-stone-600">
            <li className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-rose-100 text-rose-700 font-bold flex items-center justify-center text-[11px] shrink-0">1</span>
              <span><strong>Husband’s Mobile Number</strong> (Registered with booking)</span>
            </li>
            <li className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-rose-100 text-rose-700 font-bold flex items-center justify-center text-[11px] shrink-0">2</span>
              <span><strong>Wife’s Mobile Number</strong> (Registered with booking)</span>
            </li>
            <li className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-rose-100 text-rose-700 font-bold flex items-center justify-center text-[11px] shrink-0">3</span>
              <span><strong>Primary Contact Mobile Number</strong> (Used at checkout)</span>
            </li>
            <li className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-rose-100 text-rose-700 font-bold flex items-center justify-center text-[11px] shrink-0">4</span>
              <span><strong>Registered Couple Email ID</strong> (Google One-Tap / OTP)</span>
            </li>
          </ul>
          <p className="text-[11px] text-stone-500 pt-1 border-t border-stone-200/60 leading-normal">
            * Note: Direct event passes and digital invitation links remain open to any mobile number with the direct link.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={onSwitchAccount}
            className="w-full sm:w-auto px-6 py-3 bg-rose-600 hover:bg-rose-700 text-white font-extrabold rounded-2xl transition-all shadow-md shadow-rose-600/25 text-xs uppercase tracking-wider cursor-pointer touch-manipulation active:scale-95"
          >
            Log In With Couple Number
          </button>
          <Link
            href="/"
            className="w-full sm:w-auto px-6 py-3 bg-white hover:bg-stone-50 text-stone-700 font-bold border border-stone-200 rounded-2xl text-xs uppercase tracking-wider transition-all touch-manipulation active:scale-95 text-center"
          >
            Back to Home
          </Link>
        </div>
      </main>
    </div>
  );
}

// 3. Loaded Dashboard View (Runs hooks unconditionally with guaranteed non-null data)
function AttendeePortalDashboardView({
  dashboard,
  data
}: {
  dashboard: ReturnType<typeof useAttendeeDashboard>;
  data: AttendeeDashboardData;
}) {
  const { t, sectionLabels } = usePortalLanguage();
  const {
    loading,
    error,
    activeSection,
    setActiveSection,
    searchQuery,
    setSearchQuery,
    matches,
    handleLogout,
    reload,
    loadMore
  } = dashboard;

  // Unconditional memoized data projections
  const all = useMemo(
    () => [...data.activePasses, ...data.pastEvents],
    [data.activePasses, data.pastEvents]
  );

  const hidden = data.portal.hiddenSections;

  const visibleSections = useMemo(
    () =>
      data.portal.sectionOrder.filter(
        s => s in sectionLabels && !hidden.includes(s)
      ) as DashboardSection[],
    [data.portal.sectionOrder, sectionLabels, hidden]
  );

  const tickets = useMemo(
    () =>
      all.filter(t =>
        matches([t.coupleName, t.programName, t.inquiryId, t.city].join(' '))
      ),
    [all, matches]
  );

  const filteredTransactions = useMemo(
    () =>
      (data.transactions || []).filter(tr =>
        matches([tr.programName, tr.inquiryId, tr.paymentId, tr.utr].join(' '))
      ),
    [data.transactions, matches]
  );

  const pastTickets = useMemo(
    () => tickets.filter(t => t.isPast),
    [tickets]
  );

  const searchable = ['passes', 'history', 'memories', 'payments'].includes(activeSection);

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-stone-900 font-sans selection:bg-rose-500/20 selection:text-rose-900 relative overflow-x-hidden flex flex-col justify-between">
      {/* Subtle Warm Luxury Ambient Glows (Native GPU Vector Gradients) */}
      <div
        className="fixed inset-0 pointer-events-none z-0 opacity-70"
        style={{
          backgroundImage: `
            radial-gradient(ellipse 65% 55% at 25% 10%, rgba(254, 205, 211, 0.45) 0%, transparent 70%),
            radial-gradient(ellipse 55% 45% at 85% 35%, rgba(254, 243, 199, 0.45) 0%, transparent 70%),
            radial-gradient(ellipse 60% 50% at 10% 85%, rgba(254, 215, 170, 0.35) 0%, transparent 70%)
          `,
          willChange: 'transform',
          transform: 'translateZ(0)'
        }}
      />

      {/* Main App Content Container */}
      <div className="relative z-10 w-full">
        {/* Top Navbar */}
        <DashboardHeader user={data.user} onLogout={handleLogout} />

        {/* Dashboard Shell Layout */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-6 sm:py-8">
          <div className="flex flex-col lg:flex-row gap-6 sm:gap-8 items-start">
            {/* Left Sidebar (Sticky on Desktop) */}
            <DashboardSidebar
              activeSection={activeSection}
              onSelectSection={setActiveSection}
              sections={visibleSections}
            />

            {/* Center Main Stage (Optimized with bottom safe spacing for mobile nav) */}
            <main className="flex-1 w-full space-y-6 pb-28 lg:pb-12" id="couple-content">
              {/* Alert Notification */}
              {error && (
                <div
                  role="alert"
                  className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-800 text-xs sm:text-sm font-semibold flex items-center justify-between gap-3 shadow-xs"
                >
                  <span>{error}</span>
                  <button
                    type="button"
                    onClick={reload}
                    className="underline uppercase font-bold text-xs tracking-wider cursor-pointer touch-manipulation"
                  >
                    {t.common.retry}
                  </button>
                </div>
              )}

              {/* Dynamic Quick Search Filter */}
              {searchable && (
                <div className="bg-white border border-stone-200/80 rounded-2xl p-3 sm:p-4 shadow-xs">
                  <div className="relative">
                    <SearchIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400 pointer-events-none" />
                    <input
                      type="search"
                      autoComplete="off"
                      spellCheck="false"
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      placeholder={`${t.common.searchPlaceholder} (${sectionLabels[activeSection] || ''})...`}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-stone-200 bg-stone-50/60 text-stone-900 text-xs sm:text-sm focus:border-rose-500 focus:bg-white focus:outline-none transition-all placeholder:text-stone-400"
                    />
                  </div>
                </div>
              )}

              {/* Core High-Frequency Sections Kept Responsive */}
              <div className={activeSection === 'home' ? 'block' : 'hidden'}>
                <HomeSection data={data} onNavigate={setActiveSection} />
              </div>

              <div className={activeSection === 'passes' ? 'block' : 'hidden'}>
                <PassesSection tickets={tickets} />
              </div>

              {!hidden.includes('activities') && (
                <div className={activeSection === 'activities' ? 'block' : 'hidden'}>
                  <ActivitiesSection tickets={all} />
                </div>
              )}

              {hidden.includes(activeSection) && (
                <div className="bg-white border border-stone-200/80 rounded-3xl p-8 text-center text-stone-600 text-sm font-medium">
                  This section is currently unavailable. Your existing records are preserved.
                </div>
              )}

              {activeSection === 'payments' && (
                <PaymentsSection
                  transactions={filteredTransactions}
                  brandName={data.support.brandName}
                  truncated={data.transactionsTruncated}
                />
              )}

              {activeSection === 'memories' && !hidden.includes('memories') && (
                <MemoriesSection tickets={tickets} />
              )}

              {activeSection === 'history' && !hidden.includes('history') && (
                <HistorySection tickets={pastTickets} />
              )}

              {activeSection === 'profile' && (
                <ProfileSection
                  user={data.user}
                  tickets={all}
                  onLogout={handleLogout}
                />
              )}

              {activeSection === 'support' && (
                <SupportSection support={data.support} tickets={all} />
              )}

              {/* Mobile "More" Hub */}
              {activeSection === 'more' && (
                <div className="space-y-4">
                  <h1 className="text-2xl font-extrabold text-stone-900 px-1">
                    {t.sections.profile} &amp; Ledger
                  </h1>
                  <div className="bg-white border border-stone-200/80 rounded-3xl p-3 shadow-xl shadow-stone-900/5 divide-y divide-stone-100">
                    {(['history', 'payments', 'profile', 'support'] as DashboardSection[])
                      .filter(key => !hidden.includes(key))
                      .map(key => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setActiveSection(key)}
                          className="w-full flex items-center justify-between p-4 text-stone-800 hover:text-rose-600 font-bold text-sm transition-colors text-left cursor-pointer touch-manipulation active:bg-rose-50/50"
                        >
                          <span>{sectionLabels[key]}</span>
                          <ChevronRightIcon className="w-4 h-4 text-stone-400" />
                        </button>
                      ))}
                  </div>
                </div>
              )}

              {/* Pagination Ledger Footer */}
              {data.hasMore && (
                <div className="bg-white border border-stone-200/80 rounded-3xl p-6 shadow-xs flex items-center justify-between gap-4 flex-wrap">
                  <p className="text-xs text-stone-500 font-medium">
                    {t.common.showingOf(all.length, data.summary.totalRegistrations)}
                  </p>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={loadMore}
                    className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-extrabold rounded-xl text-xs uppercase tracking-wider shadow-md shadow-rose-600/20 cursor-pointer transition-all touch-manipulation active:scale-95"
                  >
                    {loading ? t.common.loading : t.common.loadMore}
                  </button>
                </div>
              )}
            </main>
          </div>
        </div>
      </div>

      {/* Mobile Bottom Navigation (Visible only on < lg screens) */}
      <DashboardBottomNav
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        hidden={hidden}
      />

      {/* Website Aligned Footer */}
      <footer className="relative z-10 border-t border-stone-200/80 bg-white/70 backdrop-blur-md py-6 px-4 sm:px-6 lg:px-12 mt-auto">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-stone-500">
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-stone-900 tracking-wider uppercase">
              Ek Duje Ke Liye
            </span>
            <span>&bull;</span>
            <span>Mr. Manish Vaghasiya</span>
          </div>

          <div className="flex items-center gap-6 font-semibold">
            <Link href="/privacy" className="hover:text-stone-900 transition-colors touch-manipulation">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-stone-900 transition-colors touch-manipulation">
              Terms &amp; Conditions
            </Link>
            <Link href="/contact" className="hover:text-stone-900 transition-colors touch-manipulation">
              Contact &amp; Support
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

// Main Attendee Portal Controller Component
function AttendeePortalContent() {
  const dashboard = useAttendeeDashboard();

  if (dashboard.isOuterNumber) {
    return (
      <AttendeePortalOuterGuardView
        outerPhone={dashboard.outerPhone}
        onSwitchAccount={dashboard.handleLogout}
      />
    );
  }

  if (!dashboard.data) {
    return (
      <AttendeePortalLoadingView
        loading={dashboard.loading}
        error={dashboard.error}
        reload={dashboard.reload}
      />
    );
  }

  return (
    <AttendeePortalDashboardView
      dashboard={dashboard}
      data={dashboard.data}
    />
  );
}

export const AttendeePortalApp = () => {
  return (
    <LanguageProvider>
      <AttendeePortalContent />
    </LanguageProvider>
  );
};
