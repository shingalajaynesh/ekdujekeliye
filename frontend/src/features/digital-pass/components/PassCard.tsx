'use client';

import React from 'react';
import { PassData } from '../types';
import { formatToDDMMYYYY } from '@/utils/dateFormat';
import { resolveTierTheme, type TierTheme } from '../utils/tierTheme';
import { resolvePassDisplayIdentity, type PassDisplayIdentity } from '../utils/passDisplay';
import {
  BanIcon,
  CalendarIcon,
  ClockIcon,
  MapPinIcon,
  SearchIcon,
  ShieldCheckIcon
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

  const liveClockStr = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  }).format(new Date(now));

  const admittedTimeStr = scannedTimeMs > 0
    ? new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true
      }).format(new Date(scannedTimeMs))
    : '';

  const admittedTimeShort = scannedTimeMs > 0
    ? new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      }).format(new Date(scannedTimeMs))
    : '';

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

/** Handles both YYYY-MM-DD and DD/MM/YYYY date formats from backend cleanly. */
function formatPassDateParts(raw?: string | null): { display: string; shortDisplay: string; weekday: string } {
  const s = String(raw || '').trim();
  if (!s) return { display: 'Date TBA', shortDisplay: 'TBA', weekday: '' };

  let year = 0;
  let month = 0;
  let day = 0;

  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const dmy = s.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
  if (iso) {
    year = Number(iso[1]);
    month = Number(iso[2]);
    day = Number(iso[3]);
  } else if (dmy) {
    day = Number(dmy[1]);
    month = Number(dmy[2]);
    year = Number(dmy[3]);
  }

  if (!year || !month || !day) {
    const fallback = formatToDDMMYYYY(raw) || s;
    return { display: fallback, shortDisplay: fallback, weekday: '' };
  }

  const dt = new Date(Date.UTC(year, month - 1, day));
  const display = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  }).format(dt);
  const shortDisplay = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'short'
  }).format(dt);
  const weekday = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    weekday: 'short'
  }).format(dt);

  return { display, shortDisplay, weekday };
}

function CelestialRingsPattern({ color }: { color: string }) {
  return (
    <svg
      viewBox="0 0 360 120"
      fill="none"
      className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.14]"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <circle cx="315" cy="18" r="68" stroke={color} strokeWidth="0.9" strokeDasharray="3 4" />
      <circle cx="315" cy="18" r="48" stroke={color} strokeWidth="0.7" />
      <circle cx="315" cy="18" r="26" stroke={color} strokeWidth="0.6" strokeDasharray="2 3" />
      <circle cx="32" cy="108" r="54" stroke={color} strokeWidth="0.7" strokeDasharray="4 4" />
      <path d="M0 92 Q 180 68 360 92" stroke={color} strokeWidth="0.6" />
    </svg>
  );
}

function HeartWatermark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 22" className={className} aria-hidden="true">
      <path
        fill="currentColor"
        d="M12 21.6 10.3 20C4.2 14.5 0 10.7 0 6.1 0 2.6 2.7 0 6.1 0 8.1 0 10 .9 12 2.6 14 .9 15.9 0 17.9 0 21.3 0 24 2.6 24 6.1c0 4.6-4.2 8.4-10.3 13.9L12 21.6Z"
      />
    </svg>
  );
}

function LiveVerificationBar({ status }: { status: PassSecurityStatus }) {
  if (status.isExpiredOrDuplicate) {
    return (
      <div
        role="status"
        className="w-full rounded-xl bg-rose-600 text-white px-2.5 py-1.5 flex items-center justify-between gap-2 text-left shadow-xs"
      >
        <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider truncate">
          <BanIcon className="w-3.5 h-3.5 shrink-0 animate-pulse motion-reduce:animate-none" />
          Already Used {status.scanCount > 1 ? `(${status.scanCount}x)` : ''} &bull; Do Not Re-Admit
        </span>
        <span className="font-mono text-[10px] font-black bg-black/25 px-2 py-0.5 rounded shrink-0">
          {status.elapsedLabel}
        </span>
      </div>
    );
  }

  if (status.isRecentScan) {
    return (
      <div
        role="status"
        className="w-full rounded-xl bg-amber-300 text-stone-950 px-2.5 py-1.5 flex items-center justify-between gap-2 text-left border border-amber-500/40"
      >
        <span className="text-[10px] font-black uppercase tracking-wider truncate">
          ✓ Admitted {status.gate ? `at ${status.gate}` : `(${status.admittedTimeShort})`}
        </span>
        <span className="font-mono text-[10px] font-black bg-white/80 px-2 py-0.5 rounded shrink-0">
          {status.elapsedLabel}
        </span>
      </div>
    );
  }

  return (
    <div className="w-full rounded-full bg-[#F3EFE6] border border-[#D4A853]/40 px-3 py-1 flex items-center justify-between gap-2">
      <div className="flex items-center gap-1.5 min-w-0">
        <span className="relative flex h-2 w-2 shrink-0">
          <span className="animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600" />
        </span>
        <span className="text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-emerald-900 truncate">
          Verified Live Pass
        </span>
      </div>
      <span className="font-mono text-[10px] font-bold text-stone-700 tabular-nums shrink-0">
        {status.liveClockStr}
      </span>
    </div>
  );
}

