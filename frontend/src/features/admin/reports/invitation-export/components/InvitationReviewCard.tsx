'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import {
  CameraIcon,
  CheckIcon,
  ClockIcon,
  DownloadIcon,
  ExternalLinkIcon,
  LinkIcon,
  MoveIcon,
  SettingsIcon,
  StarIcon,
  UploadIcon,
  WhatsappIcon
} from '../../../../../components/Icons';
import { Submission } from '../../../../../types';
import { Program } from '../../../../../types/event';
import { SubmissionData } from '../../../../invitation/types';
import { CoordPatch } from '../../frame-export/types';
import { FrameAlignmentSliders } from '../../frame-export/components/FrameAlignmentSliders';
import { InvitationReviewCanvas } from './InvitationReviewCanvas';
import {
  copyTextSafely,
  getCoupleContactInfo,
  getMissingPhotoWhatsAppUrl,
  getPhotoUploadPageUrl,
  isMissingCouplePhoto
} from '../../../registrations/types';
import { compressImage, isHeicFile } from '../../../../event-registration/utils/imageCompression';

interface InvitationReviewCardProps {
  sub: Submission;
  program: Program | null;
  isSelected: boolean;
  onToggleSelect: (id: string) => void;
  autoSaveState?: 'saving' | 'saved';
  isSaving: boolean;
  isUploadingPhoto: boolean;
  isDownloading: boolean;
  isSaved: boolean;
  isAlignOpen: boolean;
  onToggleAlign: (id: string) => void;
  onUpdateCoords: (id: string, patch: CoordPatch) => void;
  onRotatePhoto: (id: string, deltaDeg: number) => void;
  onSaveSingle: (sub: Submission) => void;
  onUploadPhoto: (id: string, file: File) => void;
  onDownloadSingle: (sub: Submission, canvasEl: HTMLCanvasElement | null) => void;
}

