'use client';

import React from 'react';
import {
  CheckCircleIcon,
  AlertTriangleIcon,
  XIcon,
  ImageIcon,
  PhoneIcon,
  MapPinIcon,
  CrownIcon,
  TicketIcon
} from '../../../../components/Icons';
import { resolveDisplayImageUrl } from '../../../../utils/mediaPresets';
import { ScanDisplayResult } from '../types';

interface ScanResultCardProps {
  latestResult: ScanDisplayResult;
  photoError: boolean;
  setPhotoError: (err: boolean) => void;
  onShowPhotoModal: () => void;
  onDismiss: () => void;
  deviceId: string;
}

export const ScanResultCard: React.FC<ScanResultCardProps> = ({
  latestResult,
  photoError,
  setPhotoError,
  onShowPhotoModal,
  onDismiss,
  deviceId
}) => {
  return (
    <div
      onClick={onDismiss}
      className={`rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 border shadow-xl transition-all animate-in fade-in-50 duration-200 relative overflow-hidden bg-white cursor-pointer ${
        latestResult.type === 'VALID' || latestResult.type === 'VALID_OFFLINE'
          ? 'border-emerald-400 text-emerald-950 ring-4 ring-emerald-500/10'
          : latestResult.type === 'ALREADY_SCANNED'
          ? 'border-amber-400 text-amber-950 ring-4 ring-amber-500/15'
          : 'border-rose-400 text-rose-950 ring-4 ring-rose-500/15'
      }`}
      title="Tap anywhere to dismiss and scan next attendee"
    >
      {/* Top Status Banner */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          {latestResult.type === 'VALID' || latestResult.type === 'VALID_OFFLINE' ? (
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-emerald-600 text-white flex items-center justify-center flex-shrink-0 shadow-xs">
              <CheckCircleIcon className="w-6 h-6 sm:w-7 sm:h-7" />
            </div>
          ) : latestResult.type === 'ALREADY_SCANNED' ? (
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-amber-500 text-white flex items-center justify-center flex-shrink-0 shadow-xs">
              <AlertTriangleIcon className="w-6 h-6 sm:w-7 sm:h-7" />
            </div>
          ) : (
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-rose-600 text-white flex items-center justify-center flex-shrink-0 shadow-xs">
              <AlertTriangleIcon className="w-6 h-6 sm:w-7 sm:h-7" />
            </div>
          )}

          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base sm:text-lg font-black tracking-tight">{latestResult.title}</h3>
              <span
                className={`text-[9px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider ${
                  latestResult.type === 'VALID' || latestResult.type === 'VALID_OFFLINE'
                    ? 'bg-emerald-100 text-emerald-800'
                    : latestResult.type === 'ALREADY_SCANNED'
                    ? 'bg-amber-100 text-amber-900 border border-amber-300'
                    : 'bg-rose-100 text-rose-800'
                }`}
              >
                {latestResult.type === 'VALID' || latestResult.type === 'VALID_OFFLINE'
                  ? '2 Adults Admitted'
                  : latestResult.type === 'WRONG_EVENT'
                  ? 'Old Seminar / Wrong Batch'
                  : latestResult.type === 'ALREADY_SCANNED'
                  ? 'Duplicate Entry'
                  : latestResult.type === 'TIER_MISMATCH'
                  ? 'Wrong Gate / Tier Mismatch'
                  : latestResult.type === 'QUOTA_EXCEEDED'
                  ? 'Scanner Limit Reached'
                  : latestResult.type}
              </span>
            </div>
            <p className="text-xs text-stone-600 mt-0.5 font-medium">{latestResult.message}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDismiss();
          }}
          className="text-stone-400 hover:text-stone-700 p-1.5 rounded-full hover:bg-stone-100 transition-colors"
          aria-label="Dismiss Card"
        >
          <XIcon className="w-4 h-4" />
        </button>
      </div>

      {/* Directional Action Box for Security Guard during Tier Mismatch */}
      {latestResult.type === 'TIER_MISMATCH' && (
        <div className="mt-3 p-3 bg-rose-50 border-2 border-rose-300 rounded-2xl text-xs space-y-1">
          <span className="text-[10px] uppercase font-black tracking-wider text-rose-800 block">
            {latestResult.assignedGate ? 'Direct Attendee To:' : 'Category Mismatch:'}
          </span>
          <div className="text-sm sm:text-base font-black text-rose-950 flex items-center gap-1.5 flex-wrap">
            {latestResult.assignedGate && (
              <span className="inline-flex items-center gap-1">
                <MapPinIcon className="w-4 h-4 text-rose-700 shrink-0" />
                <span>{latestResult.assignedGate}</span>
              </span>
            )}
            {latestResult.attendeeTier && (
              <span className="text-xs bg-rose-200 text-rose-900 px-2 py-0.5 rounded-md font-bold">
                {latestResult.attendeeTier}
              </span>
            )}
          </div>
          {latestResult.stationGate && (
            <p className="text-[10px] text-rose-700 font-medium">
              This scanner station is restricted to: {latestResult.stationGate}
            </p>
          )}
        </div>
      )}

      {/* Quota Exceeded Box */}
      {latestResult.type === 'QUOTA_EXCEEDED' && (
        <div className="mt-3 p-3 bg-rose-50 border-2 border-rose-300 rounded-2xl text-xs space-y-0.5 text-rose-950 font-bold">
          <span className="block text-rose-900 text-[10px] uppercase tracking-wider font-black">Capacity Limit:</span>
          <span>Station #{latestResult.stationNumber} reached maximum limit ({latestResult.stationQuota}/{latestResult.stationQuota}). Direct attendee to supervisor or adjacent gate.</span>
        </div>
      )}

      {/* Attendee Details & Couple Photo Thumbnail */}
      {(latestResult.coupleName || latestResult.inquiryId || latestResult.passId) && (
        <div className="mt-4 pt-3.5 border-t border-stone-100">
          <div className="flex items-start gap-3.5">
            {/* Couple Photo Thumbnail with fallback & click to expand */}
            <div
              className="relative flex-shrink-0 cursor-pointer group"
              onClick={(e) => {
                if (latestResult.couplePhoto && !photoError) {
                  e.stopPropagation();
                  onShowPhotoModal();
                }
              }}
              title={latestResult.couplePhoto ? "Tap to inspect enlarged photo" : undefined}
            >
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl sm:rounded-2xl overflow-hidden border border-stone-200 shadow-sm bg-stone-100 flex items-center justify-center relative">
                <img
                  key={latestResult.passId || latestResult.inquiryId || latestResult.couplePhoto || 'photo'}
                  src={photoError || !latestResult.couplePhoto ? '/sample_couple.png' : resolveDisplayImageUrl(latestResult.couplePhoto, 'thumbnail')}
                  alt={latestResult.coupleName || 'Couple Photo'}
                  loading="eager"
                  decoding="async"
                  onError={() => setPhotoError(true)}
                  className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                />
                {latestResult.couplePhoto && !photoError && (
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors flex items-center justify-center pointer-events-none">
                    <ImageIcon className="w-5 h-5 text-white opacity-0 group-hover:opacity-100 drop-shadow-md transition-opacity" />
                  </div>
                )}
              </div>
              {(latestResult.vipCategory === 'INFLUENCER' || latestResult.freeSeatType === 'INFLUENCER' || latestResult.tags?.includes('INFLUENCER')) ? (
                <span className="absolute -top-1.5 -right-1.5 bg-gradient-to-r from-purple-600 to-indigo-700 text-white font-black text-[9px] px-2 py-0.5 rounded-full shadow-xs border border-purple-300 inline-flex items-center gap-1">
                  <CrownIcon className="w-2.5 h-2.5 shrink-0" />
                  <span>INFLUENCER</span>
                </span>
              ) : (latestResult.freeSeatType || latestResult.tags?.includes('FREE_PASS')) ? (
                <span className="absolute -top-1.5 -right-1.5 bg-emerald-600 text-white font-black text-[9px] px-2 py-0.5 rounded-full shadow-xs border border-emerald-300 inline-flex items-center gap-1">
                  <TicketIcon className="w-2.5 h-2.5 shrink-0" />
                  <span>FREE PASS</span>
                </span>
              ) : latestResult.isVip ? (
                <span className="absolute -top-1.5 -right-1.5 bg-amber-500 text-stone-950 font-black text-[9px] px-2 py-0.5 rounded-full shadow-xs border border-amber-300">
                  VIP
                </span>
              ) : null}
            </div>

            {/* Names & VIP Ribbon */}
            <div className="flex-1 min-w-0 space-y-1">
              {(latestResult.vipCategory === 'INFLUENCER' || latestResult.freeSeatType === 'INFLUENCER' || latestResult.tags?.includes('INFLUENCER')) ? (
                <div className="inline-flex items-center gap-1 bg-purple-100 border border-purple-300 text-purple-950 px-2 py-0.5 rounded-md text-[10px] font-black tracking-wider uppercase">
                  <CrownIcon className="w-3 h-3 shrink-0" />
                  <span>INFLUENCER VIP PASS &bull; PRIORITY SEATING</span>
                </div>
              ) : (latestResult.freeSeatType || latestResult.tags?.includes('FREE_PASS')) ? (
                <div className="inline-flex items-center gap-1 bg-emerald-100 border border-emerald-300 text-emerald-950 px-2 py-0.5 rounded-md text-[10px] font-black tracking-wider uppercase">
                  <TicketIcon className="w-3 h-3 shrink-0" />
                  <span>SPECIAL GUEST &bull; COMPLIMENTARY PASS</span>
                </div>
              ) : latestResult.isVip ? (
                <div className="inline-flex items-center gap-1 bg-amber-50 border border-amber-300 text-amber-900 px-2 py-0.5 rounded-md text-[10px] font-black tracking-wider uppercase">
                  <span>VIP PASS &bull; PRIORITY SEATING</span>
                </div>
              ) : null}

              {latestResult.coupleName && (
                <div className="truncate">
                  <span className="text-[10px] uppercase font-extrabold text-stone-500 block tracking-wider">
                    Couple Names
                  </span>
                  <span className="font-black text-stone-900 text-base sm:text-lg block leading-tight truncate">
                    {latestResult.coupleName}
                  </span>
                </div>
              )}

              <div className="flex items-center gap-2 text-xs flex-wrap pt-0.5">
                {(latestResult.seatNumber || latestResult.inquiryId) && (
                  <span className="font-mono font-black text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200/60 text-[11px]">
                    {latestResult.seatNumber || latestResult.inquiryId}
                  </span>
                )}
                {latestResult.phoneNumber && (
                  <span className="text-[11px] text-stone-600 font-bold flex items-center gap-1">
                    <PhoneIcon className="w-3 h-3 text-stone-400" />
                    <span>{latestResult.phoneNumber}</span>
                  </span>
                )}
                {(latestResult.gate || latestResult.zoneName) && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-300">
                    {latestResult.gate && (
                      <span className="inline-flex items-center gap-0.5">
                        <MapPinIcon className="w-3 h-3 text-slate-500 shrink-0" />
                        <span>{latestResult.gate}</span>
                      </span>
                    )}
                    {latestResult.gate && latestResult.zoneName && <span> • </span>}
                    {latestResult.zoneName && <span>{latestResult.zoneName}</span>}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Gate Device & Operator Audit Strip */}
          <div className="mt-3 bg-stone-50 border border-stone-200 rounded-xl p-2.5 text-[11px] text-stone-700 space-y-1">
            <div className="flex items-center justify-between flex-wrap gap-1">
              <span className="font-bold text-stone-900">
                Gate Staff: {latestResult.scannedByOperator || 'Gate Staff'} ({latestResult.scannedByDevice || deviceId})
              </span>
              <span className="text-stone-500 font-mono text-[10px]">
                {latestResult.timestamp}
              </span>
            </div>

            {latestResult.firstScannedAt && (
              <div className="text-amber-900 font-bold pt-1 border-t border-amber-200/70 text-[11px] flex items-center justify-between">
                <span>
                  First Check-in: {new Date(latestResult.firstScannedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </span>
                <span className="text-[10px] text-amber-700 font-mono">
                  Scan #{latestResult.scanCount || 2}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Action & Smooth Countdown Bar */}
      <div className="mt-4 pt-3 border-t border-stone-100 space-y-2">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDismiss();
          }}
          className="w-full py-2.5 bg-stone-900 hover:bg-stone-800 text-white font-extrabold rounded-xl text-xs transition-all shadow-sm cursor-pointer text-center flex items-center justify-center gap-1.5"
        >
          <span>Admit Next Couple</span>
          <span className="text-stone-400 text-[10px] font-medium">(Tap anywhere to scan next)</span>
        </button>

        {/* CSS countdown progress bar */}
        <div className="w-full h-1.5 bg-stone-100 rounded-full overflow-hidden">
          <div
            key={`${latestResult.passId || latestResult.inquiryId || latestResult.title}-${latestResult.timestamp}`}
            className="h-full bg-rose-600 rounded-full"
            style={{
              animation: 'shrinkProgress 3600ms linear forwards'
            }}
          />
        </div>
      </div>
    </div>
  );
};