function HeaderStatusLed({ status }: { status: PassSecurityStatus }) {
  if (status.isExpiredOrDuplicate) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/95 text-white border border-rose-200/50 px-2.5 py-1 text-[9px] font-black uppercase tracking-wider shrink-0">
        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse motion-reduce:animate-none" />
        Used
      </span>
    );
  }
  if (status.isRecentScan) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-300 text-stone-950 border border-amber-100 px-2.5 py-1 text-[9px] font-black uppercase tracking-wider shrink-0">
        <span className="w-1.5 h-1.5 rounded-full bg-stone-950" />
        Admitted
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 backdrop-blur-md text-[#F8E7BA] border border-[#D4A853]/45 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-wider shrink-0">
      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34D399]" />
      Valid Pass
    </span>
  );
}

function QrLightboxModal({
  open,
  onClose,
  qrDataUrl,
  identity,
  categoryLabel,
  gateDisplay,
  passId
}: {
  open: boolean;
  onClose: () => void;
  qrDataUrl: string;
  identity: PassDisplayIdentity;
  categoryLabel: string;
  gateDisplay?: string;
  passId: string;
}) {
  const closeRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !qrDataUrl) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Full screen gate QR code"
      className="fixed inset-0 z-50 bg-[#080B14]/92 backdrop-blur-md flex items-center justify-center p-4 pb-safe print:hidden"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-[28px] bg-[#FFFEFA] p-5 text-center space-y-3 shadow-2xl border-2 border-[#D4A853]/70"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.16em] text-stone-600">
            <ShieldCheckIcon className="w-3.5 h-3.5 text-[#B45309]" />
            High-Contrast Gate Lens
          </span>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close fullscreen QR view"
            className="w-10 h-10 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-sm grid place-items-center cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#090D16] text-[#FFF3C4] px-3 py-1 text-xs font-black uppercase tracking-wide border border-[#D4A853]/40">
          {identity.categoryCode && (
            <span className="rounded bg-[#F6C453] text-[#090D16] px-1.5 py-0.5 font-mono leading-none">
              {identity.categoryCode}
            </span>
          )}
          <span>{categoryLabel}</span>
        </div>

        <div className="bg-white p-2 rounded-2xl border-2 border-stone-200 inline-block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qrDataUrl}
            alt={`Gate Entry QR code for ${identity.finalNumber}`}
            className="w-[min(76vw,290px)] aspect-square object-contain block mx-auto"
          />
        </div>

        <div>
          <p className="font-mono font-black text-2xl text-[#090D16] tracking-wider select-all">
            {identity.finalNumber}
          </p>
          {identity.compactCode && (
            <p className="text-[11px] font-mono font-bold text-[#92621A] uppercase mt-0.5">
              Access Code: {identity.compactCode}
            </p>
          )}
          {gateDisplay && (
            <p className="text-xs font-extrabold uppercase tracking-wider text-rose-700 mt-0.5">
              Entrance: {gateDisplay}
            </p>
          )}
          <p className="text-[10px] font-mono text-stone-400 mt-0.5">Token: {passId}</p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] rounded-full bg-[#090D16] hover:bg-[#141D36] text-[#FFF3C4] text-xs font-bold border border-[#D4A853]/50 cursor-pointer"
        >
          Back to Pass
        </button>
      </div>
    </div>
  );
}