export const InvitationReviewCard: React.FC<InvitationReviewCardProps> = React.memo(({
  sub,
  program,
  isSelected,
  onToggleSelect,
  autoSaveState,
  isSaving,
  isUploadingPhoto,
  isDownloading,
  isSaved,
  isAlignOpen,
  onToggleAlign,
  onUpdateCoords,
  onRotatePhoto,
  onSaveSingle,
  onUploadPhoto,
  onDownloadSingle
}) => {
  const [localZoom, setLocalZoom] = useState(sub.photoZoom ?? 1.0);
  const [localOffsetX, setLocalOffsetX] = useState(sub.photoOffsetX ?? 0);
  const [localOffsetY, setLocalOffsetY] = useState(sub.photoOffsetY ?? 0);
  const [localRotate, setLocalRotate] = useState(sub.photoRotate ?? 0);
  const [touchDragOn, setTouchDragOn] = useState(true);

  const canvasNodeRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingPatchRef = useRef<CoordPatch>({});
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (pendingPatchRef.current.photoZoom === undefined) {
      setLocalZoom(sub.photoZoom ?? 1.0);
    }
  }, [sub.photoZoom]);

  useEffect(() => {
    if (pendingPatchRef.current.photoOffsetX === undefined) {
      setLocalOffsetX(sub.photoOffsetX ?? 0);
    }
  }, [sub.photoOffsetX]);

  useEffect(() => {
    if (pendingPatchRef.current.photoOffsetY === undefined) {
      setLocalOffsetY(sub.photoOffsetY ?? 0);
    }
  }, [sub.photoOffsetY]);

  useEffect(() => {
    if (pendingPatchRef.current.photoRotate === undefined) {
      setLocalRotate(sub.photoRotate ?? 0);
    }
  }, [sub.photoRotate]);

  useEffect(() => {
    return () => {
      if (flushTimerRef.current) clearTimeout(flushTimerRef.current);
    };
  }, []);

  const flushPendingPatch = useCallback(() => {
    if (flushTimerRef.current) {
      clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    const batch = pendingPatchRef.current;
    pendingPatchRef.current = {};
    if (Object.keys(batch).length > 0) {
      onUpdateCoords(sub.inquiryId, batch);
    }
  }, [onUpdateCoords, sub.inquiryId]);

  const handleLocalCoordsPatch = useCallback(
    (inquiryId: string, patch: CoordPatch) => {
      if (patch.photoZoom !== undefined) setLocalZoom(patch.photoZoom);
      if (patch.photoOffsetX !== undefined) setLocalOffsetX(patch.photoOffsetX);
      if (patch.photoOffsetY !== undefined) setLocalOffsetY(patch.photoOffsetY);
      if (patch.photoRotate !== undefined) setLocalRotate(patch.photoRotate);

      pendingPatchRef.current = { ...pendingPatchRef.current, ...patch };
      if (flushTimerRef.current) clearTimeout(flushTimerRef.current);

      flushTimerRef.current = setTimeout(() => {
        flushTimerRef.current = null;
        const batch = pendingPatchRef.current;
        pendingPatchRef.current = {};
        if (Object.keys(batch).length > 0) {
          onUpdateCoords(inquiryId, batch);
        }
      }, 60);
    },
    [onUpdateCoords]
  );

  const handleCanvasPan = useCallback(
    (nextX: number, nextY: number) => {
      handleLocalCoordsPatch(sub.inquiryId, { photoOffsetX: nextX, photoOffsetY: nextY });
    },
    [handleLocalCoordsPatch, sub.inquiryId]
  );

  const submissionData: SubmissionData = useMemo(
    () => ({
      _id: sub._id,
      inquiryId: sub.inquiryId,
      seatNumber: sub.seatNumber,
      husbandName: sub.husbandName,
      wifeName: sub.wifeName,
      surname: sub.surname,
      couplePhoto: sub.couplePhoto,
      photoThumbnailUrl: sub.photoThumbnailUrl,
      status: sub.status,
      programId: sub.programId,
      programName: program?.name || sub.programName,
      programDate: program?.date || sub.programDate,
      programTime: program?.time || sub.programTime,
      venue: program?.venue || '',
      cardTemplate: program?.cardTemplate || undefined,
      cardTemplateUrl: program?.cardTemplateUrl || program?.cardTemplate || undefined,
      invitationCardUrl: sub.invitationCardUrl || undefined,
      heartX: program?.heartX,
      heartY: program?.heartY,
      heartWidth: program?.heartWidth,
      heartHeight: program?.heartHeight,
      program: program
        ? {
            id: program.id,
            slug: program.slug,
            name: program.name,
            isMegaEvent: program.isMegaEvent,
            date: program.date,
            time: program.time,
            city: program.city,
            venue: program.venue,
            cardTemplate: program.cardTemplate || undefined,
            cardTemplateUrl: program.cardTemplateUrl || program.cardTemplate || undefined,
            photoShape: program.photoShape,
            heartX: program.heartX,
            heartY: program.heartY,
            heartWidth: program.heartWidth,
            heartHeight: program.heartHeight,
            idBoxX: program.idBoxX,
            idBoxY: program.idBoxY,
            idBoxWidth: program.idBoxWidth,
            idBoxHeight: program.idBoxHeight,
            idBoxColor: program.idBoxColor
          }
        : undefined
    }),
    [
      sub._id,
      sub.inquiryId,
      sub.husbandName,
      sub.wifeName,
      sub.surname,
      sub.couplePhoto,
      sub.photoThumbnailUrl,
      sub.status,
      sub.programId,
      sub.programName,
      sub.programDate,
      sub.programTime,
      sub.invitationCardUrl,
      program
    ]
  );

  const mergedSub = (): Submission => ({
    ...sub,
    photoZoom: localZoom,
    photoOffsetX: localOffsetX,
    photoOffsetY: localOffsetY,
    photoRotate: localRotate
  });

  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/') && !isHeicFile(file)) {
      toast.error('Please select a valid image file (JPG, PNG, WEBP, HEIC).');
      return;
    }

    try {
      const processed = await compressImage(file, 1200, 1200, 0.85);
      onUploadPhoto(sub.inquiryId, processed);
    } catch {
      onUploadPhoto(sub.inquiryId, file);
    }
  };

  const isPaid = sub.status === 'approved' || sub.payment?.status === 'captured';
  const missingPhoto = isMissingCouplePhoto(sub);
  const { hasTwoDistinctNumbers, husbandPhone, wifePhone } = getCoupleContactInfo(sub);
  const photoUploadLink = getPhotoUploadPageUrl(sub.inquiryId);

  return (
    <div
      className={`bg-white border rounded-2xl p-3 sm:p-4 transition-colors shadow-2xs flex flex-col gap-3 ${
        isSelected
          ? 'border-indigo-400 ring-2 ring-indigo-500/20 bg-gradient-to-r from-indigo-50/20 to-white'
          : 'border-slate-200/90'
      }`}
    >
      {/* Top Row: Selection + Names + Badges + Actions */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <input
            type="checkbox"
            checked={isSelected}
            onChange={() => onToggleSelect(sub.inquiryId)}
            disabled={missingPhoto}
            className="w-4 h-4 rounded text-indigo-600 accent-indigo-600 cursor-pointer mt-1 shrink-0 disabled:opacity-40"
            aria-label={`Select ${sub.inquiryId}`}
            title={missingPhoto ? 'Missing couple photo — upload or request photo first' : `Select ${sub.inquiryId}`}
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h4 className="font-extrabold text-slate-900 text-xs sm:text-sm leading-tight truncate max-w-[210px] sm:max-w-none">
                {sub.husbandName} &amp; {sub.wifeName} {sub.surname}
              </h4>
              <span className="text-[10px] font-extrabold font-mono px-1.5 py-0.5 bg-indigo-50 text-indigo-800 border border-indigo-200 rounded-md shrink-0">
                {sub.inquiryId}
              </span>
              {sub.isVip && (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-black px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300 shrink-0">
                  <StarIcon className="w-2.5 h-2.5 shrink-0" />
                  <span>VIP</span>
                </span>
              )}
              {isPaid ? (
                <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-300 inline-flex items-center gap-0.5 shrink-0">
                  <CheckIcon className="w-2.5 h-2.5" />
                  <span>PAID</span>
                </span>
              ) : (
                <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-300 inline-flex items-center gap-0.5 shrink-0">
                  <ClockIcon className="w-2.5 h-2.5" />
                  <span>{sub.status.toUpperCase()}</span>
                </span>
              )}
              {sub.zoneName && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 shrink-0">
                  {sub.zoneName}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-slate-500">
              <span>Zoom {localZoom.toFixed(2)}x</span>
              <span>•</span>
              <span className="font-mono">X:{localOffsetX} Y:{localOffsetY}</span>
              {localRotate ? (
                <>
                  <span>•</span>
                  <span className="font-mono text-purple-700 font-bold">{localRotate}°</span>
                </>
              ) : null}
              {autoSaveState === 'saving' && (
                <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                  Saving...
                </span>
              )}
              {autoSaveState === 'saved' && (
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded inline-flex items-center gap-0.5">
                  <CheckIcon className="w-2.5 h-2.5" />
                  <span>Saved</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Action Pills (Touch Friendly) */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0 justify-end">
          <button
            type="button"
            onClick={() => {
              flushPendingPatch();
              onRotatePhoto(sub.inquiryId, 90);
            }}
            className="px-2.5 py-1.5 min-h-[38px] sm:min-h-[34px] bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 rounded-xl text-[11px] font-bold flex items-center gap-1 cursor-pointer active:scale-95"
            title="Rotate photo 90° clockwise"
          >
            <span className="font-black">↻</span>
            <span>{localRotate ? `${localRotate}°` : 'Rotate'}</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploadingPhoto}
            className="px-2.5 py-1.5 min-h-[38px] sm:min-h-[34px] bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 border border-slate-300 rounded-xl text-[11px] font-bold flex items-center gap-1 cursor-pointer active:scale-95"
            title="Upload or replace couple photo"
          >
            <UploadIcon className="w-3.5 h-3.5" />
            <span>{isUploadingPhoto ? 'Uploading...' : missingPhoto ? 'Upload Photo' : 'Swap'}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.heic,.heif"
            className="hidden"
            onChange={handlePhotoFileChange}
          />

          <button
            type="button"
            onClick={() => {
              flushPendingPatch();
              onSaveSingle(mergedSub());
            }}
            disabled={isSaving}
            className={`px-2.5 py-1.5 min-h-[38px] sm:min-h-[34px] rounded-xl text-[11px] font-bold border flex items-center gap-1 cursor-pointer active:scale-95 ${
              isSaved
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-700'
            }`}
            title="Save zoom, crop, position & regenerate R2 card"
          >
            {isSaving ? (
              <div className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
            ) : isSaved ? (
              <>
                <CheckIcon className="w-3.5 h-3.5" />
                <span>Saved</span>
              </>
            ) : (
              <span>Save</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              flushPendingPatch();
              onDownloadSingle(mergedSub(), canvasNodeRef.current);
            }}
            disabled={isDownloading || missingPhoto}
            className="px-2.5 py-1.5 min-h-[38px] sm:min-h-[34px] bg-rose-50 hover:bg-rose-100 disabled:opacity-45 text-rose-800 border border-rose-200 rounded-xl text-[11px] font-bold flex items-center gap-1 cursor-pointer active:scale-95"
            title="Download single adjusted invitation card JPEG"
          >
            <DownloadIcon className="w-3.5 h-3.5" />
            <span>{isDownloading ? 'Saving...' : 'Card'}</span>
          </button>
        </div>
      </div>

      {/* Main Content: Live Invitation Canvas + Controls + Photo Link Bar */}
      <div className="flex flex-col sm:flex-row items-center sm:items-start gap-3.5 w-full">
        <div className="flex flex-col items-center gap-2 shrink-0">
          <InvitationReviewCanvas
            submissionData={submissionData}
            photoZoom={localZoom}
            photoOffsetX={localOffsetX}
            photoOffsetY={localOffsetY}
            photoRotate={localRotate}
            enableTouchPan={touchDragOn}
            onPanOffset={handleCanvasPan}
            onPanEnd={flushPendingPatch}
            onCanvasReady={(el) => {
              canvasNodeRef.current = el;
            }}
          />

          {/* Touch pan + mobile Adjust toggle pills */}
          <div className="flex items-center gap-1.5 lg:hidden w-full justify-center">
            <button
              type="button"
              onClick={() => setTouchDragOn((v) => !v)}
              className={`px-2.5 py-1.5 min-h-[38px] rounded-xl text-[11px] font-bold border flex items-center gap-1 cursor-pointer ${
                touchDragOn
                  ? 'bg-indigo-600 text-white border-indigo-700'
                  : 'bg-slate-50 text-slate-700 border-slate-300'
              }`}
            >
              <MoveIcon className="w-3.5 h-3.5" />
              <span>{touchDragOn ? 'Swipe Photo ON' : 'Scroll Mode'}</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleAlign(sub.inquiryId)}
              className={`sm:hidden px-2.5 py-1.5 min-h-[38px] rounded-xl text-[11px] font-bold border flex items-center gap-1 cursor-pointer ${
                isAlignOpen
                  ? 'bg-amber-600 text-white border-amber-700'
                  : 'bg-white text-slate-700 border-slate-300'
              }`}
            >
              <SettingsIcon className="w-3.5 h-3.5" />
              <span>{isAlignOpen ? 'Hide Sliders' : 'Sliders'}</span>
            </button>
          </div>
        </div>

        <div className="flex-1 w-full min-w-0 space-y-2.5">
          <FrameAlignmentSliders
            inquiryId={sub.inquiryId}
            photoZoom={localZoom}
            photoOffsetX={localOffsetX}
            photoOffsetY={localOffsetY}
            onUpdateCoords={handleLocalCoordsPatch}
            isAlignOpen={isAlignOpen}
          />

          {/* Photo Link & Direct Card Studio Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200/80 rounded-xl px-2.5 py-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <CameraIcon className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span className="text-[11px] font-mono text-slate-600 truncate max-w-[170px] sm:max-w-[240px]">
                /photo/{sub.inquiryId}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={async () => {
                  if (await copyTextSafely(photoUploadLink)) {
                    toast.success(`Copied photo upload link for ${sub.inquiryId}`);
                  }
                }}
                className="px-2 py-1 min-h-[32px] bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                title={`Copy ${photoUploadLink}`}
              >
                <LinkIcon className="w-3 h-3" />
                <span>Copy Photo Link</span>
              </button>

              <a
                href={`/photo/${encodeURIComponent(sub.inquiryId)}`}
                target="_blank"
                rel="noreferrer"
                className="px-2 py-1 min-h-[32px] bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg text-[11px] font-bold flex items-center gap-1"
                title="Open Couple Photo Upload Portal"
              >
                <ExternalLinkIcon className="w-3 h-3" />
                <span>Photo</span>
              </a>

              <a
                href={`/invitation/${encodeURIComponent(sub.inquiryId)}`}
                target="_blank"
                rel="noreferrer"
                className="px-2 py-1 min-h-[32px] bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-lg text-[11px] font-bold flex items-center gap-1"
                title="Open Invitation Card Studio Page"
              >
                <ExternalLinkIcon className="w-3 h-3" />
                <span>Studio</span>
              </a>

              <a
                href={getMissingPhotoWhatsAppUrl(sub, husbandPhone)}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2 py-1 min-h-[32px] bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold flex items-center gap-1"
                title="Send Photo Upload Link on WhatsApp"
              >
                <WhatsappIcon className="w-3 h-3" />
                <span>{hasTwoDistinctNumbers ? 'WA H' : 'WA Photo'}</span>
              </a>

              {hasTwoDistinctNumbers && wifePhone && (
                <a
                  href={getMissingPhotoWhatsAppUrl(sub, wifePhone)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2 py-1 min-h-[32px] bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-[11px] font-bold flex items-center gap-1"
                  title="Send Photo Upload Link to Wife on WhatsApp"
                >
                  <WhatsappIcon className="w-3 h-3" />
                  <span>WA W</span>
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

InvitationReviewCard.displayName = 'InvitationReviewCard';
