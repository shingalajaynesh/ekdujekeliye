import React from 'react';
import { UsersIcon, XIcon, AlertTriangleIcon, EyeIcon } from '../../../../components/Icons';
import { LuxurySelect } from '../../../../components/LuxurySelect';
import { MetaTemplate, SpecificBroadcastMode, SpecificBroadcastPreviewResult } from '../types';

interface SpecificNumbersModalProps {
  isOpen: boolean;
  onClose: () => void;
  rawSpecificNumbers: string;
  onRawNumbersChange: (val: string) => void;
  specificBroadcastMode: SpecificBroadcastMode;
  onModeChange: (mode: SpecificBroadcastMode) => void;
  specificBroadcastTemplate: string;
  onTemplateChange: (template: string) => void;
  specificBroadcastMessage: string;
  onMessageChange: (msg: string) => void;
  metaTemplates: MetaTemplate[];
  loadingSpecificPreview: boolean;
  onPreviewSpecific: () => void;
  specificPreviewData: SpecificBroadcastPreviewResult | null;
  sendingSpecificBroadcast: boolean;
  onSendSpecific: () => void;
}

export const SpecificNumbersModal: React.FC<SpecificNumbersModalProps> = ({
  isOpen,
  onClose,
  rawSpecificNumbers,
  onRawNumbersChange,
  specificBroadcastMode,
  onModeChange,
  specificBroadcastTemplate,
  onTemplateChange,
  specificBroadcastMessage,
  onMessageChange,
  metaTemplates,
  loadingSpecificPreview,
  onPreviewSpecific,
  specificPreviewData,
  sendingSpecificBroadcast,
  onSendSpecific
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 max-w-lg w-full shadow-2xl space-y-4 max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-xs sm:text-sm font-black text-slate-900 flex items-center gap-2">
              <UsersIcon className="w-4 h-4 text-indigo-600" />
              <span>Send Specific Numbers Broadcast</span>
            </h3>
            <p className="text-[11px] text-slate-500 font-medium">
              Safely targets specific attendee phone numbers with 24-hour Meta service window protection.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          {/* Phone Numbers Input */}
          <div>
            <label className="font-extrabold text-slate-700 block mb-1">
              Recipient Phone Numbers (one per line or comma-separated):
            </label>
            <textarea
              rows={3}
              value={rawSpecificNumbers}
              onChange={(e) => onRawNumbersChange(e.target.value)}
              placeholder={'918320594829\n9876543210\n+91 99887 76655'}
              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-900 focus:outline-none focus:border-indigo-500 resize-none"
            />
          </div>

          {/* Message Mode Toggle */}
          <div className="space-y-1">
            <label className="font-extrabold text-slate-700 block">Message Mode:</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onModeChange('TEMPLATE')}
                className={`p-2.5 rounded-xl border text-left font-bold transition-all cursor-pointer ${
                  specificBroadcastMode === 'TEMPLATE'
                    ? 'bg-indigo-50 border-indigo-500 text-indigo-900 ring-1 ring-indigo-500/30'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span className="block text-xs">Approved Template</span>
                <span className="text-[10px] font-normal text-slate-500">Allowed outside 24h window</span>
              </button>

              <button
                type="button"
                onClick={() => onModeChange('FREE_TEXT')}
                className={`p-2.5 rounded-xl border text-left font-bold transition-all cursor-pointer ${
                  specificBroadcastMode === 'FREE_TEXT'
                    ? 'bg-indigo-50 border-indigo-500 text-indigo-900 ring-1 ring-indigo-500/30'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span className="block text-xs">Free Text Message</span>
                <span className="text-[10px] font-normal text-slate-500">Only 24h window-open</span>
              </button>
            </div>
          </div>

          {/* Template Select or Free Text Input */}
          {specificBroadcastMode === 'TEMPLATE' ? (
            <div>
              <label className="font-extrabold text-slate-700 block mb-1">Select Meta Template:</label>
              <LuxurySelect
                value={specificBroadcastTemplate}
                onChange={(val) => onTemplateChange(val)}
                options={metaTemplates.map((t) => ({
                  value: t.key,
                  label: t.metaName,
                  badge: t.category,
                  sublabel: t.purpose || t.trigger
                }))}
                placeholder="Select approved template..."
                searchable
                variant="card"
                size="sm"
              />
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 p-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900 font-medium">
                <AlertTriangleIcon className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                <span>
                  Free-text messages are strictly delivered to recipients whose 24-hour customer service window is open. Closed-window numbers will be skipped.
                </span>
              </div>
              <textarea
                rows={2}
                value={specificBroadcastMessage}
                onChange={(e) => onMessageChange(e.target.value)}
                placeholder="Type custom text message to send..."
                className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-indigo-500 resize-none"
              />
            </div>
          )}

          {/* Preview Audience Button & Stats */}
          <div className="pt-1">
            <button
              type="button"
              onClick={onPreviewSpecific}
              disabled={loadingSpecificPreview || !rawSpecificNumbers.trim()}
              className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold border border-slate-200 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <EyeIcon className={`w-3.5 h-3.5 ${loadingSpecificPreview ? 'animate-spin text-indigo-600' : ''}`} />
              <span>
                {loadingSpecificPreview ? 'Checking 24h Window Status...' : 'Preview Audience & 24h Window Status'}
              </span>
            </button>
          </div>

          {specificPreviewData && (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
              <span className="text-[10px] font-extrabold text-slate-700 uppercase tracking-wider block">
                Audience Breakdown
              </span>
              <div className="grid grid-cols-4 gap-1.5 text-center text-[10px]">
                <div className="p-1.5 bg-white border border-slate-200 rounded-lg">
                  <span className="text-slate-400 block font-bold">Input</span>
                  <span className="text-xs font-black text-slate-900">{specificPreviewData.inputCount}</span>
                </div>
                <div className="p-1.5 bg-white border border-slate-200 rounded-lg">
                  <span className="text-slate-400 block font-bold">Matched</span>
                  <span className="text-xs font-black text-indigo-700">{specificPreviewData.matchedCount}</span>
                </div>
                <div className="p-1.5 bg-emerald-50 border border-emerald-200 rounded-lg">
                  <span className="text-emerald-700 block font-bold">Window Open</span>
                  <span className="text-xs font-black text-emerald-700">{specificPreviewData.windowOpenCount}</span>
                </div>
                <div className="p-1.5 bg-amber-50 border border-amber-200 rounded-lg">
                  <span className="text-amber-800 block font-bold">Closed</span>
                  <span className="text-xs font-black text-amber-800">{specificPreviewData.windowClosedCount}</span>
                </div>
              </div>
              <div className="text-center pt-1 border-t border-slate-200/60 font-bold text-xs">
                Final Eligible Recipients:{' '}
                <span className="text-indigo-700 font-extrabold">{specificPreviewData.eligibleCount}</span>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={sendingSpecificBroadcast || !specificPreviewData || specificPreviewData.eligibleCount === 0}
            onClick={onSendSpecific}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs transition-all disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
          >
            <UsersIcon className="w-3.5 h-3.5" />
            <span>
              {sendingSpecificBroadcast
                ? 'Dispatching...'
                : `Send to ${specificPreviewData?.eligibleCount ?? 0} Recipients`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
