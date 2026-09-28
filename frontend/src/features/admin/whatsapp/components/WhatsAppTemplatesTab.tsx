import React from 'react';
import {
  ShieldCheckIcon,
  ExternalLinkIcon
} from '../../../../components/Icons';
import { LuxurySelect } from '../../../../components/LuxurySelect';
import { MetaTemplate, Submission } from '../types';

interface WhatsAppTemplatesTabProps {
  metaTemplates: MetaTemplate[];
  submissions: Submission[];
  selectedSubmissionId: string;
  onSelectSubmission: (id: string) => void;
  customPhone: string;
  onPhoneChange: (phone: string) => void;
  customName: string;
  onNameChange: (name: string) => void;
  selectedTemplateKey: string;
  onSelectTemplateKey: (key: string) => void;
  sendingTest: boolean;
  dispatchResult: { success?: boolean; message?: string } | null;
  onSendTestMessage: (e: React.FormEvent) => void;
  activeTemplateObj?: MetaTemplate;
}

export const WhatsAppTemplatesTab: React.FC<WhatsAppTemplatesTabProps> = ({
  metaTemplates,
  submissions,
  selectedSubmissionId,
  onSelectSubmission,
  customPhone,
  onPhoneChange,
  customName,
  onNameChange,
  selectedTemplateKey,
  onSelectTemplateKey,
  sendingTest,
  dispatchResult,
  onSendTestMessage,
  activeTemplateObj
}) => {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Test Sender Controls */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-xs space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-xs sm:text-sm font-black text-slate-900 flex items-center gap-2">
              <ShieldCheckIcon className="w-4 h-4 text-rose-600" />
              <span>Meta WhatsApp Sandbox &amp; Live Test Dispatcher</span>
            </h3>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              Send real-time test messages to any registered attendee or staff test phone.
            </p>
          </div>

          <form onSubmit={onSendTestMessage} className="space-y-4 text-xs">
            <div>
              <label className="font-extrabold text-slate-700 block mb-1.5">
                Select Registered Couple (Auto-fill):
              </label>
              <LuxurySelect
                value={selectedSubmissionId}
                onChange={(val) => onSelectSubmission(val)}
                options={submissions.map((s) => ({
                  value: s._id || s.inquiryId,
                  label: `${s.husbandName} & ${s.wifeName}`,
                  badge: s.inquiryId,
                  sublabel: `Phone: ${s.phoneNumber}`
                }))}
                placeholder="Choose registered couple..."
                searchable
                variant="card"
                size="md"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-extrabold text-slate-700 block mb-1.5">
                  Recipient Phone Number (with country code):
                </label>
                <input
                  type="text"
                  value={customPhone}
                  onChange={(e) => onPhoneChange(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-slate-900"
                />
              </div>
              <div>
                <label className="font-extrabold text-slate-700 block mb-1.5">Customer / Couple Name:</label>
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => onNameChange(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="font-extrabold text-slate-700 block mb-1.5">Meta Approved Template:</label>
              <LuxurySelect
                value={selectedTemplateKey}
                onChange={(val) => onSelectTemplateKey(val)}
                options={metaTemplates.map((t) => ({
                  value: t.key,
                  label: t.metaName,
                  badge: t.category,
                  sublabel: t.purpose || t.trigger
                }))}
                placeholder="Select Meta approved template..."
                searchable
                variant="card"
                size="md"
              />
            </div>

            <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
              {dispatchResult && (
                <span className={`text-xs font-bold ${dispatchResult.success ? 'text-emerald-700' : 'text-rose-700'}`}>
                  {dispatchResult.message}
                </span>
              )}
              <button
                type="submit"
                disabled={sendingTest}
                className="sm:ml-auto px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer disabled:opacity-50"
              >
                {sendingTest ? 'Dispatching via Meta API...' : 'Send Live Test Message'}
              </button>
            </div>
          </form>
        </div>

        {/* Right: Live WhatsApp Device Simulator */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-xs flex flex-col items-center justify-center">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block mb-3">
            Live WhatsApp Preview
          </span>

          {/* Phone Frame */}
          <div className="w-full max-w-[300px] bg-[#EFEAE2] border-8 border-slate-800 rounded-[36px] shadow-lg overflow-hidden flex flex-col h-[460px] relative">
            {/* Phone Top Notch */}
            <div className="bg-slate-800 h-5 w-full flex items-center justify-center">
              <div className="w-14 h-2 bg-slate-900 rounded-full" />
            </div>

            {/* WhatsApp Chat Header */}
            <div className="bg-[#075E54] text-white p-2.5 flex items-center gap-2 shadow-xs">
              <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center text-[10px] font-black">
                ED
              </div>
              <div className="min-w-0 flex-1">
                <span className="font-bold text-xs block truncate">Ek Duje Ke Liye</span>
                <span className="text-[9px] text-emerald-200 block">Official Business Account</span>
              </div>
            </div>

            {/* Chat Bubble Canvas */}
            <div className="flex-1 p-3 overflow-y-auto space-y-2">
              <div className="bg-white p-3 rounded-2xl rounded-tl-sm shadow-xs text-[11px] leading-relaxed text-slate-800 space-y-2 border border-slate-200">
                <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                  {activeTemplateObj?.bodyText?.replace(/\{\{1\}\}/g, customName) || 'Select a template...'}
                </p>
                <span className="text-[9px] text-slate-400 block text-right font-mono">
                  {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>

              {activeTemplateObj?.buttons?.map((b, idx) => (
                <div
                  key={idx}
                  className="bg-white/95 text-sky-700 font-bold text-[10px] p-2 rounded-xl text-center shadow-xs border border-slate-200 flex items-center justify-center gap-1"
                >
                  <ExternalLinkIcon className="w-3 h-3 text-sky-600" />
                  <span>{b.text}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Template Catalog Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {metaTemplates.map((t) => (
          <div
            key={t.key}
            className="bg-white border border-slate-200 rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-xs space-y-3"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="font-mono font-extrabold text-xs text-slate-900">{t.metaName}</span>
              <span className="px-2 py-0.5 bg-emerald-50 text-emerald-800 text-[9px] font-black rounded uppercase border border-emerald-200">
                APPROVED
              </span>
            </div>
            <div className="bg-[#EFEAE2]/60 p-3 rounded-2xl border border-[#DDD6C8] text-xs text-slate-800 shadow-inner">
              <p className="bg-white p-3 rounded-xl border border-slate-200 shadow-xs leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                {t.bodyText}
              </p>
            </div>
            {t.buttons && t.buttons.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {t.buttons.map((b, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-1 bg-slate-100 text-slate-700 border border-slate-200 rounded-lg text-[10px] font-bold flex items-center gap-1"
                  >
                    <ExternalLinkIcon className="w-2.5 h-2.5 text-slate-500" />
                    <span>{b.text}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
