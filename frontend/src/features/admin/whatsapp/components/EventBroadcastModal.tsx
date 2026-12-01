import React from 'react';
import { MessageCircleIcon, XIcon } from '../../../../components/Icons';
import { LuxurySelect } from '../../../../components/LuxurySelect';
import { BroadcastAudience, BroadcastPreviewResult } from '../types';

interface EventBroadcastModalProps {
  isOpen: boolean;
  onClose: () => void;
  broadcastAudience: BroadcastAudience;
  onAudienceChange: (audience: BroadcastAudience) => void;
  broadcastPreview: BroadcastPreviewResult | null;
  previewingBroadcast: boolean;
  broadcastTemplateKey: string;
  onTemplateKeyChange: (key: string) => void;
  broadcastCustomMsg: string;
  onCustomMsgChange: (msg: string) => void;
  sendingBroadcast: boolean;
  onSendBroadcast: () => void;
}

export const EventBroadcastModal: React.FC<EventBroadcastModalProps> = ({
  isOpen,
  onClose,
  broadcastAudience,
  onAudienceChange,
  broadcastPreview,
  previewingBroadcast,
  broadcastTemplateKey,
  onTemplateKeyChange,
  broadcastCustomMsg,
  onCustomMsgChange,
  sendingBroadcast,
  onSendBroadcast
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 max-w-lg w-full shadow-2xl space-y-4 max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-xs sm:text-sm font-black text-slate-900 flex items-center gap-2">
            <MessageCircleIcon className="w-4 h-4 text-rose-600" />
            <span>Launch Event Broadcast</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="font-extrabold text-slate-700 block mb-1">Target Audience:</label>
            <LuxurySelect
              value={broadcastAudience}
              onChange={(val) => onAudienceChange(val as BroadcastAudience)}
              options={[
                { value: 'ALL_CONFIRMED', label: 'All Confirmed Attendees', badge: 'PAID / ACTIVE PASS' },
                { value: 'PAYMENT_PENDING', label: 'Payment Pending Couples Only', badge: 'PENDING' },
                { value: 'ATTENDED', label: 'Verified Attended Attendees', badge: 'PRESENT AT GATE' }
              ]}
              placeholder="Choose audience..."
              variant="card"
              size="md"
            />
          </div>

          {/* Preview Box */}
          <div className="bg-slate-50 border border-slate-200 p-3 rounded-2xl space-y-1">
            <span className="text-[10px] font-extrabold uppercase text-slate-400 block">
              Audience Verification Preview:
            </span>
            {previewingBroadcast ? (
              <span className="text-slate-500 font-medium">Calculating recipients...</span>
            ) : (
              <div className="grid grid-cols-3 gap-2 text-center pt-1">
                <div>
                  <span className="text-[9px] text-slate-400 block">Total Pool</span>
                  <strong className="text-slate-800 text-sm">{broadcastPreview?.totalRegistrations ?? 0}</strong>
                </div>
                <div>
                  <span className="text-[9px] text-rose-700 block">Opted Out</span>
                  <strong className="text-rose-800 text-sm">{broadcastPreview?.optedOutCount ?? 0}</strong>
                </div>
                <div>
                  <span className="text-[9px] text-emerald-700 block">Final Recipients</span>
                  <strong className="text-emerald-800 text-sm">{broadcastPreview?.finalRecipientCount ?? 0}</strong>
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="font-extrabold text-slate-700 block mb-1">Select Meta Template:</label>
            <LuxurySelect
              value={broadcastTemplateKey}
              onChange={(val) => onTemplateKeyChange(val)}
              options={[
                {
                  value: 'edkl_event_update_v1',
                  label: 'edkl_event_update_v1',
                  badge: 'EVENT UPDATE',
                  sublabel: 'Event Update Notification'
                },
                {
                  value: 'edkl_event_pass_reminder_24h_v1',
                  label: 'edkl_event_pass_reminder_24h_v1',
                  badge: 'REMINDER',
                  sublabel: '24h Digital Pass Reminder'
                },
                {
                  value: 'edkl_polite_payment_pending_v1',
                  label: 'edkl_polite_payment_pending_v1',
                  badge: 'PAYMENT',
                  sublabel: 'Polite Payment Pending Reminder (GU + EN)'
                }
              ]}
              placeholder="Choose template..."
              variant="card"
              size="md"
            />
          </div>

          <div>
            <label className="font-extrabold text-slate-700 block mb-1">Custom Message / Detail (Optional):</label>
            <textarea
              rows={3}
              value={broadcastCustomMsg}
              onChange={(e) => onCustomMsgChange(e.target.value)}
              placeholder="e.g. Please arrive 15 minutes before seminar time at Gate 2."
              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-medium resize-none"
            />
          </div>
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
            disabled={sendingBroadcast || !broadcastPreview?.finalRecipientCount}
            onClick={onSendBroadcast}
            className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer"
          >
            {sendingBroadcast ? 'Queueing Messages...' : `Confirm & Queue (${broadcastPreview?.finalRecipientCount || 0})`}
          </button>
        </div>
      </div>
    </div>
  );
};
