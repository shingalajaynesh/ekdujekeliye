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
  HeartIcon,
  SearchIcon,
  ExternalLinkIcon,
  LinkIcon,
  BarChart3Icon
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
  const [reviewPhoto, setReviewPhoto] = useState<{ url: string; coupleName: string; inquiryId: string } | null>(null);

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

  const isFreeSeat = Boolean(partner?.isFreeSeat || partner?.paymentMode === 'FREE_SEAT');
  const isCashQuota = !isFreeSeat && Boolean(partner?.isCashQuota || partner?.paymentMode === 'CASH_QUOTA');
  const hasMultipleTiers = Boolean(partner?.allowedTiers && partner.allowedTiers.length > 1);

  const registrationUrl = typeof window !== 'undefined' && partner
    ? (isFreeSeat
        ? `${window.location.origin}/free-pass?code=${encodeURIComponent(partner.code)}`
        : partner.registrationUrl || `${window.location.origin}/event/${partner.programId}?ref=${encodeURIComponent(partner.code)}${hasMultipleTiers ? '' : `&tier=${encodeURIComponent(partner.targetZoneId || 'zone-heartbeat')}`}`)
    : (partner?.isFreeSeat
        ? `https://www.ekdujekeliye.in/free-pass?code=${encodeURIComponent(code)}`
        : `https://www.ekdujekeliye.in/event/prog-25oct-mega-seminar-2026?ref=${encodeURIComponent(code)}${hasMultipleTiers ? '' : '&tier=zone-heartbeat'}`);

  const trackUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/track/${encodeURIComponent(partner?.code || code)}`
    : `https://www.ekdujekeliye.in/track/${encodeURIComponent(partner?.code || code)}`;

  const copyLink = () => {
    navigator.clipboard.writeText(registrationUrl);
    toast.success(isFreeSeat ? '૧૦૦% ફ્રી પાસ લિંક કૉપિ થઈ ગઈ!' : 'સ્પેશિયલ રજીસ્ટ્રેશન લિંક કૉપિ થઈ ગઈ!', {
      icon: <LinkIcon className="w-4 h-4 text-rose-600" />
    });
  };

  const copyTrackLink = () => {
    navigator.clipboard.writeText(trackUrl);
    toast.success('પબ્લિક ટ્રેકિંગ સ્કોરબોર્ડ લિંક કૉપિ થઈ ગઈ!', {
      icon: <BarChart3Icon className="w-4 h-4 text-rose-600" />
    });
  };

  const [searchQuery, setSearchQuery] = useState('');

  const shareOnWhatsApp = () => {
    if (!partner) return;
    const text = isFreeSeat
      ? `નમસ્તે! હું ${partner.name}.\n\nએક દુજે કે લિયે વિશ્વ રેકોર્ડ કપલ સેમિનાર (25 Oct 2026, સુરત) માટે મારી ખાસ ફ્રી કોમ્પ્લીમેન્ટરી ${partner.targetZoneName || 'હાર્ટબીટ'} પાસ (100% Free Pass) લિંક:\n${registrationUrl}\n\nઆ લિંક દ્વારા તમારો ફ્રી કપલ પાસ તાત્કાલિક મેળવો.`
      : (isCashQuota
          ? `નમસ્તે! હું ${partner.name} (Team 100).\n\nએક દુજે કે લિયે વિશ્વ રેકોર્ડ કપલ સેમિનાર (25 Oct 2026, સુરત) માટે મારી ખાસ ${hasMultipleTiers ? 'વિશેષ કપલ પાસ' : (partner.targetZoneName || 'હાર્ટબીટ પાસ')} (${hasMultipleTiers ? '₹999+' : `₹${partner.targetPrice || 999}`}) લિંક:\n${registrationUrl}\n\nઆ લિંક દ્વારા તમારું અધિકૃત કપલ રજીસ્ટ્રેશન તાત્કાલિક કન્ફર્મ કરો.`
          : `નમસ્તે! હું ${partner.name}.\n\nએક દુજે કે લિયે વિશ્વ રેકોર્ડ કપલ સેમિનાર (25 Oct 2026, સુરત) માટે મારી ખાસ ${hasMultipleTiers ? 'વિશેષ કપલ પાસ' : (partner.targetZoneName || 'હાર્ટબીટ પાસ')} (${hasMultipleTiers ? '₹999+' : `₹${partner.targetPrice || 999}`}) લિંક:\n${registrationUrl}\n\nઆ લિંક દ્વારા તમારું ઓનલાઇન રજીસ્ટ્રેશન કન્ફર્મ કરો.`);
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  const shareTrackOnWhatsApp = () => {
    if (!partner) return;
    const text = `નમસ્તે! હું ${partner.name}.\n\nએક દુજે કે લિયે વિશ્વ રેકોર્ડ કપલ સેમિનાર (25 Oct 2026, સુરત) માં અત્યાર સુધી કેટલા કપલ્સ નોંધાયા તેનું લાઈવ પબ્લિક સ્કોરબોર્ડ જુઓ:\n📊 ${trackUrl}\n\n${isFreeSeat ? 'ફ્રી પાસ મેળવવા માટે ખાસ લિંક:' : 'કપલ રજીસ્ટ્રેશન કરવા માટે ખાસ લિંક:'}\n👉 ${registrationUrl}`;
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

  const formatRegistrationDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
    } catch {
      return dateStr;
    }
  };

  const filteredCouples = (partner.couples || []).filter((c) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      (c.coupleName && c.coupleName.toLowerCase().includes(q)) ||
      (c.phoneNumber && c.phoneNumber.includes(q)) ||
      (c.maskedPhone && c.maskedPhone.includes(q)) ||
      (c.inquiryId && c.inquiryId.toLowerCase().includes(q)) ||
      (c.zoneName && c.zoneName.toLowerCase().includes(q))
    );
  });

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

          {isFreeSeat ? (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-50 border border-purple-200 text-purple-800 text-[11px] font-bold">
              <SparklesIcon className="w-3.5 h-3.5 text-purple-600" />
              100% Free Complimentary Guest / VIP Pass (સંપૂર્ણ ફ્રી પાસ)
            </div>
          ) : isCashQuota ? (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
              <CheckCircle2Icon className="w-3.5 h-3.5 text-emerald-600" />
              Team 100 Authorized Quota (અધિકૃત ટીમ 100 ક્વોટા)
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-800 text-[11px] font-bold">
              <ShieldCheckIcon className="w-3.5 h-3.5 text-blue-600" />
              Strict Online Razorpay Verification
            </div>
          )}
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
              {isFreeSeat ? (
                <span className="text-emerald-700">100% FREE</span>
              ) : hasMultipleTiers ? (
                <span className="text-rose-700 text-xl sm:text-2xl">₹999 / ₹1,499</span>
              ) : (
                `₹${partner.targetPrice || 999}`
              )}
            </div>
            <span className="text-[11px] font-bold text-slate-600 block truncate pt-1">
              {hasMultipleTiers
                ? 'Warm Hug (₹1,499) & Heartbeat (₹999)'
                : `${partner.targetZoneName || 'હાર્ટબીટ પાસ'} ${isFreeSeat ? `(₹${partner.targetPrice || 999} Value)` : ''}`}
            </span>
          </div>

          {/* Payment Method */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Payment Mode
              </span>
              <span className={`w-8 h-8 rounded-xl border flex items-center justify-center font-bold ${
                isFreeSeat ? 'bg-purple-50 text-purple-700 border-purple-200' : (isCashQuota ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-blue-50 text-blue-700 border-blue-200')
              }`}>
                {isFreeSeat ? <SparklesIcon className="w-4 h-4 text-purple-700" /> : (isCashQuota ? <AwardIcon className="w-4 h-4 text-emerald-700" /> : <ShieldCheckIcon className="w-4 h-4 text-blue-700" />)}
              </span>
            </div>
            <div className={`text-xl sm:text-2xl font-black tracking-tight pt-1 ${
              isFreeSeat ? 'text-purple-800' : (isCashQuota ? 'text-emerald-800' : 'text-blue-800')
            }`}>
              {isFreeSeat ? '100% Free Pass' : (isCashQuota ? 'Cash Quota (રોકડ ક્વોટા)' : 'Razorpay Online')}
            </div>
            <span className={`text-[11px] font-bold block pt-1 ${
              isFreeSeat ? 'text-purple-700' : (isCashQuota ? 'text-emerald-700' : 'text-blue-700')
            }`}>
              {isFreeSeat ? 'No Payment Required • Direct Pass' : (isCashQuota ? 'Team 100 Authorized • 100% Confirmed Pass' : '100% Instant Digital Pass')}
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
                  {isFreeSeat ? '૧૦૦% ફ્રી પાસ લિંક (Complimentary Pass)' : 'સ્પેશિયલ રજીસ્ટ્રેશન ફોર્મ લિંક'}
                </h3>
                <span className="text-[10px] font-extrabold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.2 rounded-full font-mono">
                  Code: {partner.code}
                </span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed font-medium">
                {isFreeSeat
                  ? <>કપલ્સ સીધા <strong>{partner.targetZoneName || 'હાર્ટબીટ પાસ (₹999)'}</strong> માં {partner.name} ના કોમ્પ્લીમેન્ટરી ક્વોટા હેઠળ ૧૦૦% ફ્રી પાસ મેળવશે.</>
                  : isCashQuota
                    ? <>કપલ્સ સીધા <strong>{partner.targetZoneName || 'હાર્ટબીટ પાસ (₹999)'}</strong> માં {partner.name} ના અધિકૃત રોકડ ક્વોટા હેઠળ રજીસ્ટ્રેશન કરશે.</>
                    : hasMultipleTiers
                      ? <>કપલ્સ સીધા <strong>વૉર્મ હગ (₹1,499) અથવા હાર્ટબીટ પાસ (₹999)</strong> માં Razorpay દ્વારા ઓનલાઇન રજીસ્ટ્રેશન કરશે.</>
                      : <>કપલ્સ સીધા <strong>{partner.targetZoneName || 'હાર્ટબીટ પાસ (₹999)'}</strong> માં Razorpay દ્વારા ઓનલાઇન રજીસ્ટ્રેશન કરશે.</>}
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
            className={`w-full py-3.5 ${isFreeSeat ? 'bg-purple-700 hover:bg-purple-800' : 'bg-rose-700 hover:bg-rose-800'} active:scale-[0.99] text-white font-extrabold text-xs sm:text-sm uppercase tracking-wider rounded-xl transition shadow-xs flex items-center justify-center gap-2`}
          >
            <span>{isFreeSeat ? `Claim 100% Free Couple Pass via ${partner.name}'s Link \u2192` : `Register Couple Pass via ${partner.name}'s Link \u2192`}</span>
            <ArrowRightIcon className="w-4 h-4" />
          </Link>
        </div>

        {/* Live Confirmed Couples Registration Table */}
        <div className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-slate-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                  <UsersIcon className="w-5 h-5 text-rose-700" />
                  <span>કન્ફર્મ થયેલ કપલ રજીસ્ટ્રેશન લિસ્ટ (Registration Table)</span>
                </h3>
                <p className="text-xs text-slate-500 font-medium">
                  {partner.name} ના અધિકૃત રેફરન્સ દ્વારા નોંધાયેલા તમામ કપલ્સની વિગતો.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 bg-rose-50 border border-rose-200 text-rose-800 text-xs font-mono font-bold rounded-lg">
                  Total: {partner.confirmedCount}
                </span>
                {partner.quota ? (
                  <span className="px-2.5 py-1 bg-slate-100 border border-slate-200 text-slate-600 text-xs font-mono font-semibold rounded-lg">
                    Quota: {partner.quota}
                  </span>
                ) : null}
              </div>
            </div>

            {/* Search filter bar */}
            {partner.couples.length > 0 && (
              <div className="relative max-w-md">
                <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="નામ, મોબાઈલ કે ID થી શોધો..."
                  className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                  >
                    ✕
                  </button>
                )}
              </div>
            )}
          </div>

          {partner.couples.length === 0 ? (
            <div className="py-14 text-center space-y-2.5 p-6">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-700 mx-auto flex items-center justify-center border border-rose-200">
                <HeartIcon className="w-6 h-6 text-rose-600" />
              </div>
              <p className="text-sm font-bold text-slate-800">હજી સુધી કોઈ રજીસ્ટ્રેશન નોંધાયું નથી.</p>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                તમારી ખાસ રજીસ્ટ્રેશન લિંક WhatsApp પર મિત્રો અને સંબંધીઓ સાથે શેર કરો!
              </p>
            </div>
          ) : filteredCouples.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500 p-6">
              &quot;{searchQuery}&quot; માટે કોઈ રજીસ્ટ્રેશન મળ્યું નથી.
            </div>
          ) : (
            <>
              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-black text-slate-500 uppercase tracking-wider">
                      <th className="py-3 px-4 text-center w-12">#</th>
                      <th className="py-3 px-4 text-center w-16">ફોટો</th>
                      <th className="py-3 px-4">ઇન્ક્વાયરી ID</th>
                      <th className="py-3 px-4">કપલનું નામ (Couple Name)</th>
                      <th className="py-3 px-4">મોબાઈલ નંબર</th>
                      <th className="py-3 px-4">સીટિંગ કેટેગરી</th>
                      <th className="py-3 px-4">તારીખ &amp; સમય</th>
                      <th className="py-3 px-4 text-right">સ્ટેટસ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredCouples.map((c, i) => (
                      <tr key={c.inquiryId || i} className="hover:bg-slate-50/70 transition">
                        <td className="py-3.5 px-4 text-center font-mono font-bold text-slate-400">
                          {c.sr || i + 1}
                        </td>
                        <td className="py-2.5 px-4 text-center">
                          {c.couplePhoto && c.couplePhoto !== '/sample_couple.png' ? (
                            <button
                              type="button"
                              onClick={() => setReviewPhoto({ url: c.couplePhoto!, coupleName: c.coupleName, inquiryId: c.inquiryId || '' })}
                              className="w-10 h-10 rounded-xl overflow-hidden border border-slate-300 inline-flex items-center justify-center hover:ring-2 hover:ring-rose-500 cursor-pointer relative group transition-all"
                              title="કપલ ફોટો રીવ્યુ કરો (Click to Review Photo)"
                            >
                              <img src={c.couplePhoto} alt={c.coupleName} className="w-full h-full object-cover" />
                              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-[11px] font-bold transition-opacity">
                                <SearchIcon className="w-3.5 h-3.5" />
                              </div>
                            </button>
                          ) : (
                            <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 inline-flex items-center justify-center text-slate-400 text-[9px] font-bold text-center leading-tight">
                              No Photo
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-rose-800">
                          <span className="bg-rose-50 border border-rose-200/80 px-2 py-0.5 rounded-md text-[11px]">
                            {c.inquiryId || `REG-${i + 1}`}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-extrabold text-slate-900 text-[13px] flex items-center gap-1.5">
                            <HeartIcon className="w-3.5 h-3.5 text-rose-600 fill-rose-600 shrink-0" />
                            <span>{c.coupleName}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono font-semibold text-slate-700">
                          {c.phoneNumber || c.maskedPhone || '—'}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-200/70 text-[11px] font-semibold">
                            <SparklesIcon className="w-3 h-3 text-amber-700" />
                            {c.zoneName || partner.targetZoneName}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-slate-500 font-mono text-[11px]">
                          {formatRegistrationDate(c.registeredAt)}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wide border ${
                            (c.paymentMode === 'Cash Quota' || isCashQuota)
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                              : 'bg-blue-50 border-blue-200 text-blue-800'
                          }`}>
                            <CheckCircle2Icon className="w-3 h-3 text-emerald-600" />
                            <span>Confirmed &bull; {c.paymentMode || (isCashQuota ? 'Cash Quota' : 'Razorpay')}</span>
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card List View */}
              <div className="md:hidden divide-y divide-slate-100 p-4 space-y-3">
                {filteredCouples.map((c, i) => (
                  <div key={c.inquiryId || i} className="p-4 rounded-xl border border-slate-200 bg-slate-50/40 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-md bg-rose-100 text-rose-800 text-[11px] font-mono font-black flex items-center justify-center">
                          {c.sr || i + 1}
                        </span>
                        <span className="font-mono font-bold text-rose-800 text-xs bg-rose-50 border border-rose-200/80 px-2 py-0.5 rounded-md">
                          {c.inquiryId || `REG-${i + 1}`}
                        </span>
                      </div>
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wide border ${
                        (c.paymentMode === 'Cash Quota' || isCashQuota)
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-blue-50 border-blue-200 text-blue-800'
                      }`}>
                        <CheckCircle2Icon className="w-3 h-3 text-emerald-600" />
                        <span>{c.paymentMode || (isCashQuota ? 'Cash Quota' : 'Razorpay')}</span>
                      </span>
                    </div>

                    <div className="flex items-center gap-3 pt-0.5">
                      {c.couplePhoto && c.couplePhoto !== '/sample_couple.png' ? (
                        <button
                          type="button"
                          onClick={() => setReviewPhoto({ url: c.couplePhoto!, coupleName: c.coupleName, inquiryId: c.inquiryId || '' })}
                          className="w-12 h-12 rounded-xl overflow-hidden border border-slate-300 shrink-0 relative group cursor-pointer"
                          title="કપલ ફોટો રીવ્યુ કરો"
                        >
                          <img src={c.couplePhoto} alt={c.coupleName} className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-black/30 flex items-center justify-center text-white text-xs opacity-0 group-hover:opacity-100 transition-opacity">
                            <SearchIcon className="w-4 h-4" />
                          </div>
                        </button>
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 text-[10px] font-bold shrink-0 text-center leading-tight">
                          No Photo
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="font-extrabold text-slate-900 text-sm flex items-center gap-1.5">
                          <HeartIcon className="w-3.5 h-3.5 text-rose-600 fill-rose-600 shrink-0" />
                          <span className="truncate">{c.coupleName}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 font-medium">
                          {c.zoneName || partner.targetZoneName}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs pt-1.5 border-t border-slate-200/70">
                      <div>
                        <span className="text-[10px] text-slate-400 block font-semibold">મોબાઈલ નંબર</span>
                        <span className="font-mono font-bold text-slate-800">
                          {c.phoneNumber || c.maskedPhone || '—'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block font-semibold">સીટિંગ ઝોન</span>
                        <span className="font-semibold text-slate-700 truncate block">
                          {c.zoneName || partner.targetZoneName}
                        </span>
                      </div>
                    </div>

                    <div className="text-[10px] text-slate-400 font-mono pt-1">
                      રજીસ્ટ્રેશન: {formatRegistrationDate(c.registeredAt)}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Couple Photo Review Modal */}
      {reviewPhoto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in">
          <div className="relative max-w-lg w-full bg-stone-900 border border-stone-700 rounded-3xl overflow-hidden shadow-2xl p-5 text-white space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-black tracking-tight">{reviewPhoto.coupleName}</h3>
                <span className="text-xs font-mono text-amber-400 font-extrabold">{reviewPhoto.inquiryId}</span>
              </div>
              <button
                type="button"
                onClick={() => setReviewPhoto(null)}
                className="w-8 h-8 rounded-full bg-stone-800 hover:bg-stone-700 flex items-center justify-center text-stone-300 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="relative aspect-4/3 w-full rounded-2xl overflow-hidden bg-stone-950 border border-stone-800 flex items-center justify-center">
              <img
                src={reviewPhoto.url}
                alt={reviewPhoto.coupleName}
                className="w-full h-full object-contain"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <a
                href={`/pass/${encodeURIComponent(reviewPhoto.inquiryId)}`}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white text-xs font-black flex items-center gap-2 shadow-md cursor-pointer"
              >
                <span>ડિજિટલ પાસ જુઓ (View Pass)</span>
                <ExternalLinkIcon className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={() => setReviewPhoto(null)}
                className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-bold cursor-pointer"
              >
                બંધ કરો (Close)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
