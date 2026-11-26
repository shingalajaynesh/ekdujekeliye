import React from 'react';
import { FrameExportLogEntry } from '../../../../../services/admin/registrationsApi';
import { ClockIcon, RefreshCwIcon, XIcon, CheckCircleIcon, AlertCircleIcon } from '../../../../../components/Icons';

interface FrameExportLogDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  logs: FrameExportLogEntry[];
  loading: boolean;
  onRefresh: () => void;
  onLoadBatchSelection: (inquiryIds: string[], tokenFilter?: boolean) => void;
  onResetBatchToUnprinted: (inquiryIds: string[], batchNumber?: number | null) => void;
}

const formatIST = (iso?: string) => {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return iso;
  }
};

export const FrameExportLogDrawer: React.FC<FrameExportLogDrawerProps> = ({
  isOpen,
  onClose,
  logs,
  loading,
  onRefresh,
  onLoadBatchSelection,
  onResetBatchToUnprinted
}) => {
  if (!isOpen) return null;

  return (
    <div className="absolute inset-0 z-30 bg-slate-950/45 backdrop-blur-[2px] flex justify-end animate-in fade-in duration-150">
      <div className="w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col">
        {/* Drawer Header */}
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50 shrink-0">
          <div className="flex items-center gap-2">
            <ClockIcon className="w-4 h-4 text-rose-700" />
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">Export &amp; Print Batch Log</h3>
              <p className="text-[11px] text-slate-500">
                Restore selection or reset printed status from past exports
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onRefresh}
              className="p-1.5 rounded-lg hover:bg-slate-200/70 text-slate-600 cursor-pointer"
              title="Refresh Log"
            >
              <RefreshCwIcon className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-200/70 text-slate-500 cursor-pointer"
              aria-label="Close Export Log"
            >
              <XIcon className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2.5 bg-slate-100/60">
          {loading && logs.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <div className="w-6 h-6 border-2 border-rose-600 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs font-bold text-slate-500">Loading export batches...</p>
            </div>
          ) : logs.length === 0 ? (
            <div className="py-12 px-4 text-center bg-white rounded-2xl border border-slate-200 space-y-1.5">
              <ClockIcon className="w-7 h-7 text-slate-300 mx-auto" />
              <p className="text-xs font-extrabold text-slate-800">No Export Batches Recorded Yet</p>
              <p className="text-[11px] text-slate-500">
                Each ZIP download or Print Reset action will appear here for safe recovery.
              </p>
            </div>
          ) : (
            logs.map((log) => {
              const isReset = log.action === 'FRAME_BATCH_RESET' || log.status === 'NOT_EXPORTED';
              return (
                <div
                  key={log.id}
                  className="bg-white rounded-2xl border border-slate-200 p-3 shadow-2xs space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full border ${
                            isReset
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          }`}
                        >
                          {isReset ? (
                            <AlertCircleIcon className="w-2.5 h-2.5" />
                          ) : (
                            <CheckCircleIcon className="w-2.5 h-2.5" />
                          )}
                          <span>{isReset ? 'Reset to Unprinted' : 'Marked Printed'}</span>
                        </span>
                        {log.batchNumber ? (
                          <span className="text-[10px] font-mono font-bold text-slate-500">
                            #{log.batchNumber}
                          </span>
                        ) : null}
                        {log.format ? (
                          <span className="text-[9px] font-black uppercase px-1.5 py-0.2 bg-slate-100 text-slate-700 rounded border border-slate-200">
                            {log.format}
                          </span>
                        ) : null}
                      </div>
                      {log.filename && (
                        <p className="text-xs font-bold text-slate-800 truncate mt-1" title={log.filename}>
                          {log.filename}
                        </p>
                      )}
                      {log.note && !log.filename && (
                        <p className="text-xs font-semibold text-slate-600 mt-1">{log.note}</p>
                      )}
                    </div>
                    <span className="text-[10px] font-semibold text-slate-400 shrink-0">
                      {formatIST(log.createdAt)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 font-semibold">
                    <span>
                      Couples: <strong className="text-slate-900">{log.inquiryIds.length || log.exportedCount}</strong>
                    </span>
                    {log.failedIds.length > 0 && (
                      <span className="text-rose-700 bg-rose-50 px-1.5 py-0.2 rounded border border-rose-200">
                        Skipped/Failed: {log.failedIds.length}
                      </span>
                    )}
                  </div>

                  {log.inquiryIds.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => onLoadBatchSelection(log.inquiryIds, false)}
                        className="px-2.5 py-1 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                      >
                        Select Batch ({log.inquiryIds.length})
                      </button>

                      {!isReset && (
                        <button
                          type="button"
                          onClick={() => onResetBatchToUnprinted(log.inquiryIds, log.batchNumber)}
                          className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-lg text-[11px] font-bold cursor-pointer"
                        >
                          Reset to Unprinted
                        </button>
                      )}

                      {log.failedIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => onLoadBatchSelection(log.failedIds, true)}
                          className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-lg text-[11px] font-bold cursor-pointer"
                        >
                          Inspect Failed ({log.failedIds.length})
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
