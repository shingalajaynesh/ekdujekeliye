import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Submission } from '../../../../../types';
import { CheckIcon, DownloadIcon, StarIcon, ClockIcon, SettingsIcon } from '../../../../../components/Icons';
import { CoordField } from '../types';
import { LivePreviewCanvas } from './LivePreviewCanvas';
import { FrameAlignmentSliders } from './FrameAlignmentSliders';
import { getTierDisplayInfo } from '../services/canvasUtils';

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
  onToggleAlign: (id: string) => void;
  onRotatePhoto: (id: string, deltaDeg: number) => void;
  onSaveSingleAlignment: (sub: Submission) => void;
  onDownloadSingleFrame: (sub: Submission) => void;
  onUpdateCoord: (id: string, field: CoordField, val: number) => void;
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
  onToggleAlign,
  onRotatePhoto,
  onSaveSingleAlignment,
  onDownloadSingleFrame,
  onUpdateCoord
}) => {
  const isPaid = sub.status === 'approved' || sub.payment?.status === 'captured';
  const tierInfo = getTierDisplayInfo(sub);

  // Local state for smooth, unthrottled 60 FPS slider interactions
  const [localZoom, setLocalZoom] = useState(sub.photoZoom ?? 1.0);
  const [localOffsetX, setLocalOffsetX] = useState(sub.photoOffsetX ?? 0);
  const [localOffsetY, setLocalOffsetY] = useState(sub.photoOffsetY ?? 0);

  useEffect(() => {
    setLocalZoom(sub.photoZoom ?? 1.0);
  }, [sub.photoZoom]);

  useEffect(() => {
    setLocalOffsetX(sub.photoOffsetX ?? 0);
  }, [sub.photoOffsetX]);

  useEffect(() => {
    setLocalOffsetY(sub.photoOffsetY ?? 0);
  }, [sub.photoOffsetY]);

  const debounceTimerRef = useRef<Record<string, NodeJS.Timeout>>({});

  const handleLocalCoordChange = (inquiryId: string, field: CoordField, val: number) => {
    if (field === 'photoZoom') setLocalZoom(val);
    if (field === 'photoOffsetX') setLocalOffsetX(val);
    if (field === 'photoOffsetY') setLocalOffsetY(val);

    if (debounceTimerRef.current[field]) {
      clearTimeout(debounceTimerRef.current[field]);
    }
    // Debounce calling parent state & auto-save to eliminate UI lag while sliding
    debounceTimerRef.current[field] = setTimeout(() => {
      onUpdateCoord(inquiryId, field, val);
    }, 180);
  };

  const localSub = useMemo(
    () => ({
      ...sub,
      photoZoom: localZoom,
      photoOffsetX: localOffsetX,
      photoOffsetY: localOffsetY
    }),
    [sub, localZoom, localOffsetX, localOffsetY]
  );

  return (
    <div
      className={`bg-white border rounded-2xl p-3 sm:p-4 transition-all shadow-xs flex flex-col gap-3 ${
        isSelected
          ? 'border-amber-400 ring-2 ring-amber-500/20 bg-gradient-to-r from-amber-50/25 to-white shadow-sm'
          : 'border-slate-200/90 opacity-90 hover:opacity-100'
      }`}
    >
      {/* Top Row: Checkbox + Names + Tier Badge + Status Badges + Action Buttons */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0">
          <input
            type="checkbox"
            checked={isSelected}
            onChange={() => onToggleSelect(sub.inquiryId)}
            className="w-4 h-4 rounded text-amber-600 accent-amber-600 cursor-pointer mt-1 shrink-0"
            aria-label={`Select ${sub.inquiryId}`}
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h4 className="font-extrabold text-slate-900 text-xs sm:text-sm leading-tight truncate">
                {sub.husbandName} &amp; {sub.wifeName} {sub.surname}
              </h4>

              {/* Inquiry Token */}
              <span className="text-[10px] font-extrabold px-1.5 py-0.2 bg-rose-50 text-rose-700 border border-rose-200 rounded-md shrink-0">
                {sub.inquiryId}
              </span>

              {/* Strict Tier Pass Badge */}
              <span
                className={`text-[10px] font-black px-2 py-0.5 rounded-md border flex items-center gap-1 shrink-0 ${tierInfo.borderClass}`}
                title={`Tier: ${tierInfo.name}`}
              >
                <span>{tierInfo.badge || tierInfo.name}</span>
                {tierInfo.price ? (
                  <span className="opacity-80 font-mono text-[9px]">₹{tierInfo.price}</span>
                ) : null}
                {tierInfo.hasPhotoFrame ? (
                  <span className="text-[8px] bg-rose-200/90 text-rose-900 px-1 py-0.2 rounded font-black tracking-tight">
                    FRAME INCLUDED
                  </span>
                ) : null}
              </span>

              {/* VIP Badge */}
              {sub.isVip && (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-black px-1.5 py-0.2 rounded-md bg-amber-100 text-amber-900 border border-amber-300 shrink-0">
                  <StarIcon className="w-2.5 h-2.5 shrink-0" />
                  <span>VIP</span>
                </span>
              )}

              {/* Payment Status Badge */}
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

              {/* Photo Status Badge */}
              {(!sub.couplePhoto || sub.couplePhoto.includes('sample_couple')) && (
                <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded-full bg-rose-100 text-rose-800 border border-rose-300 flex items-center gap-0.5 shrink-0">
                  <span>Photo Pending</span>
                </span>
              )}

              {/* Print Status Badge */}
              {sub.frameExportStatus === 'EXPORTED' ? (
                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-0.5 shrink-0">
                  <CheckIcon className="w-2.5 h-2.5" />
                  <span>Printed</span>
                </span>
              ) : sub.frameExportStatus === 'MODIFIED' ? (
                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-amber-50 text-amber-700 border border-amber-200 flex items-center gap-0.5 shrink-0">
                  <span>Adjusted (Needs Print)</span>
                </span>
              ) : (
                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-600 border border-slate-200 shrink-0">
                  Unprinted
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 mt-0.5 text-slate-500 text-xs">
              <span>Batch #{sub.frameExportBatch || 1}</span>
              <span>•</span>
              <span>{sub.programName || defaultProgramId || 'Session'}</span>
              {sub.gate ? (
                <>
                  <span>•</span>
                  <span className="font-semibold text-slate-700">{sub.gate}</span>
                </>
              ) : null}
            </div>
          </div>
        </div>

        {/* Action buttons on Top Right */}
        <div className="flex items-center gap-1.5 shrink-0">
          {autoSaveState === 'saving' ? (
            <span className="text-[9px] font-bold text-amber-600 flex items-center gap-1 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
              <div className="w-2 h-2 border border-amber-600 border-t-transparent rounded-full animate-spin" />
              <span>Saving...</span>
            </span>
          ) : autoSaveState === 'saved' ? (
            <span className="text-[9px] font-bold text-emerald-700 flex items-center gap-0.5 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
              <CheckIcon className="w-2.5 h-2.5" />
              <span>Saved</span>
            </span>
          ) : null}

          {/* Quick Rotate Button */}
          <button
            type="button"
            onClick={() => onRotatePhoto(sub.inquiryId, 90)}
            className="px-2 py-1 bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer active:scale-95 shadow-2xs"
            title="Rotate photo 90° clockwise (Only photo rotates, frame stays fixed)"
          >
            <span className="text-sm font-black">↻</span>
            <span>Rotate{sub.photoRotate ? ` ${sub.photoRotate}°` : ''}</span>
          </button>

          {/* Save Button */}
          <button
            type="button"
            onClick={() => onSaveSingleAlignment(localSub)}
            disabled={isSaving}
            className={`px-2 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 border cursor-pointer ${
              isSaved
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
            }`}
            title="Instant Save Zoom, Position & Rotation"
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

          {/* Single High-Res PNG Download Button */}
          <button
            type="button"
            onClick={() => onDownloadSingleFrame(localSub)}
            disabled={isDownloadingPng}
            className="px-2 py-1 bg-amber-50 hover:bg-amber-100 disabled:opacity-60 text-amber-800 border border-amber-200 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
            title="Download single high-res framed PNG"
          >
            {isDownloadingPng ? (
              <>
                <div className="w-3 h-3 border-2 border-amber-600 border-t-transparent rounded-full animate-spin" />
                <span className="text-[10px] font-bold">Exporting...</span>
              </>
            ) : (
              <>
                <DownloadIcon className="w-3 h-3" />
                <span className="hidden sm:inline">PNG</span>
              </>
            )}
          </button>

          {/* Mobile Toggle Alignment Button */}
          <button
            type="button"
            onClick={() => onToggleAlign(sub.inquiryId)}
            className={`px-2 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer flex items-center gap-1 sm:hidden ${
              isAlignOpen
                ? 'bg-amber-600 text-white border-amber-700'
                : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'
            }`}
            title="Toggle Alignment Sliders"
          >
            {isAlignOpen ? (
              <span>Hide</span>
            ) : (
              <span className="inline-flex items-center gap-1">
                <span>Align</span>
                <SettingsIcon className="w-3 h-3" />
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Middle: Canvas + Alignment Controls */}
      <div className="flex flex-col sm:flex-row items-start gap-3 w-full">
        <LivePreviewCanvas sub={localSub} frameImg={globalFrameImg} />
        <FrameAlignmentSliders sub={localSub} onUpdateCoord={handleLocalCoordChange} isAlignOpen={isAlignOpen} />
      </div>
    </div>
  );
});

FrameCard.displayName = 'FrameCard';

