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

  const trackUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/track/${encodeURIComponent(partner?.code || code)}`
    : `https://www.ekdujekeliye.in/track/${encodeURIComponent(partner?.code || code)}`;

  const copyLink = () => {
    navigator.clipboard.writeText(registrationUrl);
    toast.success('સ્પેશિયલ રજીસ્ટ્રેશન લિંક કૉપિ થઈ ગઈ!', { icon: '🔗' });
  };

  const copyTrackLink = () => {
    navigator.clipboard.writeText(trackUrl);
    toast.success('પબ્લિક ટ્રેકિંગ સ્કોરબોર્ડ લિંક કૉપિ થઈ ગઈ!', { icon: '📊' });
  };

  const shareOnWhatsApp = () => {
    if (!partner) return;
    const text = `નમસ્તે! હું ${partner.name}.\n\nએક દુજે કે લિયે વિશ્વ રેકોર્ડ કપલ સેમિનાર (25 Oct 2026, સુરત) માટે મારી ખાસ ${partner.targetZoneName || 'હાર્ટબીટ'} પાસ (₹${partner.targetPrice || 999}) લિંક:\n${registrationUrl}\n\nઆ લિંક દ્વારા તમારું ઓનલાઇન રજીસ્ટ્રેશન કન્ફર્મ કરો.`;
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  const shareTrackOnWhatsApp = () => {
    if (!partner) return;
    const text = `નમસ્તે! હું ${partner.name}.\n\nએક દુજે કે લિયે વિશ્વ રેકોર્ડ કપલ સેમિનાર (25 Oct 2026, સુરત) માં અત્યાર સુધી કેટલા કપલ્સ નોંધાયા તેનું લાઈવ પબ્લિક સ્કોરબોર્ડ જુઓ:\n📊 ${trackUrl}\n\nકપલ રજીસ્ટ્રેશન કરવા માટે ખાસ લિંક:\n👉 ${registrationUrl}`;
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <div className="w-10 h-10 border-3 border-rose-700 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-bold text-slate-600">લાઇવ ડેટા લોડ થઈ રહ્યો છે...</p>
      </div>
    );
  }

  if (error || !partner) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex flex-col items-center justify-center p-6 text-center space-y-5">
        <div className="w-16 h-16 bg-rose-100 text-rose-700 rounded-2xl flex items-center justify-center text-2xl font-black border border-rose-200 shadow-xs">
          !
        </div>
        <div className="space-y-2 max-w-md">
          <h2 className="text-xl font-black text-slate-900">ટ્રેકિંગ લિંક ઉપલબ્ધ નથી</h2>
          <p className="text-xs text-slate-600 leading-relaxed">{error || 'લિંક અમાન્ય અથવા નિષ્ક્રિય છે.'}</p>
        </div>
        <Link
          href="/"
          className="px-5 py-2.5 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800 transition"
        >
          &larr; મુખ્ય પેજ પર જાઓ (Go to Home)
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-slate-900 font-sans selection:bg-rose-100 selection:text-rose-900 pb-20">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
        {/* Navigation & Header - Clean EDKL Brand System */}
        <header className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-rose-700 text-white border border-rose-800 flex items-center justify-center shadow-xs shrink-0">
              <HeartIcon className="w-6 h-6 fill-white" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black tracking-widest uppercase bg-rose-50 text-rose-800 border border-rose-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-600 animate-pulse" />
                  LIVE PARTNER SCOREBOARD
                </span>
                <span className="text-xs text-slate-400 font-semibold">25 OCT 2026 &bull; SURAT</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 mt-1">
                {partner.name}
              </h1>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                વિશ્વ રેકોર્ડ કપલ સેમિનાર (સુરત) &bull; અધિકૃત પાર્ટનર લાઇવ રજીસ્ટ્રેશન ટ્રેકર
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-between sm:justify-end">
            <button
              onClick={() => fetchStats(false)}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-xs font-bold text-slate-700 flex items-center gap-2 transition shadow-xs cursor-pointer"
              title="Refresh"
            >
              <RefreshCwIcon className={`w-3.5 h-3.5 text-rose-700 ${loading ? 'animate-spin' : ''}`} />
              <span>તાજું કરો (Sync)</span>
            </button>
            <div className="text-right">
              <span className="text-[10px] text-slate-400 block font-medium">છેલ્લું અપડેટ</span>
              <span className="text-xs text-slate-700 font-mono font-bold">
                {lastRefreshed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
            </div>
          </div>
        </header>

        {/* Event Details Strip */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-4 text-slate-600 font-semibold">
            <span className="flex items-center gap-1.5">
              <CalendarIcon className="w-4 h-4 text-rose-700" />
              Sunday, 25 October 2026
            </span>
            <span>&bull;</span>
            <span className="flex items-center gap-1.5">
              <MapPinIcon className="w-4 h-4 text-amber-600 flex-shrink-0" />
              Pandit Dindayal Upadhyay Indoor Stadium, Athwalines, Surat
            </span>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
            <ShieldCheckIcon className="w-3.5 h-3.5 text-emerald-600" />
            Strict Online Razorpay Verification
          </div>
        </div>

        {/* KPI Counter Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {/* Confirmed Couples */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-xs space-y-1 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Confirmed Couples
              </span>
              <span className="w-8 h-8 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 flex items-center justify-center font-bold">
                <HeartIcon className="w-4 h-4 fill-rose-700" />
              </span>
            </div>
            <div className="flex items-baseline gap-2 pt-1">
              <span className="text-3xl sm:text-4xl font-black text-rose-700 tracking-tight font-mono">
                {partner.confirmedCount}
              </span>
              {partner.quota ? (
                <span className="text-xs font-bold text-slate-400 font-mono">
                  / {partner.quota} Quota
                </span>
              ) : null}
            </div>
            {partner.quota ? (
              <div className="pt-1.5 space-y-1">
                <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                  <div
                    className="bg-rose-600 h-full rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.round((partner.confirmedCount / partner.quota) * 100))}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-500 font-medium">
                  <span>{Math.min(100, Math.round((partner.confirmedCount / partner.quota) * 100))}% પૂર્ણ</span>
                  <span>બાકી: <strong className="text-slate-800">{partner.remainingSeats ?? Math.max(0, partner.quota - partner.confirmedCount)}</strong></span>
                </div>
              </div>
            ) : (
              <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-1 pt-1">
                <CheckCircle2Icon className="w-3.5 h-3.5" />
                સફળતાપૂર્વક કન્ફર્મ થયેલ કપલ્સ
              </span>
            )}
          </div>

          {/* Reserved Tier */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Special Seating Tier
              </span>
              <span className="w-8 h-8 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center font-bold">
                <SparklesIcon className="w-4 h-4" />
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight pt-1 font-mono">
              ₹{partner.targetPrice || 999}
            </div>
            <span className="text-[11px] font-bold text-slate-600 block truncate pt-1">
              {partner.targetZoneName || 'હાર્ટબીટ પાસ'}
            </span>
          </div>

          {/* Payment Method */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Payment Mode
              </span>
              <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center font-bold">
                <ShieldCheckIcon className="w-4 h-4" />
              </span>
            </div>
            <div className="text-xl sm:text-2xl font-black text-emerald-800 tracking-tight pt-1">
              Razorpay Online
            </div>
            <span className="text-[11px] font-bold text-emerald-700 block pt-1">
              100% Instant Digital Pass
            </span>
          </div>
        </div>

        {/* Action Callouts: Share & Register */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Box 1: Public Live Tracking Link */}
          <div className="bg-white border border-indigo-200/90 rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-indigo-600 animate-pulse" />
                  <span>પબ્લિક સ્કોરબોર્ડ લિંક શેર કરો (Live Tracking)</span>
                </h3>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed font-medium">
                કોઈપણ વ્યક્તિ આ લિંક પરથી તમારા દ્વારા અત્યાર સુધી થયેલા કપલ રજીસ્ટ્રેશનની લાઈવ સંખ્યા જોઈ શકે છે.
              </p>
            </div>

            <div className="p-2.5 bg-indigo-50/50 border border-indigo-200 rounded-xl flex items-center justify-between gap-2">
              <span className="font-mono text-xs text-indigo-900 truncate w-full select-all px-1">
                {trackUrl}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={copyTrackLink}
                  className="px-2.5 py-1.5 bg-white hover:bg-slate-100 border border-indigo-200 text-indigo-900 font-bold text-xs rounded-lg transition flex items-center gap-1 cursor-pointer shadow-2xs"
                  title="Copy Scoreboard Link"
                >
                  <CopyIcon className="w-3 h-3" />
                  <span>Copy</span>
                </button>
                <button
                  type="button"
                  onClick={shareTrackOnWhatsApp}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg transition flex items-center gap-1 cursor-pointer shadow-2xs"
                  title="Share Scoreboard on WhatsApp"
                >
                  <Share2Icon className="w-3 h-3" />
                  <span>WhatsApp</span>
                </button>
              </div>
            </div>
          </div>

          {/* Box 2: Special Invitation Registration Form Link */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-black text-slate-900">
                  સ્પેશિયલ રજીસ્ટ્રેશન ફોર્મ લિંક
                </h3>
                <span className="text-[10px] font-extrabold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.2 rounded-full font-mono">
                  Code: {partner.code}
                </span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed font-medium">
                કપલ્સ સીધા <strong>{partner.targetZoneName || 'હાર્ટબીટ પાસ (₹999)'}</strong> માં Razorpay દ્વારા ઓનલાઇન રજીસ્ટ્રેશન કરશે.
              </p>
            </div>

            <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-2">
              <span className="font-mono text-xs text-slate-700 truncate w-full select-all px-1">
                {registrationUrl}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={copyLink}
                  className="px-2.5 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 font-bold text-xs rounded-lg transition flex items-center gap-1 cursor-pointer shadow-2xs"
                  title="Copy Registration Link"
                >
                  <CopyIcon className="w-3 h-3" />
                  <span>Copy</span>
                </button>
                <button
                  type="button"
                  onClick={shareOnWhatsApp}
                  className="px-3 py-1.5 bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs rounded-lg transition flex items-center gap-1 cursor-pointer shadow-2xs"
                  title="Share Registration on WhatsApp"
                >
                  <Share2Icon className="w-3 h-3" />
                  <span>WhatsApp</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Primary CTA Button */}
        <div>
          <Link
            href={registrationUrl}
            className="w-full py-3.5 bg-rose-700 hover:bg-rose-800 active:scale-[0.99] text-white font-extrabold text-xs sm:text-sm uppercase tracking-wider rounded-xl transition shadow-xs flex items-center justify-center gap-2"
          >
            <span>Register Couple Pass via {partner.name}&apos;s Link &rarr;</span>
            <ArrowRightIcon className="w-4 h-4" />
          </Link>
        </div>

        {/* Live Confirmed Couples Feed */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3.5">
            <div className="space-y-0.5">
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <UsersIcon className="w-4 h-4 text-rose-700" />
                <span>કન્ફર્મ થયેલ કપલ્સ (Live Registered Couples)</span>
              </h3>
              <p className="text-xs text-slate-400 font-medium">
                પ્રાઈવસી માટે ફોન નંબર સુરક્ષિત રાખવામાં આવેલ છે.
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-slate-500">
              Total: {partner.confirmedCount}
            </span>
          </div>

          {partner.couples.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-bold text-slate-700">હજી સુધી કોઈ રજીસ્ટ્રેશન નોંધાયું નથી.</p>
              <p className="text-xs text-slate-400">
                તમારી લિંક મિત્રો અને સંબંધીઓ સાથે WhatsApp પર શેર કરો!
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {partner.couples.map((c, i) => (
                <div key={i} className="py-3 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-7 h-7 rounded-lg bg-rose-50 text-rose-700 flex items-center justify-center text-xs font-black shrink-0 border border-rose-200 font-mono">
                      {i + 1}
                    </div>
                    <div>
                      <div className="font-extrabold text-slate-900 text-xs sm:text-sm">
                        {c.coupleName}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {c.maskedPhone} &bull; {c.zoneName}
                      </div>
                    </div>
                  </div>

                  <span className="px-2.5 py-0.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-extrabold uppercase rounded-full shrink-0 flex items-center gap-1">
                    <CheckCircle2Icon className="w-3 h-3 text-emerald-600" />
                    Confirmed
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
