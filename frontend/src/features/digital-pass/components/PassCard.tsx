'use client';

import React from 'react';
import { PassData } from '../types';
import { formatToDDMMYYYY } from '@/utils/dateFormat';
import { resolveTierTheme } from '../utils/tierTheme';
import {
  ShieldCheckIcon,
  CheckCircleIcon,
  CalendarIcon,
  ClockIcon,
  MapPinIcon,
  SparklesIcon,
  AlertTriangleIcon,
  BanIcon,
  SearchIcon
} from '../../../components/Icons';

interface PassCardProps {
  pass: PassData;
  qrDataUrl: string;
}

interface PassSecurityStatus {
  isScanned: boolean;
  isRecentScan: boolean;
  isExpiredOrDuplicate: boolean;
  elapsedSeconds: number;
  elapsedLabel: string;
  liveClockStr: string;
  admittedTimeStr: string;
  admittedTimeShort: string;
  scanCount: number;
  gate: string;
}

function usePassSecurityStatus(pass: PassData): PassSecurityStatus {
  const [now, setNow] = React.useState<number>(() => Date.now());

  React.useEffect(() => {
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const isScanned = Boolean(
    pass.isScanned ||
    pass.scannedAt ||
    pass.firstScannedAt ||
    pass.status === 'USED' ||
    pass.attendance === 'present' ||
    pass.attendance === 'PRESENT'
  );

  const scannedAtRaw = pass.scannedAt || pass.firstScannedAt;
  const scannedTimeMs = scannedAtRaw ? new Date(scannedAtRaw).getTime() : 0;
  const elapsedSeconds = scannedTimeMs > 0 ? Math.max(0, Math.floor((now - scannedTimeMs) / 1000)) : 0;

  // Live IST ticking clock for unscanned passes
  const liveClockStr = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  }).format(new Date(now));

  // Full admitted time (e.g., 08:35:12 PM)
  const admittedTimeStr = scannedTimeMs > 0
    ? new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true
      }).format(new Date(scannedTimeMs))
    : '';

  // Short admitted time (e.g., 8:35 PM)
  const admittedTimeShort = scannedTimeMs > 0
    ? new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      }).format(new Date(scannedTimeMs))
    : '';

  // Elapsed string
  let elapsedLabel = '';
  if (elapsedSeconds < 60) {
    elapsedLabel = `${elapsedSeconds}s ago`;
  } else if (elapsedSeconds < 3600) {
    const mins = Math.floor(elapsedSeconds / 60);
    const secs = elapsedSeconds % 60;
    elapsedLabel = `${mins}m ${secs}s ago`;
  } else {
    const hrs = Math.floor(elapsedSeconds / 3600);
    const mins = Math.floor((elapsedSeconds % 3600) / 60);
    elapsedLabel = `${hrs}h ${mins}m ago`;
  }

  const scanCount = pass.scanCount || (isScanned ? 1 : 0);
  // Yellow/Amber timer: recently scanned (< 600s / 10 mins) AND first scan
  // Red alert timer: >= 600s (10+ mins) OR scanCount > 1
  const isRecentScan = isScanned && elapsedSeconds < 600 && scanCount <= 1;
  const isExpiredOrDuplicate = isScanned && !isRecentScan;

  return {
    isScanned,
    isRecentScan,
    isExpiredOrDuplicate,
    elapsedSeconds,
    elapsedLabel,
    liveClockStr,
    admittedTimeStr,
    admittedTimeShort,
    scanCount,
    gate: pass.scannedGate || pass.gate || ''
  };
}

