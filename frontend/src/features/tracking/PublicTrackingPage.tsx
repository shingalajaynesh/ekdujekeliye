'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import {
  UsersIcon,
  SparklesIcon,
  Share2Icon,
  CopyIcon,
  ShieldCheckIcon,
  CheckCircle2Icon,
  RefreshCwIcon,
  CalendarIcon,
  MapPinIcon,
  ArrowRightIcon,
  AwardIcon,
  HeartIcon
} from '../../components/Icons';
import { useParams } from 'next/navigation';
import { trackingLinkApi } from '../../services/admin/trackingLinkApi';
import { PublicTrackingPartner } from '../../types/tracking';

interface PublicTrackingPageProps {
  code?: string;
}

export function PublicTrackingPage({ code: propCode }: PublicTrackingPageProps) {
  const routeParams = useParams();
  const rawCode = propCode || (routeParams?.code as string) || '';
  const code = decodeURIComponent(rawCode).trim().toUpperCase();

  const [partner, setPartner] = useState<PublicTrackingPartner | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastRefreshed, setLastRefreshed] = useState<Date>(new Date());

  const fetchStats = useCallback(
    async (isSilent = false) => {
      if (!isSilent) setLoading(true);
      try {
        const res = await trackingLinkApi.getPublicStats(code);
        if (res.success && res.partner) {
          setPartner(res.partner);
          setError(null);
          setLastRefreshed(new Date());
        } else {
          setError(res.error || 'આ ટ્રેકિંગ લિંક મળી નથી અથવા હાલમાં નિષ્ક્રિય છે.');
        }
      } catch (err: any) {
        if (!isSilent) {
          setError(err.message || 'માહિતી લોડ કરવામાં ભૂલ આવી.');
        }
      } finally {
        if (!isSilent) setLoading(false);
      }
    },
    [code]
  );

  useEffect(() => {
    fetchStats(false);
    // Auto-refresh stats every 30 seconds
    const interval = setInterval(() => {
      fetchStats(true);
    }, 30000);
    return () => clearInterval(interval);
  }, [fetchStats]);

  const registrationUrl = typeof window !== 'undefined' && partner
    ? `${window.location.origin}/event/${partner.programId}?ref=${encodeURIComponent(partner.code)}&tier=${encodeURIComponent(partner.targetZoneId || 'zone-heartbeat')}`
    : `https://www.ekdujekeliye.in/event/prog-25oct-mega-seminar-2026?ref=${encodeURIComponent(code)}&tier=zone-heartbeat`;

  const copyLink = () => {
    navigator.clipboard.writeText(registrationUrl);
    toast.success('સ્પેશિયલ રજીસ્ટ્રેશન લિંક કૉપિ થઈ ગઈ!', { icon: '🔗' });
  };

  const shareOnWhatsApp = () => {
    if (!partner) return;
    const text = `નમસ્તે! હું ${partner.name}.\n\nએક દુજે કે લિયે ગિનીસ વર્લ્ડ રેકોર્ડ કપલ સેમિનાર (25 Oct 2026, સુરત) માટે મારી ખાસ ${partner.targetZoneName || 'હાર્ટબીટ'} પાસ (₹${partner.targetPrice || 999}) લિંક:\n${registrationUrl}\n\nઆ લિંક દ્વારા તમારું ઓનલાઇન રજીસ્ટ્રેશન કન્ફર્મ કરો.`;
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <div className="w-12 h-12 border-4 border-rose-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-bold text-stone-600">લાઇવ ડેટા લોડ થઈ રહ્યો છે...</p>
      </div>
    );
  }

  if (error || !partner) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex flex-col items-center justify-center p-6 text-center space-y-5">
        <div className="w-16 h-16 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center text-2xl font-black">
          !
        </div>
        <div className="space-y-2 max-w-md">
          <h2 className="text-xl font-black text-stone-900">ટ્રેકિંગ લિંક ઉપલબ્ધ નથી</h2>
          <p className="text-xs text-stone-600 leading-relaxed">{error || 'લિંક અમાન્ય અથવા નિષ્ક્રિય છે.'}</p>
        </div>
        <Link
          href="/"
          className="px-6 py-3 bg-stone-900 text-white rounded-2xl text-xs font-bold hover:bg-stone-800 transition"
        >
          &larr; મુખ્ય પેજ પર જાઓ (Go to Home)
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-stone-900 font-sans selection:bg-rose-100 selection:text-rose-900 pb-20">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-rose-950 via-stone-900 to-amber-950 text-white pt-8 pb-16 px-4 sm:px-6 relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 w-80 h-80 bg-rose-600/15 rounded-full blur-3xl pointer-events-none" />
        <div className="max-w-4xl mx-auto space-y-6 relative z-10">
          {/* Organization Brand Strip */}
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <Link href="/" className="flex items-center gap-2 group">
              <span className="text-lg font-black tracking-tight text-white group-hover:text-rose-400 transition">
                Ek Duje Ke Liye
              </span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded-full border border-amber-400/20">
                Official Campaign
              </span>
            </Link>

            <button
              onClick={() => fetchStats(false)}
              className="px-3 py-1.5 bg-white/10 hover:bg-white/20 active:scale-95 text-white/90 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCwIcon className="w-3.5 h-3.5" />
              <span>Live Sync</span>
            </button>
          </div>

          {/* Hero Header */}
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-rose-500/20 border border-rose-400/30 text-rose-300 text-xs font-bold uppercase tracking-wider">
              <AwardIcon className="w-3.5 h-3.5" />
              <span>Official Partner Live Scoreboard</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white leading-tight">
              {partner.name}
            </h1>

            <p className="text-stone-300 text-xs sm:text-sm max-w-2xl leading-relaxed">
              ગિનીસ વર્લ્ડ રેકોર્ડ કપલ સેમિનાર (25 Oct 2026, સુરત). {partner.name} ની ખાસ આમંત્રણ લિંક દ્વારા નોંધાયેલા કપલ્સનું લાઇવ રજીસ્ટ્રેશન ટ્રેકર.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-stone-300 font-semibold">
              <span className="flex items-center gap-1.5">
                <CalendarIcon className="w-4 h-4 text-rose-400" />
                Sunday, 25 October 2026
              </span>
              <span>&bull;</span>
              <span className="flex items-center gap-1.5">
                <MapPinIcon className="w-4 h-4 text-amber-400" />
                Indoor Stadium, Surat
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Container */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 -mt-10 space-y-6">
        {/* KPI Counter Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Confirmed Couples */}
          <div className="bg-white border-2 border-rose-200 rounded-3xl p-6 shadow-xl space-y-1 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-24 h-24 bg-rose-50 rounded-full blur-2xl pointer-events-none" />
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-stone-500 uppercase tracking-wider">
                Confirmed Couples
              </span>
              <span className="w-8 h-8 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center font-bold">
                <HeartIcon className="w-4 h-4 fill-rose-600" />
              </span>
            </div>
            <div className="text-4xl font-black text-rose-700 tracking-tight pt-1">
              {partner.confirmedCount}
            </div>
            <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
              <CheckCircle2Icon className="w-3.5 h-3.5" />
              સફળતાપૂર્વક કન્ફર્મ થયેલ કપલ્સ
            </span>
          </div>

          {/* Reserved Tier */}
          <div className="bg-white border border-stone-200 rounded-3xl p-6 shadow-md space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-stone-500 uppercase tracking-wider">
                Special Seating Tier
              </span>
              <span className="w-8 h-8 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
                <SparklesIcon className="w-4 h-4" />
              </span>
            </div>
            <div className="text-2xl font-black text-stone-900 tracking-tight pt-1">
              ₹{partner.targetPrice || 999}
            </div>
            <span className="text-[11px] font-bold text-stone-600 block truncate">
              {partner.targetZoneName || 'હાર્ટબીટ પાસ'}
            </span>
          </div>

          {/* Payment Method */}
          <div className="bg-white border border-stone-200 rounded-3xl p-6 shadow-md space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-stone-500 uppercase tracking-wider">
                Payment Gateway
              </span>
              <span className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                <ShieldCheckIcon className="w-4 h-4" />
              </span>
            </div>
            <div className="text-xl font-black text-emerald-800 tracking-tight pt-1">
              Razorpay Online
            </div>
            <span className="text-[11px] font-bold text-emerald-700 block">
              100% Instant Digital Pass
            </span>
          </div>
        </div>

        {/* Action Callouts: Share & Register */}
        <div className="bg-gradient-to-br from-rose-50 via-white to-amber-50 border-2 border-rose-200 rounded-3xl p-6 sm:p-8 space-y-6 shadow-lg">
          <div className="space-y-1">
            <h3 className="text-lg sm:text-xl font-black text-stone-900 flex items-center gap-2">
              <span>તમારી સ્પેશિયલ ઇન્વિટેશન લિંક શેર કરો</span>
              <span className="text-xs font-extrabold text-rose-700 bg-rose-100 px-2.5 py-0.5 rounded-full">
                Code: {partner.code}
              </span>
            </h3>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              આ લિંક દ્વારા કપલ્સ સીધા {partner.targetZoneName || 'હાર્ટબીટ પાસ (₹999)'} માં રજીસ્ટ્રેશન કરી શકશે.
            </p>
          </div>

          {/* Copy Box */}
          <div className="p-3 bg-white border border-stone-300 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3 shadow-inner">
            <span className="font-mono text-xs text-stone-700 truncate w-full sm:w-auto select-all px-2">
              {registrationUrl}
            </span>
            <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
              <button
                type="button"
                onClick={copyLink}
                className="flex-1 sm:flex-none px-4 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-800 font-extrabold text-xs rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CopyIcon className="w-3.5 h-3.5" />
                <span>Copy Link</span>
              </button>
              <button
                type="button"
                onClick={shareOnWhatsApp}
                className="flex-1 sm:flex-none px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl transition shadow-md shadow-emerald-600/20 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Share2Icon className="w-3.5 h-3.5" />
                <span>Share WhatsApp</span>
              </button>
            </div>
          </div>

          {/* Primary CTA */}
          <Link
            href={registrationUrl}
            className="w-full py-4 bg-gradient-to-r from-rose-600 via-rose-500 to-amber-600 hover:from-rose-700 hover:to-amber-700 active:scale-[0.99] text-white font-extrabold text-sm sm:text-base uppercase tracking-wider rounded-2xl transition shadow-xl shadow-rose-600/30 flex items-center justify-center gap-2"
          >
            <span>Register Couple Pass via {partner.name}&apos;s Link &rarr;</span>
            <ArrowRightIcon className="w-5 h-5" />
          </Link>
        </div>

        {/* Live Confirmed Couples Feed */}
        <div className="bg-white border border-stone-200 rounded-3xl p-6 sm:p-8 space-y-4 shadow-sm">
          <div className="flex items-center justify-between border-b border-stone-200 pb-4">
            <div className="space-y-0.5">
              <h3 className="text-base sm:text-lg font-black text-stone-900 flex items-center gap-2">
                <UsersIcon className="w-5 h-5 text-rose-600" />
                <span>કન્ફર્મ થયેલ કપલ્સ (Live Registered Couples)</span>
              </h3>
              <p className="text-xs text-stone-500">
                પ્રાઈવસી માટે ફોન નંબર સુરક્ષિત રાખવામાં આવેલ છે.
              </p>
            </div>
            <span className="text-xs font-bold text-stone-500">
              Last sync: {lastRefreshed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>

          {partner.couples.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-bold text-stone-600">હજી સુધી કોઈ રજીસ્ટ્રેશન નોંધાયું નથી.</p>
              <p className="text-xs text-stone-400">
                તમારી લિંક મિત્રો અને સંબંધીઓ સાથે WhatsApp પર શેર કરો!
              </p>
            </div>
          ) : (
            <div className="divide-y divide-stone-100">
              {partner.couples.map((c, i) => (
                <div key={i} className="py-3.5 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-rose-50 text-rose-700 flex items-center justify-center text-xs font-black shrink-0 border border-rose-200">
                      {i + 1}
                    </div>
                    <div>
                      <div className="font-extrabold text-stone-900 text-xs sm:text-sm">
                        {c.coupleName}
                      </div>
                      <div className="text-[11px] text-stone-500 font-mono">
                        {c.maskedPhone} &bull; {c.zoneName}
                      </div>
                    </div>
                  </div>

                  <span className="px-2.5 py-1 bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-extrabold uppercase rounded-full shrink-0 flex items-center gap-1">
                    <CheckCircle2Icon className="w-3 h-3 text-emerald-600" />
                    Confirmed
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
