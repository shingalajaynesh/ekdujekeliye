'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import QRCode from 'qrcode';
import toast from 'react-hot-toast';
import { authApi } from '@/services/authApi';
import { attendeeApi, AttendeeTicket, AttendeeDashboardData } from '@/services/attendeeApi';

// Sub-component for individual Ticket QR Code
function TicketQr({ qrToken, passUrl }: { qrToken: string | null; passUrl: string }) {
  const [qrSrc, setQrSrc] = useState<string>('');
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    const value = qrToken || (typeof window !== 'undefined' ? `${window.location.origin}${passUrl}` : passUrl);
    QRCode.toDataURL(value, {
      width: 320,
      margin: 1,
      color: { dark: '#000000', light: '#ffffff' }
    })
      .then(setQrSrc)
      .catch((err) => console.error('QR generation failed:', err));
  }, [qrToken, passUrl]);

  return (
    <>
      <div
        onClick={() => setModalOpen(true)}
        className="group relative cursor-pointer bg-white p-2.5 rounded-2xl border-2 border-stone-200/80 shadow-sm hover:shadow-md hover:border-rose-400 transition-all flex flex-col items-center"
      >
        {qrSrc ? (
          <img
            src={qrSrc}
            alt="Gate QR Code"
            className="w-28 h-28 sm:w-32 sm:h-32 object-contain rounded-lg transition-transform group-hover:scale-105"
          />
        ) : (
          <div className="w-28 h-28 sm:w-32 sm:h-32 bg-stone-100 rounded-lg animate-pulse flex items-center justify-center text-xs text-stone-400">
            Generating QR...
          </div>
        )}
        <span className="text-[10px] font-bold text-stone-500 group-hover:text-rose-600 mt-1 uppercase tracking-wider flex items-center gap-1">
          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" />
          </svg>
          Tap to Zoom QR
        </span>
      </div>

      {/* Fullscreen Gate Scanner QR Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="bg-white rounded-3xl p-6 sm:p-8 max-w-sm w-full text-center space-y-4 shadow-2xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setModalOpen(false)}
              className="absolute top-4 right-4 p-2 rounded-full bg-stone-100 text-stone-600 hover:bg-stone-200 cursor-pointer"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
            <div className="inline-block px-3 py-1 rounded-full bg-rose-100 text-rose-800 text-[11px] font-bold uppercase tracking-wider">
              Gate Scanner High-Contrast QR
            </div>
            <h3 className="text-lg font-black text-stone-900">
              Present at Venue Gate
            </h3>
            <p className="text-xs text-stone-500">
              Increase phone brightness for swift scanning by gate volunteers.
            </p>
            {qrSrc && (
              <div className="bg-white p-4 rounded-2xl border border-stone-200 inline-block shadow-inner">
                <img
                  src={qrSrc}
                  alt="High Resolution QR Code"
                  className="w-64 h-64 mx-auto object-contain"
                />
              </div>
            )}
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="w-full py-2.5 bg-stone-900 text-white rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-stone-800 cursor-pointer"
            >
              Done / Close
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export default function AttendeeDashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<AttendeeDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'active' | 'past'>('active');

  useEffect(() => {
    loadDashboard();
  }, []);

  const loadDashboard = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await attendeeApi.getDashboard();
      setData(res);
    } catch (err: any) {
      if (err.status === 401) {
        toast.error('Session expired. Please log in again.');
        router.replace('/login?redirect=/dashboard');
        return;
      }
      setError(err.message || 'Failed to load attendee tickets.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await authApi.logout();
      toast.success('Logged out successfully.');
      router.replace('/login');
    } catch {
      router.replace('/login');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex flex-col items-center justify-center p-4">
        <div className="w-10 h-10 border-4 border-rose-600 border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-sm font-bold text-stone-700">Loading your attendee dashboard & passes...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-stone-200 rounded-3xl p-8 text-center space-y-4 shadow-xl">
          <div className="w-12 h-12 bg-rose-50 text-rose-600 rounded-2xl flex items-center justify-center mx-auto">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h2 className="text-lg font-bold text-stone-900">Session or Data Error</h2>
          <p className="text-xs text-stone-600">{error || 'Unable to retrieve tickets.'}</p>
          <div className="flex gap-3 justify-center pt-2">
            <button
              onClick={loadDashboard}
              className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-bold cursor-pointer"
            >
              Retry
            </button>
            <Link
              href="/login"
              className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold cursor-pointer"
            >
              Re-login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] pb-16">
      {/* Top Navbar */}
      <nav className="sticky top-0 z-40 bg-white/90 backdrop-blur-xl border-b border-stone-200/80 px-4 sm:px-8 py-3.5 shadow-xs">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 group">
            <img
              src="/logo.png"
              alt="Ek Duje Ke Liye"
              className="h-9 md:h-11 w-auto object-contain transition-transform group-hover:scale-105"
            />
            <div>
              <span className="text-sm md:text-base font-black tracking-wide text-stone-900 uppercase block leading-tight">
                Ek Duje Ke Liye
              </span>
              <span className="text-[9px] tracking-widest text-rose-700 font-bold uppercase block">
                Attendee Portal
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex flex-col text-right">
              <span className="text-xs font-bold text-stone-900">
                {data.user.name}
              </span>
              <span className="text-[10px] text-stone-500">
                {data.user.phone ? `+91 ${data.user.phone}` : data.user.email}
              </span>
            </div>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold transition-all cursor-pointer"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              <span>Logout</span>
            </button>
          </div>
        </div>
      </nav>

      {/* Hero Welcome Banner */}
      <header className="max-w-7xl mx-auto px-4 sm:px-8 pt-6 pb-2">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-stone-900 via-stone-800 to-rose-950 text-white p-6 sm:p-8 shadow-xl">
          <div className="absolute top-0 right-0 w-80 h-80 bg-rose-500/20 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-rose-200 text-[11px] font-bold tracking-wider uppercase mb-2 border border-white/10">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                21-Day Active Pass Session
              </div>
              <h1 className="text-xl sm:text-2xl md:text-3xl font-black tracking-tight text-white">
                {data.user.name}
              </h1>
              <p className="text-xs sm:text-sm text-stone-300 mt-1 max-w-xl">
                Access your official event entry passes, gate QR codes, and previous seminar records in one unified dashboard.
              </p>
            </div>

            {/* Quick Metrics */}
            <div className="flex items-center gap-3 sm:gap-4 pt-2 md:pt-0">
              <div className="bg-white/10 backdrop-blur-md rounded-2xl px-4 py-3 border border-white/10 text-center min-w-[90px]">
                <span className="text-2xl font-black text-amber-400 block leading-none">
                  {data.summary.activeTickets}
                </span>
                <span className="text-[10px] uppercase font-bold text-stone-300 tracking-wider mt-1 block">
                  Active Passes
                </span>
              </div>
              <div className="bg-white/10 backdrop-blur-md rounded-2xl px-4 py-3 border border-white/10 text-center min-w-[90px]">
                <span className="text-2xl font-black text-emerald-400 block leading-none">
                  {data.summary.attendedCount}
                </span>
                <span className="text-[10px] uppercase font-bold text-stone-300 tracking-wider mt-1 block">
                  Attended
                </span>
              </div>
              <div className="bg-white/10 backdrop-blur-md rounded-2xl px-4 py-3 border border-white/10 text-center min-w-[90px]">
                <span className="text-2xl font-black text-white block leading-none">
                  {data.summary.totalRegistrations}
                </span>
                <span className="text-[10px] uppercase font-bold text-stone-300 tracking-wider mt-1 block">
                  Total Events
                </span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Tabs */}
      <main className="max-w-7xl mx-auto px-4 sm:px-8 mt-6">
        <div className="flex items-center gap-2 border-b border-stone-200 pb-2">
          <button
            onClick={() => setActiveTab('active')}
            className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
              activeTab === 'active'
                ? 'bg-rose-600 text-white shadow-md shadow-rose-600/20'
                : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'
            }`}
          >
            Active Passes ({data.activePasses.length})
          </button>
          <button
            onClick={() => setActiveTab('past')}
            className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
              activeTab === 'past'
                ? 'bg-rose-600 text-white shadow-md shadow-rose-600/20'
                : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'
            }`}
          >
            Past Events History ({data.pastEvents.length})
          </button>
        </div>

        {/* ========================================================= */}
        {/* ACTIVE PASSES LIST */}
        {/* ========================================================= */}
        {activeTab === 'active' && (
          <div className="mt-6 space-y-6">
            {data.activePasses.length === 0 ? (
              <div className="bg-white rounded-3xl p-10 text-center border border-stone-200/80 shadow-xs space-y-3">
                <div className="w-14 h-14 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center mx-auto">
                  <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
                  </svg>
                </div>
                <h3 className="text-base font-extrabold text-stone-900">
                  No Active Passes Found
                </h3>
                <p className="text-xs text-stone-500 max-w-md mx-auto">
                  You don’t have any upcoming event passes under this number. Explore upcoming seminars and reserve your couple pass!
                </p>
                <div className="pt-2">
                  <Link
                    href="/#events"
                    className="inline-block px-5 py-2.5 bg-gradient-to-r from-rose-600 to-amber-600 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-md hover:scale-105 transition-all"
                  >
                    Browse Upcoming Events
                  </Link>
                </div>
              </div>
            ) : (
              data.activePasses.map((ticket: AttendeeTicket) => (
                <div
                  key={ticket.inquiryId}
                  className="bg-white rounded-3xl border-2 border-stone-200/90 shadow-lg overflow-hidden hover:border-rose-300 transition-all"
                >
                  {/* Event Header Strip */}
                  <div className="bg-gradient-to-r from-stone-900 via-rose-950 to-stone-900 text-white px-6 py-4 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                      <span className="text-xs font-bold uppercase tracking-wider text-rose-200">
                        {ticket.programName}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-[11px] font-bold tracking-wider text-amber-300 border border-white/10">
                        Token: {ticket.inquiryId}
                      </span>
                      {ticket.attendanceStatus === 'ATTENDED' ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-bold border border-emerald-500/30">
                          ✓ Checked In
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[11px] font-bold border border-amber-500/30">
                          Awaiting Gate Admission
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Pass Body */}
                  <div className="p-6 sm:p-8 flex flex-col md:flex-row gap-6 items-center justify-between">
                    
                    {/* Couple & Event Details */}
                    <div className="flex-1 space-y-4">
                      <div>
                        <span className="text-[10px] font-bold text-rose-700 uppercase tracking-widest block">
                          Couple Ticket (2 Persons)
                        </span>
                        <h2 className="text-xl sm:text-2xl font-black text-stone-900 mt-0.5">
                          {ticket.coupleName}
                        </h2>
                      </div>

                      {/* Key Details Grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                        <div className="bg-stone-50 p-3 rounded-2xl border border-stone-200/70">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
                            Event Date
                          </span>
                          <span className="font-extrabold text-stone-900 mt-0.5 block text-sm">
                            {ticket.programDateFormatted}
                          </span>
                          <span className="text-[10px] text-stone-500 font-mono">
                            {ticket.programDate}
                          </span>
                        </div>

                        <div className="bg-stone-50 p-3 rounded-2xl border border-stone-200/70">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
                            Seating Tier
                          </span>
                          <span className="font-extrabold text-rose-700 mt-0.5 block text-sm">
                            {ticket.zoneName}
                          </span>
                          <span className="text-[10px] text-stone-500 font-bold">
                            ₹{ticket.zonePrice}
                          </span>
                        </div>

                        <div className="bg-stone-50 p-3 rounded-2xl border border-stone-200/70 col-span-2 sm:col-span-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
                            Reporting Time
                          </span>
                          <span className="font-extrabold text-stone-900 mt-0.5 block text-sm">
                            {ticket.programTime}
                          </span>
                          <span className="text-[10px] text-stone-500">
                            Gates open 1 hr prior
                          </span>
                        </div>
                      </div>

                      {/* Venue Address */}
                      <div className="flex items-start gap-2 text-xs text-stone-600 bg-amber-50/50 p-3 rounded-2xl border border-amber-200/60">
                        <svg className="w-4 h-4 text-amber-700 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        <div>
                          <strong className="text-stone-900 font-bold block">{ticket.venue}</strong>
                          <span className="text-[11px] text-stone-500">{ticket.venueAddress}</span>
                        </div>
                      </div>

                      {/* Action Links */}
                      <div className="flex flex-wrap items-center gap-3 pt-2">
                        <Link
                          href={ticket.passUrl}
                          className="px-4 py-2 bg-gradient-to-r from-rose-600 to-amber-600 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-md hover:scale-105 transition-all inline-flex items-center gap-1.5"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                          <span>Full Digital Pass</span>
                        </Link>
                        <Link
                          href={ticket.inquiryUrl}
                          className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-xs uppercase tracking-wider rounded-xl transition-all inline-flex items-center gap-1.5"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                          </svg>
                          <span>Inquiry Summary</span>
                        </Link>
                      </div>
                    </div>

                    {/* QR Code Section */}
                    <div className="flex-shrink-0 flex flex-col items-center">
                      <TicketQr qrToken={ticket.qrToken} passUrl={ticket.passUrl} />
                    </div>

                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* PAST EVENTS HISTORY */}
        {/* ========================================================= */}
        {activeTab === 'past' && (
          <div className="mt-6 space-y-4">
            {data.pastEvents.length === 0 ? (
              <div className="bg-white rounded-3xl p-10 text-center border border-stone-200/80 shadow-xs space-y-2">
                <p className="text-sm font-bold text-stone-700">No past event history recorded yet.</p>
                <p className="text-xs text-stone-400">Your completed seminars and digital certificates will appear here.</p>
              </div>
            ) : (
              data.pastEvents.map((ticket: AttendeeTicket) => (
                <div
                  key={ticket.inquiryId}
                  className="bg-white rounded-2xl border border-stone-200 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-stone-900">{ticket.programName}</span>
                      <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 text-[10px] font-bold">
                        {ticket.programDateFormatted}
                      </span>
                    </div>
                    <p className="text-xs text-stone-500 mt-1">
                      {ticket.coupleName} • Tier: {ticket.zoneName}
                    </p>
                    {ticket.firstScannedAt && (
                      <p className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                        ✓ Admitted at gate on {ticket.programDateFormatted}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      href={ticket.passUrl}
                      className="px-3.5 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold transition-all"
                    >
                      View Pass Archive
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

      </main>
    </div>
  );
}