function LiveSecurityWatermark({ status }: { status: PassSecurityStatus }) {

  // 1. RED ALERT STATE: Pass already used (> 10m ago or re-scanned)
  if (status.isExpiredOrDuplicate) {
    return (
      <div className="w-full bg-gradient-to-r from-rose-50 via-red-50 to-rose-100 border-2 border-rose-500 rounded-xl px-3 py-2 flex flex-col gap-1.5 shadow-sm mb-3 text-left">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-500 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-600"></span>
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-rose-950">
              <BanIcon className="w-3 h-3 text-rose-700 shrink-0" />
              PASS ALREADY USED {status.scanCount > 1 ? `(${status.scanCount}X)` : ''}
            </span>
          </div>
          <div className="flex items-center gap-1 font-mono text-[11px] font-black text-white bg-rose-600 px-2 py-0.5 rounded-md border border-rose-700 shadow-2xs">
            <ClockIcon className="w-3 h-3 text-white" />
            <span>{status.elapsedLabel}</span>
          </div>
        </div>
        <div className="flex items-center justify-between text-[9px] font-bold text-rose-800 border-t border-rose-200/80 pt-1">
          <span>Admitted at {status.admittedTimeStr || status.admittedTimeShort}</span>
          <span className="uppercase tracking-wider text-rose-700">Do Not Re-Admit</span>
        </div>
      </div>
    );
  }

  // 2. YELLOW / AMBER STATE: Recently admitted (< 10 mins ago)
  if (status.isRecentScan) {
    return (
      <div className="w-full bg-gradient-to-r from-amber-50 via-yellow-50 to-amber-100 border-2 border-amber-400 rounded-xl px-3 py-2 flex flex-col gap-1.5 shadow-sm mb-3 text-left">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500"></span>
            </span>
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-950">
              ✓ GATE ENTRY COMPLETED
            </span>
          </div>
          <div className="flex items-center gap-1 font-mono text-[11px] font-black text-amber-950 bg-amber-300/90 px-2 py-0.5 rounded-md border border-amber-400 shadow-2xs">
            <ClockIcon className="w-3 h-3 text-amber-800" />
            <span>{status.elapsedLabel}</span>
          </div>
        </div>
        <div className="flex items-center justify-between text-[9px] font-bold text-amber-900 border-t border-amber-200/80 pt-1">
          <span>Admitted at {status.admittedTimeStr || status.admittedTimeShort}</span>
          <span className="uppercase tracking-wider text-amber-800">{status.gate ? `Gate ${status.gate}` : 'Verified Entry'}</span>
        </div>
      </div>
    );
  }

  // 3. GREEN STATE: Unscanned live official pass
  return (
    <div className="w-full bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-50 border border-emerald-300/80 rounded-xl px-3 py-1.5 flex items-center justify-between shadow-xs mb-3">
      <div className="flex items-center gap-1.5">
        <span className="relative flex h-2.5 w-2.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
        </span>
        <span className="text-[10px] font-black uppercase tracking-wider text-emerald-900">
          Live Official Pass
        </span>
      </div>
      <div className="flex items-center gap-1 font-mono text-[11px] font-black text-emerald-800 bg-white px-2 py-0.5 rounded-md border border-emerald-200 shadow-2xs">
        <ClockIcon className="w-3 h-3 text-emerald-600" />
        <span>{status.liveClockStr || 'LIVE SECURE'}</span>
      </div>
    </div>
  );
}

function LuxuryPassStatusPill({ status }: { status: PassSecurityStatus }) {

  if (status.isExpiredOrDuplicate) {
    return (
      <div className="mt-3.5 inline-flex items-center gap-1.5 bg-gradient-to-r from-rose-600 via-red-600 to-rose-700 text-white px-3.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border border-rose-400 shadow-md animate-pulse">
        <BanIcon className="w-3.5 h-3.5 text-white flex-shrink-0" />
        <span>Pass Already Used &bull; {status.admittedTimeShort || 'Scanned'}</span>
      </div>
    );
  }

  if (status.isRecentScan) {
    return (
      <div className="mt-3.5 inline-flex items-center gap-1.5 bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 text-stone-950 px-3.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border border-amber-300 shadow-md">
        <CheckCircleIcon className="w-3.5 h-3.5 text-stone-950 flex-shrink-0" />
        <span>✓ Gate Admitted &bull; {status.admittedTimeShort} ({status.elapsedLabel})</span>
      </div>
    );
  }

  return (
    <div className="mt-3.5 inline-flex items-center gap-1.5 bg-emerald-600/90 text-white px-3.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border border-emerald-400/40 shadow-xs">
      <CheckCircleIcon className="w-3.5 h-3.5 text-white flex-shrink-0" />
      <span>Official Admission Confirmed</span>
    </div>
  );
}

