import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Submission } from '../../../../../types';
import { CheckIcon, DownloadIcon, StarIcon, ClockIcon, SettingsIcon } from '../../../../../components/Icons';
import { CoordPatch, isFrameAdjusted, isFramePrinted } from '../types';
import { LivePreviewCanvas } from './LivePreviewCanvas';
import { FrameAlignmentSliders } from './FrameAlignmentSliders';
import { frameToken, getTierDisplayInfo } from '../services/canvasUtils';

interface FrameCardProps {
  sub: Submission;
  isSelected: boolean;
  onToggleSelect: (id: string) => void;
  globalFrameImg: HTMLImageElement | null;
  defaultProgramId?: string;
  autoSaveState?: 'saving' | 'saved';
  isSaving: boolean;
  isSaved: boolean;
  isDownloadingPng?: boolean;
  isAlignOpen: boolean;
  showTierBadge?: boolean;
  onToggleAlign: (id: string) => void;
  onRotatePhoto: (id: string, deltaDeg: number) => void;
  onSaveSingleAlignment: (sub: Submission) => void;
  onDownloadSingleFrame: (sub: Submission) => void;
  onUpdateCoords: (id: string, patch: CoordPatch) => void;
}

export const FrameCard: React.FC<FrameCardProps> = React.memo(({
  sub,
  isSelected,
  onToggleSelect,
  globalFrameImg,
  defaultProgramId,
  autoSaveState,
  isSaving,
  isSaved,
  isDownloadingPng = false,
  isAlignOpen,
  showTierBadge = true,
  onToggleAlign,
  onRotatePhoto,
  onSaveSingleAlignment,
  onDownloadSingleFrame,
  onUpdateCoords
}) => {
  const isPaid = sub.status === 'approved' || sub.payment?.status === 'captured';
  const tierInfo = getTierDisplayInfo(sub);
  const shouldRenderTierBadge = showTierBadge && (tierInfo.id !== 'general' || Boolean(sub.zoneName));

  // Local unthrottled alignment state for silky 60fps preview updates
  const [localZoom, setLocalZoom] = useState(sub.photoZoom ?? 1.0);
  const [localOffsetX, setLocalOffsetX] = useState(sub.photoOffsetX ?? 0);
  const [localOffsetY, setLocalOffsetY] = useState(sub.photoOffsetY ?? 0);
  const [localRotate, setLocalRotate] = useState(sub.photoRotate ?? 0);

  useEffect(() => {
    setLocalZoom(sub.photoZoom ?? 1.0);
  }, [sub.photoZoom]);

  useEffect(() => {
    setLocalOffsetX(sub.photoOffsetX ?? 0);
  }, [sub.photoOffsetX]);

  useEffect(() => {
    setLocalOffsetY(sub.photoOffsetY ?? 0);
  }, [sub.photoOffsetY]);

  useEffect(() => {
    setLocalRotate(sub.photoRotate ?? 0);
  }, [sub.photoRotate]);

  // Coalesced batch timer so Reset All / multi-axis adjustments emit ONE parent sync + ONE PUT
  const pendingPatchRef = useRef<CoordPatch>({});
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (flushTimerRef.current) clearTimeout(flushTimerRef.current);
    };
  }, []);

  const handleLocalCoordsPatch = useCallback(
    (inquiryId: string, patch: CoordPatch) => {
      if (patch.photoZoom !== undefined) setLocalZoom(patch.photoZoom);
      if (patch.photoOffsetX !== undefined) setLocalOffsetX(patch.photoOffsetX);
      if (patch.photoOffsetY !== undefined) setLocalOffsetY(patch.photoOffsetY);
      if (patch.photoRotate !== undefined) setLocalRotate(patch.photoRotate);

      pendingPatchRef.current = { ...pendingPatchRef.current, ...patch };
      if (flushTimerRef.current) clearTimeout(flushTimerRef.current);

      flushTimerRef.current = setTimeout(() => {
        const batch = pendingPatchRef.current;
        pendingPatchRef.current = {};
        if (Object.keys(batch).length > 0) {
          onUpdateCoords(inquiryId, batch);
        }
      }, 150);
    },
    [onUpdateCoords]
  );

  const handleCanvasPan = useCallback(
    (nextX: number, nextY: number) => {
      handleLocalCoordsPatch(sub.inquiryId, { photoOffsetX: nextX, photoOffsetY: nextY });
    },
    [handleLocalCoordsPatch, sub.inquiryId]
  );

  const photoSrc = sub.photoThumbnailUrl || sub.normalUrl || sub.couplePhoto;

  const buildMergedSub = (): Submission => ({
    ...sub,
    photoZoom: localZoom,
    photoOffsetX: localOffsetX,
    photoOffsetY: localOffsetY,
    photoRotate: localRotate
  });

  return (
    <div
      className={`bg-white border rounded-2xl p-2.5 sm:p-4 transition-colors shadow-2xs flex flex-col gap-2.5 sm:gap-3 ${
        isSelected
          ? 'border-amber-400 ring-2 ring-amber-500/20 bg-gradient-to-r from-amber-50/25 to-white'
          : 'border-slate-200/90 opacity-95 hover:opacity-100'
      }`}
    >
      {/* Top Row: Checkbox + Names + Badges + Actions */}
      <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-2">
        <div className="flex items-start gap-2 sm:gap-2.5 min-w-0 flex-1">
          <input
            type="checkbox"
            checked={isSelected}
            onChange={() => onToggleSelect(sub.inquiryId)}
            className="w-4 h-4 rounded text-amber-600 accent-amber-600 cursor-pointer mt-0.5 sm:mt-1 shrink-0"
            aria-label={`Select ${sub.inquiryId}`}
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
              <h4 className="font-extrabold text-slate-900 text-xs sm:text-sm leading-tight truncate max-w-[200px] sm:max-w-none">
                {sub.husbandName} &amp; {sub.wifeName} {sub.surname}
              </h4>

              <span
                className="text-[10px] font-extrabold px-1.5 py-0.2 bg-rose-50 text-rose-700 border border-rose-200 rounded-md shrink-0"
                title={sub.seatNumber ? `Inquiry ${sub.inquiryId}` : undefined}
              >
                {frameToken(sub)}
              </span>

              {shouldRenderTierBadge && (
                <span
                  className={`text-[10px] font-black px-1.5 py-0.2 rounded-md border flex items-center gap-1 shrink-0 ${tierInfo.borderClass}`}
                  title={`Tier: ${tierInfo.name}`}
                >
                  <span>{tierInfo.badge || tierInfo.name}</span>
                  {tierInfo.price ? (
                    <span className="opacity-80 font-mono text-[9px]">₹{tierInfo.price}</span>
                  ) : null}
                </span>
              )}

              {sub.isVip && (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-black px-1.5 py-0.2 rounded-md bg-amber-100 text-amber-900 border border-amber-300 shrink-0">
                  <StarIcon className="w-2.5 h-2.5 shrink-0" />
                  <span>VIP</span>
                </span>
              )}

              {isPaid ? (
                <span className="text-[10px] font-black px-1.5 py-0.2 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-0.5 shrink-0">
                  <CheckIcon className="w-2.5 h-2.5" />
                  <span>PAID</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-black px-1.5 py-0.2 rounded-md bg-amber-100 text-amber-800 border border-amber-300 shrink-0">
                  <ClockIcon className="w-2.5 h-2.5 shrink-0" />
                  <span>PENDING</span>
                </span>
              )}

              {(!sub.couplePhoto || sub.couplePhoto.includes('sample_couple')) && (
                <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded-full bg-rose-100 text-rose-800 border border-rose-300 shrink-0">
                  Photo Pending
                </span>
              )}

              {isFramePrinted(sub) ? (
                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-0.5 shrink-0">
                  <CheckIcon className="w-2.5 h-2.5" />
                  <span>Printed</span>
                </span>
              ) : (
                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-rose-50 text-rose-700 border border-rose-200 shrink-0">
                  Pending Print
                </span>
              )}

              {isFrameAdjusted(sub) && (
                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-amber-50 text-amber-700 border border-amber-200 shrink-0">
                  Adjusted
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 mt-0.5 text-slate-500 text-[11px] truncate">
              <span>Batch #{sub.frameExportBatch || 1}</span>
              <span>•</span>
              <span className="truncate">{sub.programName || defaultProgramId || 'Session'}</span>
              {sub.gate ? (
                <>
                  <span>•</span>
                  <span className="font-semibold text-slate-700">{sub.gate}</span>
                </>
              ) : null}
            </div>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 w-full sm:w-auto justify-end">
          {autoSaveState === 'saving' ? (
            <span className="text-[9px] font-bold text-amber-600 flex items-center gap-1 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
              <div className="w-2 h-2 border border-amber-600 border-t-transparent rounded-full animate-spin" />
              <span>Saving</span>
            </span>
          ) : autoSaveState === 'saved' ? (
            <span className="text-[9px] font-bold text-emerald-700 flex items-center gap-0.5 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
              <CheckIcon className="w-2.5 h-2.5" />
              <span>Saved</span>
            </span>
          ) : null}

          <button
            type="button"
            onClick={() => onRotatePhoto(sub.inquiryId, 90)}
            className="px-2 py-1 min-h-[32px] sm:min-h-0 bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer active:scale-95"
            title="Rotate photo 90° clockwise"
          >
            <span className="text-sm font-black">↻</span>
            <span>{localRotate ? `${localRotate}°` : 'Rotate'}</span>
          </button>

          <button
            type="button"
            onClick={() => onSaveSingleAlignment(buildMergedSub())}
            disabled={isSaving}
            className={`px-2 py-1 min-h-[32px] sm:min-h-0 rounded-lg text-xs font-bold transition-all flex items-center gap-1 border cursor-pointer ${
              isSaved
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
            }`}
            title="Save Zoom, Position & Rotation"
          >
            {isSaving ? (
              <div className="w-3 h-3 border-2 border-slate-600 border-t-transparent rounded-full animate-spin" />
            ) : isSaved ? (
              <>
                <CheckIcon className="w-3 h-3 text-emerald-600" />
                <span className="hidden sm:inline">Saved</span>
              </>
            ) : (
              <span>Save</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onDownloadSingleFrame(buildMergedSub())}
            disabled={isDownloadingPng}
            className="px-2 py-1 min-h-[32px] sm:min-h-0 bg-amber-50 hover:bg-amber-100 disabled:opacity-60 text-amber-800 border border-amber-200 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
            title="Download single high-res framed photo"
          >
            {isDownloadingPng ? (
              <div className="w-3 h-3 border-2 border-amber-600 border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <DownloadIcon className="w-3 h-3" />
                <span className="hidden sm:inline">Save Photo</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onToggleAlign(sub.inquiryId)}
            className={`px-2.5 py-1 min-h-[32px] sm:min-h-0 rounded-lg text-xs font-bold border transition-all cursor-pointer flex items-center gap-1 sm:hidden ${
              isAlignOpen
                ? 'bg-amber-600 text-white border-amber-700 shadow-xs'
                : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'
            }`}
          >
            <SettingsIcon className="w-3 h-3" />
            <span>{isAlignOpen ? 'Done' : 'Adjust'}</span>
          </button>
        </div>
      </div>

      {/* Middle: Lazy 60fps Canvas Preview + Compact Alignment Controls */}
      <div className="flex flex-col sm:flex-row items-start gap-2.5 sm:gap-3 w-full">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <LivePreviewCanvas
            inquiryId={frameToken(sub)}
            photoSrc={photoSrc}
            photoZoom={localZoom}
            photoOffsetX={localOffsetX}
            photoOffsetY={localOffsetY}
            photoRotate={localRotate}
            frameImg={globalFrameImg}
            enableTouchPan={isAlignOpen}
            onPanOffset={handleCanvasPan}
          />
          {!isAlignOpen && (
            <div className="sm:hidden flex-1 text-[11px] text-slate-500 space-y-1">
              <div className="font-mono text-slate-700 font-bold">
                Zoom {localZoom.toFixed(2)}x • X:{localOffsetX} Y:{localOffsetY}
              </div>
              <button
                type="button"
                onClick={() => onToggleAlign(sub.inquiryId)}
                className="px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-bold text-xs cursor-pointer"
              >
                Adjust Position &amp; Zoom
              </button>
            </div>
          )}
        </div>

        <FrameAlignmentSliders
          inquiryId={sub.inquiryId}
          photoZoom={localZoom}
          photoOffsetX={localOffsetX}
          photoOffsetY={localOffsetY}
          onUpdateCoords={handleLocalCoordsPatch}
          isAlignOpen={isAlignOpen}
        />
      </div>
    </div>
  );
});

FrameCard.displayName = 'FrameCard';
