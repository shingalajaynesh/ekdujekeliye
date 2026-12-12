'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  ClockIcon,
  DownloadIcon,
  ShieldCheckIcon,
  XIcon
} from '../../../../../components/Icons';
import { FrameDuplicateEntry } from '../../../../../services/admin/registrationsApi';

interface FrameDuplicateWarningModalProps {
  isOpen: boolean;
  actionLabel: string;
  duplicates: FrameDuplicateEntry[];
  freshIds: string[];
  onClose: () => void;
  onDeselectDuplicates?: (skippedDuplicateIds: string[]) => void;
  onProceed: (finalIdsToExport: string[], confirmedReprintIds: string[]) => void;
}

function formatIST(dateInput?: string | null): string {
  if (!dateInput) return 'Unknown date';
  try {
    return new Date(dateInput).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  } catch {
    return String(dateInput);
  }
}

export const FrameDuplicateWarningModal: React.FC<FrameDuplicateWarningModalProps> = ({
  isOpen,
  actionLabel,
  duplicates,
  freshIds,
  onClose,
  onDeselectDuplicates,
  onProceed
}) => {
  const [mounted, setMounted] = useState(false);
  const [keptDuplicateIds, setKeptDuplicateIds] = useState<string[]>([]);
  const [ackChecked, setAckChecked] = useState(false);
  const [confirmWord, setConfirmWord] = useState('');

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  useEffect(() => {
    if (isOpen) {
      // Pre-check duplicates cleanly so user sees exact current selection and can
      // deselect individual items or skip all duplicates in 1 click.
      setKeptDuplicateIds(duplicates.map((d) => d.inquiryId));
      setAckChecked(false);
      setConfirmWord('');
    }
  }, [isOpen, duplicates]);

  const keptSet = useMemo(() => new Set(keptDuplicateIds), [keptDuplicateIds]);
  const skippedDuplicateIds = useMemo(
    () => duplicates.map((d) => d.inquiryId).filter((id) => !keptSet.has(id)),
    [duplicates, keptSet]
  );

  const keptCount = keptDuplicateIds.length;
  const freshCount = freshIds.length;
  const totalProceedCount = freshCount + keptCount;
  const requiresTwoStepConfirm = keptCount > 0;
  const isTwoStepValid =
    !requiresTwoStepConfirm ||
    (ackChecked && confirmWord.trim().toUpperCase() === 'REPRINT');

  if (!isOpen || !mounted) return null;

  const toggleDuplicate = (id: string) => {
    setKeptDuplicateIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleDeselectAllDuplicates = () => {
    setKeptDuplicateIds([]);
  };

  const handleSelectAllDuplicates = () => {
    setKeptDuplicateIds(duplicates.map((d) => d.inquiryId));
  };

  const handleSkipAllDuplicatesAndDownload = () => {
    const allDupIds = duplicates.map((d) => d.inquiryId);
    onDeselectDuplicates?.(allDupIds);
    onProceed(freshIds, []);
  };

  const handleConfirmProceed = () => {
    if (totalProceedCount === 0) {
      onDeselectDuplicates?.(duplicates.map((d) => d.inquiryId));
      onClose();
      return;
    }
    if (!isTwoStepValid) return;
    if (skippedDuplicateIds.length > 0) {
      onDeselectDuplicates?.(skippedDuplicateIds);
    }
    onProceed([...freshIds, ...keptDuplicateIds], keptDuplicateIds);
  };

  const content = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Duplicate Frame Export Warning"
      className="fixed inset-0 z-[10020] flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-3xl border border-amber-300 shadow-2xl overflow-hidden flex flex-col max-h-[90dvh] text-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3.5 sm:px-6 sm:py-4 bg-gradient-to-r from-rose-50 via-amber-50 to-white border-b border-amber-200 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 border border-amber-300 text-amber-800 flex items-center justify-center shrink-0">
              <AlertTriangleIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
                Duplicate / Already Printed Photo Warning ({actionLabel})
              </h3>
              <p className="text-xs text-slate-600 font-medium mt-0.5">
                <strong className="text-rose-700">{duplicates.length}</strong> selected photo(s) were already exported/printed in previous batches
                {freshCount > 0 ? (
                  <>
                    {' '}• <strong className="text-emerald-700">{freshCount}</strong> fresh unprinted photo(s) ready
                  </>
                ) : (
                  ' • 0 fresh unprinted photos in this selection'
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close duplicate warning"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        {/* Checklist Controls Bar */}
        <div className="px-4 py-2.5 sm:px-6 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-slate-700">
            Uncheck any duplicates you want to skip ({keptCount}/{duplicates.length} kept for reprint):
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleDeselectAllDuplicates}
              className="px-2.5 py-1 rounded-lg bg-white hover:bg-rose-50 border border-rose-200 text-rose-800 font-extrabold cursor-pointer transition-colors"
            >
              Deselect All Duplicates
            </button>
            <button
              type="button"
              onClick={handleSelectAllDuplicates}
              className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold cursor-pointer transition-colors"
            >
              Keep All
            </button>
          </div>
        </div>

        {/* Duplicate Photos List */}
        <div className="flex-1 overflow-y-auto px-4 py-3 sm:px-6 space-y-2 bg-slate-100/60 min-h-[140px]">
          {duplicates.map((item) => {
            const isKept = keptSet.has(item.inquiryId);
            const fullName = [item.husbandName, item.wifeName ? `& ${item.wifeName}` : '', item.surname]
              .filter(Boolean)
              .join(' ')
              .trim();
            return (
              <label
                key={item.inquiryId}
                className={`flex items-start gap-3 p-3 rounded-2xl border cursor-pointer transition-all ${
                  isKept
                    ? 'bg-amber-50/70 border-amber-300 ring-1 ring-amber-400/30'
                    : 'bg-white border-slate-200 opacity-75 hover:opacity-100'
                }`}
              >
                <input
                  type="checkbox"
                  checked={isKept}
                  onChange={() => toggleDuplicate(item.inquiryId)}
                  className="mt-1 w-4 h-4 rounded accent-amber-600 cursor-pointer shrink-0"
                />

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-mono font-extrabold px-2 py-0.5 rounded-md bg-rose-50 text-rose-800 border border-rose-200">
                      {item.inquiryId}
                    </span>
                    <span className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                      {fullName || 'Couple Registration'}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <CheckCircleIcon className="w-2.5 h-2.5" />
                      <span>Already Printed ({item.exportCount}x)</span>
                    </span>
                    {!isKept && (
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                        Will Skip
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-600 font-medium">
                    <span className="inline-flex items-center gap-1">
                      <ClockIcon className="w-3 h-3 text-amber-700 shrink-0" />
                      <span>{formatIST(item.latestExportedAt || item.frameExportedAt)}</span>
                    </span>
                    {(item.latestBatchNumber || item.frameExportBatch) && (
                      <span className="font-mono text-slate-700 font-bold">
                        Batch #{item.latestBatchNumber || item.frameExportBatch}
                      </span>
                    )}
                    {item.latestActor && (
                      <span className="text-slate-500">by {item.latestActor}</span>
                    )}
                  </div>

                  {item.latestFilename && (
                    <p className="text-[10.5px] text-slate-500 font-mono truncate" title={item.latestFilename}>
                      File: {item.latestFilename}
                    </p>
                  )}
                </div>
              </label>
            );
          })}
        </div>

        {/* Two-Step Reprint Verification Block (No OTP needed — prevents accidental double click!) */}
        {requiresTwoStepConfirm && (
          <div className="px-4 py-3 sm:px-6 bg-amber-50/90 border-t border-amber-200 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-950">
              <ShieldCheckIcon className="w-4 h-4 text-rose-700 shrink-0" />
              <span>Two-Step Duplicate Protection (No OTP Required)</span>
            </div>

            <label className="flex items-start gap-2.5 text-xs font-bold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={ackChecked}
                onChange={(e) => setAckChecked(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded accent-rose-600 cursor-pointer shrink-0"
              />
              <span>
                Step 1: I checked the previous batch logs and confirm I want to re-download{' '}
                <strong className="text-rose-700">{keptCount}</strong> already-printed photo(s).
              </span>
            </label>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <label htmlFor="duplicate-reprint-word" className="text-xs font-bold text-slate-700 shrink-0">
                Step 2: Type <code className="px-1.5 py-0.5 rounded bg-white border border-amber-300 font-mono text-rose-700 font-extrabold">REPRINT</code> to confirm:
              </label>
              <input
                id="duplicate-reprint-word"
                type="text"
                value={confirmWord}
                onChange={(e) => setConfirmWord(e.target.value)}
                placeholder="Type REPRINT"
                autoComplete="off"
                className="sm:w-44 min-h-[38px] px-3 py-1.5 bg-white border border-amber-300 focus:border-rose-500 rounded-xl text-xs font-mono font-extrabold uppercase text-slate-900 outline-none"
              />
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="px-4 py-3 sm:px-6 bg-white border-t border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
          >
            Cancel
          </button>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            {freshCount > 0 && keptCount > 0 && (
              <button
                type="button"
                onClick={handleSkipAllDuplicatesAndDownload}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
              >
                <DownloadIcon className="w-3.5 h-3.5" />
                <span>Skip {duplicates.length} Duplicates &amp; Download {freshCount} Fresh</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleConfirmProceed}
              disabled={totalProceedCount > 0 && !isTwoStepValid}
              className={`min-h-[40px] px-4 py-2 rounded-xl text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-45 disabled:cursor-not-allowed ${
                totalProceedCount === 0
                  ? 'bg-slate-700 hover:bg-slate-800'
                  : keptCount === 0
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-gradient-to-r from-amber-600 to-rose-600 hover:from-amber-700 hover:to-rose-700'
              }`}
            >
              <DownloadIcon className="w-3.5 h-3.5" />
              {totalProceedCount === 0 ? (
                <span>Deselect Duplicates &amp; Close</span>
              ) : keptCount === 0 ? (
                <span>Download {freshCount} Fresh Only</span>
              ) : (
                <span>Confirm &amp; Download ({totalProceedCount} incl. {keptCount} Duplicate{keptCount > 1 ? 's' : ''})</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
};