function ClassicPassStatusPill({ status }: { status: PassSecurityStatus }) {

  if (status.isExpiredOrDuplicate) {
    return (
      <div className="inline-flex items-center gap-1.5 bg-gradient-to-r from-rose-600 via-red-600 to-rose-700 text-white px-3.5 py-1 rounded-full text-[11px] font-black tracking-wide uppercase shadow-md border border-rose-400 animate-pulse">
        <BanIcon className="w-3.5 h-3.5 text-white flex-shrink-0" />
        <span>PASS ALREADY USED &bull; {status.admittedTimeShort || 'SCANNED'}</span>
      </div>
    );
  }

  if (status.isRecentScan) {
    return (
      <div className="inline-flex items-center gap-1.5 bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 text-stone-950 px-3.5 py-1 rounded-full text-[11px] font-black tracking-wide uppercase shadow-md border border-amber-300">
        <CheckCircleIcon className="w-3.5 h-3.5 text-stone-950 flex-shrink-0" />
        <span>✓ GATE ADMITTED &bull; {status.admittedTimeShort} ({status.elapsedLabel})</span>
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-1 bg-emerald-500 text-white px-3 py-1 rounded-full text-[11px] font-extrabold tracking-wide uppercase shadow-xs">
      <CheckCircleIcon className="w-3.5 h-3.5 text-white flex-shrink-0" />
      <span>ENTRY APPROVED</span>
    </div>
  );
}

export function PassCard(props: PassCardProps) {
  const { pass } = props;

  // Use Luxury Zoned Ticket Stub for Mega Events or zoned events
  if (pass.isMegaEvent || pass.zoneName || pass.zoneId) {
    return <LuxuryEventTicketStub {...props} />;
  }

  // Use Classic Pass for older single-zone/legacy events
  return <ClassicPassCard {...props} />;
}

// ============================================================================
// 1. LUXURY EVENT TICKET STUB (Mega Events, Zoned Seminars, Surat 2026)
// ============================================================================
function QrLightboxModal({
  open,
  onClose,
  qrDataUrl,
  inquiryId,
  passId,
  gateDisplay
}: {
  open: boolean;
  onClose: () => void;
  qrDataUrl: string;
  inquiryId: string;
  passId: string;
  gateDisplay?: string;
}) {
  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !qrDataUrl) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-950/90 backdrop-blur-sm flex items-center justify-center p-4 pb-safe print:hidden"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-sm w-full p-5 text-center space-y-3 shadow-2xl border border-stone-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-black uppercase tracking-widest text-stone-500">
            High-Contrast Gate Scan
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close enlarged QR modal"
            className="w-10 h-10 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-sm flex items-center justify-center cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="bg-white p-3 rounded-2xl border-2 border-stone-900/15 inline-block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qrDataUrl}
            alt="Enlarged Gate Entry QR Code"
            className="w-64 h-64 sm:w-72 sm:h-72 object-contain mx-auto"
          />
        </div>

        <div className="space-y-0.5">
          <div className="font-mono font-black text-lg text-stone-900 select-all">{inquiryId}</div>
          {gateDisplay && (
            <div className="text-xs font-extrabold uppercase tracking-wider text-rose-700">
              {gateDisplay}
            </div>
          )}
          <div className="text-[10px] font-mono text-stone-400">{passId}</div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] py-2.5 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs font-bold cursor-pointer"
        >
          Close QR View
        </button>
      </div>
    </div>
  );
}

