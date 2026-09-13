import React from 'react';
import { PersonTimelineResponse } from '../types';
import { XIcon, RefreshCwIcon, AlertTriangleIcon } from '../../../../components/Icons';
import { WhatsAppStatusBadge } from './WhatsAppStatusBadge';

interface PersonTimelineModalProps {
  selectedInquiryId: string | null;
  timelineData: PersonTimelineResponse | null;
  loadingTimeline: boolean;
  resendingKey: string | null;
  resendStatus: string | null;
  onClose: () => void;
  onResend: (inquiryId: string, templateKey: string) => void;
}

export const PersonTimelineModal: React.FC<PersonTimelineModalProps> = ({
  selectedInquiryId,
  timelineData,
  loadingTimeline,
  resendingKey,
  resendStatus,
  onClose,
  onResend
}) => {
  if (!selectedInquiryId) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex justify-end">
      <div className="bg-white w-full max-w-lg h-full shadow-2xl p-4 sm:p-6 overflow-y-auto space-y-5 flex flex-col justify-between">
        <div className="space-y-4">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900">
                {timelineData?.customerName || selectedInquiryId}
              </h3>
              <div className="flex items-center gap-2 text-xs text-slate-500 font-mono mt-0.5">
                <span className="font-bold text-rose-700">{timelineData?.inquiryId}</span> &bull;{' '}
                <span>{timelineData?.phoneNumberMasked}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold flex items-center justify-center transition-colors cursor-pointer"
            >
              <XIcon className="w-4 h-4" />
            </button>
          </div>

          {/* Summary Stats Badges */}
          {timelineData?.totals && (
            <div className="grid grid-cols-4 gap-2 bg-slate-50 p-3 rounded-2xl border border-slate-200 text-center">
              <div>
                <span className="text-[9px] font-extrabold uppercase text-slate-400 block">Attempted</span>
                <span className="text-sm font-black text-slate-900">{timelineData.totals.attempted}</span>
              </div>
              <div>
                <span className="text-[9px] font-extrabold uppercase text-teal-700 block">Delivered</span>
                <span className="text-sm font-black text-teal-800">{timelineData.totals.delivered}</span>
              </div>
              <div>
                <span className="text-[9px] font-extrabold uppercase text-emerald-700 block">Read</span>
                <span className="text-sm font-black text-emerald-800">{timelineData.totals.read}</span>
              </div>
              <div>
                <span className="text-[9px] font-extrabold uppercase text-rose-700 block">Failed</span>
                <span className="text-sm font-black text-rose-800">{timelineData.totals.failed}</span>
              </div>
            </div>
          )}

          {/* Resend Status Banner */}
          {resendStatus && (
            <div className="p-3 bg-blue-50 border border-blue-200 text-blue-800 rounded-xl text-xs font-bold">
              {resendStatus}
            </div>
          )}

          {/* Timeline Flow */}
          <div className="space-y-2.5">
            <span className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider block">
              Communication Lifecycle Feed
            </span>
            {loadingTimeline ? (
              <div className="py-8 text-center text-slate-400 text-xs">
                <RefreshCwIcon className="w-5 h-5 mx-auto animate-spin mb-2 text-rose-600" />
                Loading timeline...
              </div>
            ) : (
              timelineData?.timeline?.map((item, idx) => (
                <div key={idx} className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-slate-900 capitalize">
                      {item.messageType.replace(/_/g, ' ')}
                    </span>
                    <WhatsAppStatusBadge status={item.status} />
                  </div>

                  <div className="text-[11px] text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-100 font-mono space-y-1">
                    <div>
                      <strong>Template:</strong> {item.templateName} &bull; <strong>Trigger:</strong> {item.trigger}
                    </div>
                    {item.status === 'FAILED' ? (
                      <div className="text-rose-700 bg-rose-50 p-2 rounded-lg border border-rose-200 space-y-0.5">
                        <div className="font-bold flex items-center gap-1.5">
                          <AlertTriangleIcon className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
                          <span>
                            {item.lastErrorMessage ||
                              (item.providerErrorCode === '131026'
                                ? 'Phone number not reachable on WhatsApp (not registered or offline)'
                                : 'Delivery Failed')}
                          </span>
                        </div>
                        {item.providerErrorCode && (
                          <div className="text-[10px] text-rose-600 font-mono">
                            Meta Error Code: {item.providerErrorCode}{' '}
                            {item.providerErrorMessage ? `(${item.providerErrorMessage})` : ''}
                          </div>
                        )}
                      </div>
                    ) : item.lastErrorMessage ? (
                      <div className="text-rose-600">
                        <strong>Error:</strong> {item.lastErrorMessage}
                      </div>
                    ) : null}
                    {item.providerMessageId && (
                      <div className="text-slate-400 truncate">
                        <strong>wamid:</strong> {item.providerMessageId}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-1 text-[10px] text-slate-400 font-mono">
                    <span>{item.sentAt ? new Date(item.sentAt).toLocaleString('en-IN') : 'Not sent yet'}</span>
                    {item.status === 'FAILED' && (
                      <button
                        type="button"
                        onClick={() =>
                          timelineData?.inquiryId &&
                          onResend(timelineData.inquiryId, item.templateName || item.messageType)
                        }
                        disabled={resendingKey === (item.templateName || item.messageType)}
                        className="px-2.5 py-1 bg-rose-600 text-white rounded-lg font-bold cursor-pointer hover:bg-rose-700 disabled:opacity-50"
                      >
                        {resendingKey === (item.templateName || item.messageType) ? 'Resending...' : 'Resend'}
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl cursor-pointer transition-all"
        >
          Close Drawer
        </button>
      </div>
    </div>
  );
};