/**
 * Aurelia Porcelain × Celestial Obsidian Collector Atelier Pass.
 * Dual-tone luxury architectural ticket: midnight obsidian crown with shimmering gold foil,
 * Swiss 3-cell boarding telemetry strip (TIER | CODE | FINAL REG NO.), alabaster porcelain QR vault
 * 100% above the fold on mobile, and a warm tonal keepsake stub below the die-cut tear seam.
 */
export function PassCard({ pass, qrDataUrl }: PassCardProps) {
  const theme: TierTheme = resolveTierTheme(pass);
  const status = usePassSecurityStatus(pass);
  const identity = resolvePassDisplayIdentity(pass);
  const [qrOpen, setQrOpen] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [logoFailed, setLogoFailed] = React.useState(false);

  const isZoned = Boolean(pass.isMegaEvent || pass.zoneName || pass.zoneId);
  const categoryName = pass.zoneName || (isZoned ? theme.name : 'Official Couple Entry');
  const badgeText = pass.zoneBadge || (isZoned ? theme.badge : '1 COUPLE');
  const gate = String(pass.gate || '').trim();
  const dateParts = formatPassDateParts(pass.programDate);

  const handleCopy = () => {
    if (!identity.finalNumber || typeof navigator === 'undefined') return;
    navigator.clipboard?.writeText(identity.finalNumber).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => {});
  };

  const obsidianCrown = `linear-gradient(150deg, ${theme.canvas.headerBgStart} 0%, ${theme.canvas.headerBgMid} 55%, ${theme.canvas.headerBgEnd} 100%)`;

  return (
    <article
      className={`relative w-full max-w-md rounded-[28px] overflow-hidden bg-[#FFFEFA] text-stone-900 shadow-[0_24px_60px_-18px_rgba(9,13,22,0.34),0_4px_16px_-4px_rgba(212,168,83,0.18)] border ${theme.cardBorder} print:shadow-none print:border-stone-900`}
    >
      {/* Scoped subtle foil glint keyframes with reduced-motion safeguard */}
      <style>{`
        @keyframes edklFoilSheen {
          0% { transform: translateX(-120%) skewX(-18deg); }
          45%, 100% { transform: translateX(240%) skewX(-18deg); }
        }
        .edkl-foil-sheen {
          animation: edklFoilSheen 6s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .edkl-foil-sheen { animation: none; display: none; }
        }
      `}</style>

      {/* ===================================================================== */}
      {/* 1. CELESTIAL OBSIDIAN CROWN (Header + Highlighted Main Category)      */}
      {/* ===================================================================== */}
      <header className="relative overflow-hidden text-white" style={{ background: obsidianCrown }}>
        <CelestialRingsPattern color={theme.canvas.trimMidColor} />

        {/* Soft gemstone aurora glow top-right */}
        <div
          className="pointer-events-none absolute -top-10 -right-10 w-44 h-44 rounded-full opacity-35 blur-2xl"
          style={{ background: theme.canvas.trimColor }}
          aria-hidden="true"
        />

        {/* Subtle animated metallic light sweep */}
        <div
          className="edkl-foil-sheen pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/10 to-transparent"
          aria-hidden="true"
        />

        {/* Row 1: Ivory Calligraphy Wax Seal + Program Meta + Status LED */}
        <div className="relative px-3.5 pt-2.5 pb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="shrink-0 rounded-xl bg-[#FFFEFA] px-2 py-0.5 border border-[#D4A853]/80 shadow-sm">
              {!logoFailed ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src="/images/pass/ekdl-title.webp"
                  alt="Ek Duje Ke Liye"
                  onError={() => setLogoFailed(true)}
                  className="h-7 sm:h-8 w-auto object-contain block"
                />
              ) : (
                <span className="text-[11px] font-black tracking-tight text-rose-800 uppercase block py-1">
                  EK DUJE KE LIYE
                </span>
              )}
            </div>

            <div className="min-w-0 text-left">
              <span
                className="text-[8.5px] font-extrabold uppercase tracking-[0.18em] block leading-none truncate"
                style={{ color: theme.canvas.subColor }}
              >
                {gate ? `Gate Pass • ${gate}` : 'Official Entry Pass'}
              </span>
              <p className="text-[11.5px] font-bold text-white truncate mt-0.5 leading-tight">
                {dateParts.shortDisplay} &bull; {pass.programTime || 'TBA'}
              </p>
            </div>
          </div>

          <HeaderStatusLed status={status} />
        </div>

        {/* Hairline Foil Divider */}
        <div className={`relative h-[2px] w-full bg-gradient-to-r ${theme.trimGradient}`} />

        {/* Row 2: Highlighted Main Category Band with Category Code Seal */}
        <div className="relative px-3.5 py-2 flex items-center justify-between gap-2 bg-white/[0.04]">
          <div className="flex items-center gap-2 min-w-0 text-left">
            {identity.categoryCode && (
              <span
                className="shrink-0 font-mono text-xs font-black px-2 py-0.5 rounded-md bg-gradient-to-br from-[#FFF3C4] via-[#F6C453] to-[#D97706] text-[#090D16] shadow-xs tracking-wider"
              >
                {identity.categoryCode}
              </span>
            )}
            <h1 className="text-[15px] sm:text-lg font-black uppercase tracking-[0.05em] text-white truncate leading-tight">
              {categoryName}
            </h1>
          </div>

          <span className={`shrink-0 text-[9px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider ${theme.badgeBg}`}>
            {badgeText}
          </span>
        </div>
      </header>

      {/* ===================================================================== */}
      {/* 2. SWISS BOARDING TELEMETRY STRIP (`ACCESS CODE` | `FINAL REG. NO.`)  */}
      {/* Zero mix-up and balanced cleanly across 320px–430px mobile widths!    */}
      {/* ===================================================================== */}
      <div className="bg-gradient-to-r from-[#F9F2E2] via-[#FFFEFA] to-[#F9F2E2] border-b border-[#D4A853]/45 px-3 py-2 flex items-center justify-between gap-2">
        <div className="flex items-center divide-x divide-[#D4A853]/45 min-w-0">
          {identity.compactCode && (
            <div className="pr-2.5 shrink-0 text-left">
              <span className="block text-[8px] font-extrabold uppercase tracking-[0.14em] text-stone-500 leading-none">
                Code
              </span>
              <span className="block font-mono text-sm sm:text-base font-black text-[#7C4E12] leading-tight mt-0.5">
                {identity.compactCode}
              </span>
            </div>
          )}

          <div className={`${identity.compactCode ? 'pl-2.5' : ''} text-left min-w-0`}>
            <span className="block text-[8px] font-extrabold uppercase tracking-[0.14em] text-stone-500 leading-none">
              Final Reg. No.
            </span>
            <div className="font-mono font-black leading-none select-all flex items-baseline mt-0.5 truncate">
              {identity.numberSegment ? (
                <>
                  <span className="text-[13px] sm:text-base text-stone-600">
                    {identity.codePrefix}-
                  </span>
                  <span className="text-lg sm:text-2xl text-[#090D16] tracking-tight">
                    {identity.numberSegment}
                  </span>
                </>
              ) : (
                <span className="text-base sm:text-xl text-[#090D16] tracking-tight">
                  {identity.finalNumber}
                </span>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          aria-label={`Copy pass number ${identity.finalNumber}`}
          className="shrink-0 min-h-[32px] px-2.5 rounded-full bg-[#090D16] hover:bg-[#172038] text-[#FFF3C4] text-[10px] font-extrabold uppercase tracking-wider cursor-pointer border border-[#D4A853]/50 shadow-2xs print:hidden transition-colors"
        >
          {copied ? '✓ Copied' : 'Copy'}
        </button>
      </div>

      {/* ===================================================================== */}
      {/* 3. ALABASTER PORCELAIN QR SANCTUARY (100% ABOVE THE FOLD ON MOBILE!)  */}
      {/* ===================================================================== */}
      <section className="px-3.5 pt-2.5 pb-2.5 flex flex-col items-center text-center bg-[#FFFEFA]">
        <LiveVerificationBar status={status} />

        {qrDataUrl ? (
          <div className="mt-2 flex flex-col items-center">
            {/* Precision Gold Corner Crosshair Brackets cleanly OUTSIDE white quiet zone */}
            <div className="relative p-1.5">
              <span
                className="pointer-events-none absolute top-0 left-0 w-4 h-4 border-t-[2.5px] border-l-[2.5px] rounded-tl-lg"
                style={{ borderColor: theme.canvas.trimColor }}
                aria-hidden="true"
              />
              <span
                className="pointer-events-none absolute top-0 right-0 w-4 h-4 border-t-[2.5px] border-r-[2.5px] rounded-tr-lg"
                style={{ borderColor: theme.canvas.trimColor }}
                aria-hidden="true"
              />
              <span
                className="pointer-events-none absolute bottom-0 left-0 w-4 h-4 border-b-[2.5px] border-l-[2.5px] rounded-bl-lg"
                style={{ borderColor: theme.canvas.trimColor }}
                aria-hidden="true"
              />
              <span
                className="pointer-events-none absolute bottom-0 right-0 w-4 h-4 border-b-[2.5px] border-r-[2.5px] rounded-br-lg"
                style={{ borderColor: theme.canvas.trimColor }}
                aria-hidden="true"
              />

              <button
                type="button"
                onClick={() => setQrOpen(true)}
                aria-label="Maximize gate verification QR code"
                className="bg-white p-1.5 rounded-xl border border-stone-200 hover:border-[#D4A853] shadow-xs cursor-zoom-in block focus:outline-none focus:ring-2 focus:ring-[#D4A853]/50"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrDataUrl}
                  alt={`Entry QR code for ${identity.finalNumber}`}
                  className="w-[164px] h-[164px] sm:w-[192px] sm:h-[192px] object-contain block"
                />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="mt-1 inline-flex items-center gap-1.5 text-[10.5px] font-bold text-stone-700 hover:text-stone-950 cursor-pointer print:hidden"
            >
              <SearchIcon className="w-3 h-3 text-[#92621A] shrink-0" />
              <span>
                {gate ? `Gate Check-in: ${gate}` : 'Present at Entrance'} &bull; Tap QR to Maximize
              </span>
            </button>
          </div>
        ) : (
          <div className="mt-2 w-[164px] h-[164px] sm:w-[192px] sm:h-[192px] rounded-xl bg-stone-100 grid place-items-center text-xs text-stone-500">
            Generating QR...
          </div>
        )}
      </section>

      {/* ===================================================================== */}
      {/* 4. DIE-CUT CONCIERGE TEAR SEAM + DECORATIVE MICRO-BARCODE             */}
      {/* ===================================================================== */}
      <div className="relative h-6 bg-gradient-to-b from-[#FFFEFA] to-[#F7F2E8] flex items-center" aria-hidden="true">
        <span className="-ml-3 w-6 h-6 rounded-full bg-[#EFEBE3] border-r border-[#D4A853]/40 shadow-inner shrink-0" />
        <div className="flex-1 mx-2 flex items-center gap-1.5">
          <div className="flex-1 border-t border-dashed border-[#C7A052]/70" />
          <span className="px-2 py-0.5 rounded-full bg-[#FFFEFA] border border-[#D4A853]/50 flex items-center gap-1 text-[#92621A]">
            <HeartWatermark className="w-2.5 h-2.5" />
            <span className="text-[7px] font-mono font-black tracking-widest">EDKL</span>
          </span>
          <div className="flex-1 border-t border-dashed border-[#C7A052]/70" />
        </div>
        <span className="-mr-3 w-6 h-6 rounded-full bg-[#EFEBE3] border-l border-[#D4A853]/40 shadow-inner shrink-0" />
      </div>

      {/* ===================================================================== */}
      {/* 5. KEEPSAKE GUEST STUB (Couple Medallion, Venue Blueprint, Audit)     */}
      {/* ===================================================================== */}
      <div className="bg-[#F7F2E8] px-3.5 pb-3.5 pt-1.5 space-y-2.5">
        {/* Couple Medallion Card */}
        <div className="rounded-2xl bg-[#FFFEFA] border border-[#D4A853]/45 p-3 shadow-2xs flex items-center gap-3 text-left">
          <div className="relative shrink-0">
            <div className="p-[2px] rounded-full bg-gradient-to-tr from-[#B78428] via-[#FCE6A6] to-[#D4A853] shadow-sm">
              {pass.couplePhoto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={pass.couplePhoto}
                  alt="Couple Portrait"
                  className="w-14 h-14 rounded-full object-cover bg-stone-100 block"
                />
              ) : (
                <div className="w-14 h-14 rounded-full bg-[#090D16] text-[#F8DF9D] font-black text-sm grid place-items-center">
                  EDKL
                </div>
              )}
            </div>
            <span
              className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#090D16] text-[#F6C453] border border-[#FFFEFA] grid place-items-center shadow"
              aria-hidden="true"
            >
              <HeartWatermark className="w-2.5 h-2.5" />
            </span>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-[#8B5E16] truncate">
                Admit 1 Couple &bull; 2 Guests
              </span>
              {pass.zonePrice ? (
                <span className="text-[11px] font-black text-stone-800 bg-[#F4EFE6] border border-[#D4A853]/40 px-2 py-0.5 rounded-full shrink-0 tabular-nums">
                  ₹{pass.zonePrice.toLocaleString('en-IN')}
                </span>
              ) : null}
            </div>
            <h2 className="text-base font-extrabold text-[#090D16] truncate leading-snug mt-0.5">
              {pass.coupleName || 'Respected Couple'}
            </h2>
            <p className="text-[10.5px] text-stone-500 font-medium truncate">
              {pass.isRecordAttempt || pass.isMegaEvent
                ? 'World Record Registered Couple'
                : 'Official Registered Guest'}
            </p>
          </div>
        </div>

        {/* Architectural Schedule & Venue Blueprint */}
        <div className="rounded-2xl bg-[#FFFEFA] border border-stone-200/90 p-3 shadow-2xs text-left space-y-2">
          <div className="flex items-center justify-between gap-2 border-b border-stone-200/80 pb-1.5">
            <span className="text-xs font-extrabold text-stone-900 leading-snug truncate">
              {pass.programName || 'Ek Duje Ke Liye'}
            </span>
            {gate && (
              <span className="text-[9.5px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#090D16] text-[#F6D58E] shrink-0">
                {gate}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 divide-x divide-stone-200 text-[11px]">
            <div className="pr-2 flex items-center gap-2 min-w-0">
              <CalendarIcon className="w-3.5 h-3.5 text-[#92621A] shrink-0" />
              <div className="min-w-0">
                <span className="text-[8.5px] font-bold uppercase tracking-wider text-stone-400 block leading-none">
                  Date {dateParts.weekday ? `(${dateParts.weekday})` : ''}
                </span>
                <span className="font-bold text-stone-900 truncate block mt-0.5">{dateParts.display}</span>
              </div>
            </div>

            <div className="pl-2.5 flex items-center gap-2 min-w-0">
              <ClockIcon className="w-3.5 h-3.5 text-[#92621A] shrink-0" />
              <div className="min-w-0">
                <span className="text-[8.5px] font-bold uppercase tracking-wider text-stone-400 block leading-none">
                  Reporting Time
                </span>
                <span className="font-bold text-stone-900 truncate block mt-0.5">{pass.programTime || 'TBA'}</span>
              </div>
            </div>
          </div>

          {pass.venue && (
            <div className="flex items-start gap-2 pt-1.5 border-t border-stone-100 text-[11px] text-stone-700">
              <MapPinIcon className="w-3.5 h-3.5 text-[#92621A] shrink-0 mt-0.5" />
              <span className="font-medium leading-snug">{pass.venue}</span>
            </div>
          )}
        </div>

        {/* Separated Security Credential Footer */}
        <footer className="rounded-xl bg-[#EFE9DC] border border-[#D4A853]/35 px-3 py-2 text-left space-y-1 text-[10px] text-stone-700">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-stone-500">Security Token:</span>
            <span className="font-mono font-bold text-stone-900 select-all">{pass.passId}</span>
          </div>
          {identity.inquiryReference && (
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-stone-500">Original Inquiry Ref:</span>
              <span className="font-mono font-bold text-stone-800 select-all">{identity.inquiryReference}</span>
            </div>
          )}
          <div className="pt-1 border-t border-[#D4A853]/30 flex flex-wrap items-center justify-between gap-1 text-[9.5px] text-stone-600">
            <span className="font-bold text-[#7C4E12]">આપનું હાર્દિક સ્વાગત છે.</span>
            <span>Max brightness &bull; Enter together &bull; Valid Photo ID</span>
          </div>
        </footer>
      </div>

      <QrLightboxModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        qrDataUrl={qrDataUrl}
        identity={identity}
        categoryLabel={categoryName}
        gateDisplay={gate || undefined}
        passId={pass.passId}
      />
    </article>
  );
}