function LuxuryEventTicketStub({ pass, qrDataUrl }: PassCardProps) {
  const theme = resolveTierTheme(pass);
  const status = usePassSecurityStatus(pass);
  const [copiedNumber, setCopiedNumber] = React.useState(false);
  const [qrExpanded, setQrExpanded] = React.useState(false);
  const gateDisplay = String(pass.gate || '').trim();
  const hasGate = Boolean(gateDisplay);
  const tierDisplay = pass.zoneName || theme.name;
  const inquiryNumber = pass.seatNumber || pass.inquiryId;
  const badgeDisplay = pass.zoneBadge || theme.badge;

  const handleCopyNumber = () => {
    if (!inquiryNumber || typeof navigator === 'undefined') return;
    navigator.clipboard?.writeText(inquiryNumber).then(() => {
      setCopiedNumber(true);
      setTimeout(() => setCopiedNumber(false), 2000);
    }).catch(() => {});
  };

  return (
    <div
      className={`w-full max-w-md bg-[#FAF9F6] text-stone-900 rounded-3xl shadow-2xl overflow-hidden border-2 transition-all duration-300 flex flex-col print:shadow-none print:border-stone-900 print:w-full ${theme.cardBorder}`}
    >
      {/* 1. Prestigious Royal Header with Dynamic Category Theme */}
      <div className={`bg-gradient-to-br ${theme.headerGradient} text-white p-5 sm:p-6 text-center relative`}>
        {/* Subtle Background Glow Accent */}
        <div className="absolute top-0 right-0 w-36 h-36 bg-white/5 rounded-full blur-2xl pointer-events-none" />

        {/* Top Micro-Header */}
        <div className="flex items-center justify-between gap-2 mb-2 text-[10px] font-bold tracking-[0.2em] uppercase">
          <div className="flex items-center gap-1.5 text-white/80">
            <ShieldCheckIcon className="w-3.5 h-3.5 text-amber-400" />
            <span>{hasGate ? 'Official Gate Pass' : 'Official Entry Pass'}</span>
          </div>
          <span className="text-white/60 tracking-wider">
            {pass.isMegaEvent ? 'Surat 2026' : 'Ek Duje Ke Liye'}
          </span>
        </div>

        {/* Event Main Title */}
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight font-sans uppercase text-white leading-tight drop-shadow-xs">
          Ek Duje Ke Liye
        </h1>
        <p className="text-xs text-white/80 font-medium tracking-wide mt-1">
          {pass.isRecordAttempt || pass.isMegaEvent
            ? 'World Record Couple Seminar • Mr. Manish Vaghasiya'
            : (pass.programName || 'A Special Program for Couples • Mr. Manish Vaghasiya')}
        </p>

        {/* Status Confirmation Pill */}
        <LuxuryPassStatusPill status={status} />
      </div>

      {/* Decorative Category Metallic Foil Trim Bar */}
      <div className={`h-1.5 w-full bg-gradient-to-r ${theme.trimGradient}`} />

      {/* 2. High-Contrast Gate & Pass Number Banner */}
      <div className="bg-stone-900 text-white px-5 py-3.5 border-b border-stone-800">
        {hasGate ? (
          <div className="grid grid-cols-2 gap-3 items-center">
            {/* Left Column: Designated Gate */}
            <div className="border-r border-stone-800 pr-3">
              <span className="text-[9px] font-extrabold text-stone-400 uppercase tracking-widest block">
                Designated Entrance
              </span>
              <div className={`text-lg sm:text-xl font-black tracking-tight uppercase mt-0.5 ${theme.gateText}`}>
                {gateDisplay}
              </div>
            </div>

            {/* Right Column: Pass / Token ID */}
            <div className="pl-1">
              <span className="text-[9px] font-extrabold text-stone-400 uppercase tracking-widest block">
                Pass Number
              </span>
              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                <span className="text-base sm:text-lg font-mono font-black text-white tracking-wider select-all">
                  {inquiryNumber}
                </span>
                <button
                  type="button"
                  onClick={handleCopyNumber}
                  className="text-[10px] font-bold px-2 py-0.5 rounded bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 cursor-pointer print:hidden"
                >
                  {copiedNumber ? '✓ Copied' : 'Copy'}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="text-[9px] font-extrabold text-stone-400 uppercase tracking-widest block">
                Official Pass Number
              </span>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-lg sm:text-xl font-mono font-black text-white tracking-wider select-all">
                  {inquiryNumber}
                </span>
                <button
                  type="button"
                  onClick={handleCopyNumber}
                  className="text-[10px] font-bold px-2 py-0.5 rounded bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 cursor-pointer print:hidden"
                >
                  {copiedNumber ? '✓ Copied' : 'Copy'}
                </button>
              </div>
            </div>
            <div className="text-right">
              <span className="text-[9px] font-extrabold text-stone-400 uppercase tracking-widest block">
                Admits
              </span>
              <div className={`text-xs sm:text-sm font-black uppercase tracking-wide mt-0.5 ${theme.gateText}`}>
                1 Couple (2 Adults)
              </div>
            </div>
          </div>
        )}

        {/* Tier & Badge Strip */}
        <div className="mt-3 pt-2.5 border-t border-stone-800 flex items-center justify-between text-xs flex-wrap gap-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">
              Category:
            </span>
            <span className="text-xs font-black text-white uppercase tracking-wide">
              {tierDisplay}
            </span>
            {badgeDisplay && (
              <span className={`text-[9px] px-2 py-0.5 rounded-md uppercase tracking-wider ${theme.badgeBg}`}>
                {badgeDisplay}
              </span>
            )}
          </div>
          {pass.zonePrice && (
            <span className={`text-[11px] font-black ${theme.priceText}`}>
              ₹{pass.zonePrice.toLocaleString('en-IN')} Couple
            </span>
          )}
        </div>
      </div>

      {/* 3. Physical Ticket Perforation Divider */}
      <div className="relative flex items-center bg-[#FAF8F5] py-2 overflow-hidden">
        <div className="-ml-3.5 w-7 h-7 rounded-full bg-[#FAF9F6] border-2 border-stone-700 shadow-inner flex-shrink-0" />
        <div className="flex-grow border-b-2 border-dashed border-stone-300 mx-2" />
        <div className="-mr-3.5 w-7 h-7 rounded-full bg-[#FAF9F6] border-2 border-stone-700 shadow-inner flex-shrink-0" />
      </div>

      {/* 4. Ticket Body */}
      <div className="px-5 pb-5 pt-1 space-y-4">
        {/* Couple Profile Card */}
        <div className="flex items-center gap-3.5 bg-white border border-stone-200/90 rounded-2xl p-3.5 shadow-xs">
          {pass.couplePhoto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={pass.couplePhoto}
              alt="Couple Photo"
              className={`w-16 h-16 rounded-xl object-cover flex-shrink-0 shadow-xs ${theme.photoBorder}`}
            />
          ) : (
            <div className={`w-16 h-16 rounded-xl bg-gradient-to-br ${theme.headerGradient} text-white font-black flex items-center justify-center flex-shrink-0 text-base shadow-xs ${theme.photoBorder}`}>
              EDKL
            </div>
          )}

          <div className="min-w-0 flex-1">
            <span className={`text-[10px] font-black uppercase tracking-wider block ${theme.lightAccentText}`}>
              Admit One Couple (2 Attendees)
            </span>
            <h2 className="text-base sm:text-lg font-bold text-stone-900 truncate leading-snug">
              {pass.coupleName || 'Respected Couple'}
            </h2>
            <div className="flex items-center gap-1 text-[10px] text-stone-500 font-medium mt-0.5">
              <SparklesIcon className="w-3 h-3 text-amber-500 flex-shrink-0" />
              <span className="truncate">
                {pass.isRecordAttempt || pass.isMegaEvent ? 'World Record Registered Participant' : 'Official Registered Participant'}
              </span>
            </div>
          </div>
        </div>

        {/* Seminar Date, Time & Venue Card */}
        <div className="bg-white border border-stone-200/90 rounded-2xl p-3.5 space-y-1.5 text-xs text-stone-800 shadow-xs">
          <div className="font-bold text-stone-900 text-sm">{pass.programName}</div>
          <div className="text-[11px] text-stone-600 flex items-center gap-2 flex-wrap pt-0.5">
            <span className="inline-flex items-center gap-1 font-semibold text-stone-700">
              <CalendarIcon className="w-3.5 h-3.5 text-stone-500 flex-shrink-0" />
              <span>{formatToDDMMYYYY(pass.programDate)}</span>
            </span>
            <span className="text-stone-300">&bull;</span>
            <span className="inline-flex items-center gap-1 font-semibold text-stone-700">
              <ClockIcon className="w-3.5 h-3.5 text-stone-500 flex-shrink-0" />
              <span>{pass.programTime}</span>
            </span>
          </div>
          <div className="text-[11px] text-stone-600 flex items-start gap-1.5 pt-0.5">
            <MapPinIcon className="w-3.5 h-3.5 text-stone-500 flex-shrink-0 mt-0.5" />
            <span className="leading-snug font-medium">{pass.venue}</span>
          </div>
        </div>

        {/* Scannable Gate Check-in QR Code Card */}
        <div className="bg-white p-4 rounded-2xl border border-stone-200/90 shadow-sm flex flex-col items-center text-center">
          {/* Live Dynamic Security Watermark to Prevent Shared Screenshot Fraud */}
          <LiveSecurityWatermark status={status} />

          {qrDataUrl ? (
            <button
              type="button"
              onClick={() => setQrExpanded(true)}
              className="group relative bg-white p-2 rounded-2xl border border-stone-200 hover:border-stone-400 transition-all cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-rose-500/20"
              title="Tap QR code to enlarge for fast gate scanning"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrDataUrl}
                alt="Gate Check-in QR Code"
                className="w-52 h-52 sm:w-56 sm:h-56 object-contain mx-auto"
              />
              <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-stone-500 group-hover:text-stone-900 print:hidden">
                <SearchIcon className="w-3 h-3 shrink-0" />
                <span>Tap QR to enlarge for gate scanner</span>
              </span>
            </button>
          ) : (
            <div className="w-52 h-52 sm:w-56 sm:h-56 bg-stone-100 rounded-xl flex items-center justify-center text-xs text-stone-400 mx-auto">
              Generating Verification QR...
            </div>
          )}

          <QrLightboxModal
            open={qrExpanded}
            onClose={() => setQrExpanded(false)}
            qrDataUrl={qrDataUrl}
            inquiryId={inquiryNumber}
            passId={pass.passId}
            gateDisplay={gateDisplay}
          />

          <div className="mt-2.5">
            <span className="text-[11px] font-black text-stone-900 uppercase tracking-wider block">
              {hasGate ? `Present for Check-in at ${gateDisplay}` : 'Present QR for Check-in at Entrance'}
            </span>
            <span className="text-[9px] font-mono font-bold text-stone-400 mt-0.5 block">
              SECURITY TOKEN: {pass.passId}
            </span>
          </div>

          <div className="mt-2 text-[9px] font-extrabold uppercase tracking-widest text-stone-400 bg-stone-100 px-3 py-1 rounded-full border border-stone-200">
            Encrypted Asymmetric Pass &bull; Non-Transferable
          </div>
        </div>

        {/* Entry Guidelines & Instructions */}
        <div className="bg-stone-50 border border-stone-200/80 rounded-xl p-3 text-[10px] text-stone-600 space-y-1">
          <div className="font-bold text-stone-800 uppercase tracking-wider text-[9px] mb-1">
            {hasGate ? 'Important Gate Entry Guidelines:' : 'Important Entry Guidelines:'}
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-stone-400 font-bold">&bull;</span>
            <span>Please keep your mobile screen brightness at 100% when presenting this QR.</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-stone-400 font-bold">&bull;</span>
            <span>
              {hasGate ? (
                <>Admitted couple must enter together at designated <strong>{gateDisplay}</strong>.</>
              ) : (
                <>Admitted couple must enter together at the venue entrance.</>
              )}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-stone-400 font-bold">&bull;</span>
            <span>Valid government photo ID may be verified at the entrance gate.</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 2. CLASSIC PASS CARD (For all 19+ Bhavnagar & older production events)
// ============================================================================
function ClassicPassCard({ pass, qrDataUrl }: PassCardProps) {
  const theme = resolveTierTheme(pass);
  const status = usePassSecurityStatus(pass);
  const [qrExpanded, setQrExpanded] = React.useState(false);

  return (
    <div className="w-full max-w-md bg-white text-stone-900 rounded-3xl shadow-2xl overflow-hidden border border-stone-200 flex flex-col print:shadow-none print:border-stone-400">
      {/* Pass Header Banner */}
      <div className={`bg-gradient-to-br ${theme.headerGradient} text-white p-5 text-center relative`}>
        <div className="flex items-center justify-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-rose-200 mb-1">
          <ShieldCheckIcon className="w-3.5 h-3.5" />
          <span>Official Gate Entry Pass</span>
        </div>
        <h1 className="text-xl font-black tracking-tight leading-tight uppercase">EK DUJE KE LIYE</h1>
        <p className="text-xs text-rose-100 font-medium mt-0.5">A Special Program for Couples</p>

        {/* Top Status Banner */}
        <div className="flex items-center justify-center gap-2 mt-3">
          <ClassicPassStatusPill status={status} />
        </div>
      </div>

      {/* Pass Body */}
      <div className="p-5 sm:p-6 flex flex-col items-center text-center space-y-4">
        {/* HERO REGISTRATION NUMBER BOX */}
        <div className="w-full bg-amber-50 border-2 border-amber-300 rounded-2xl p-3.5 text-center shadow-xs">
          <span className="text-[11px] font-black text-amber-900 uppercase tracking-widest block">
            REGISTRATION NUMBER
          </span>
          <div className="text-2xl sm:text-3xl font-black tracking-tight text-amber-950 my-0.5">
            {pass.seatNumber || pass.inquiryId}
          </div>
          <span className="text-[10px] text-amber-800/80 font-semibold block">
            Please present this number or QR code at entry
          </span>
        </div>

        {/* Couple Info with Compact Thumbnail */}
        <div className="flex items-center gap-3 bg-stone-50 border border-stone-200/80 rounded-2xl p-3 w-full text-left">
          {pass.couplePhoto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={pass.couplePhoto}
              alt="Couple"
              className="w-12 h-12 rounded-xl object-cover border border-stone-300 flex-shrink-0"
            />
          ) : (
            <div className="w-12 h-12 rounded-xl bg-rose-100 text-rose-700 font-bold flex items-center justify-center flex-shrink-0 text-sm">
              EDKL
            </div>
          )}
          <div className="min-w-0 flex-1">
            <span className="text-[10px] font-extrabold text-rose-700 uppercase tracking-wider block">
              Admit Couple
            </span>
            <h2 className="text-sm font-bold text-stone-900 truncate">{pass.coupleName}</h2>
          </div>
        </div>

        {/* Event Details Box */}
        <div className="w-full bg-stone-50/70 border border-stone-200/60 rounded-2xl p-3 text-left space-y-1.5 text-xs text-stone-700">
          <div className="font-bold text-stone-900 text-xs leading-snug">{pass.programName}</div>
          <div className="flex items-center gap-1.5 text-[11px] text-stone-600">
            <CalendarIcon className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
            <span>{formatToDDMMYYYY(pass.programDate)}</span>
            <span className="text-stone-300">&bull;</span>
            <ClockIcon className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
            <span>{pass.programTime}</span>
          </div>
          <div className="flex items-start gap-1.5 text-[11px] text-stone-600">
            <MapPinIcon className="w-3.5 h-3.5 text-rose-600 flex-shrink-0 mt-0.5" />
            <span className="leading-tight">{pass.venue}</span>
          </div>
        </div>

        {/* Large, Reliable Gate QR Code */}
        <div className="bg-white p-3.5 rounded-2xl border-2 border-stone-900/10 shadow-sm flex flex-col items-center w-full">
          {/* Live Dynamic Security Watermark */}
          <LiveSecurityWatermark status={status} />
          {qrDataUrl ? (
            <button
              type="button"
              onClick={() => setQrExpanded(true)}
              className="group bg-white p-2 rounded-2xl border border-stone-200 hover:border-stone-400 transition-all cursor-zoom-in focus:outline-none"
              title="Tap QR code to enlarge for fast gate scanning"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrDataUrl}
                alt="Entry QR Code"
                className="w-56 h-56 sm:w-60 sm:h-60 object-contain mx-auto"
              />
              <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-stone-500 group-hover:text-stone-900 print:hidden">
                <SearchIcon className="w-3 h-3 shrink-0" />
                <span>Tap QR to enlarge</span>
              </span>
            </button>
          ) : (
            <div className="w-56 h-56 bg-stone-100 flex items-center justify-center text-xs text-stone-400 mx-auto">
              Generating QR...
            </div>
          )}
          <QrLightboxModal
            open={qrExpanded}
            onClose={() => setQrExpanded(false)}
            qrDataUrl={qrDataUrl}
            inquiryId={pass.seatNumber || pass.inquiryId}
            passId={pass.passId}
          />
          <span className="text-[10px] font-bold text-stone-500 mt-2 uppercase tracking-wider">
            Scan at Gate Entrance
          </span>
        </div>

        {/* Discreet Staff Manual Fallback Box */}
        <div className="w-full bg-stone-100 border border-stone-200 rounded-xl p-2.5 text-center text-stone-600">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-stone-500 font-medium">Pass Security ID:</span>
            <span className="font-bold text-stone-800">{pass.passId}</span>
          </div>
          <span className="text-[9px] text-stone-400 block mt-0.5 font-medium">
            (For gate coordinator use only if camera scanner fails)
          </span>
        </div>

        {/* Security Notice */}
        <p className="text-[10px] text-stone-500 leading-tight text-center">
          Please keep your screen brightness high when presenting this pass at the gate. Valid for admission of registered couple only.
        </p>
      </div>
    </div>
  );
}
