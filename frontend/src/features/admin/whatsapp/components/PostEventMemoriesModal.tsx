import React from 'react';
import { CameraIcon, XIcon, RefreshCwIcon, CheckIcon, ClockIcon } from '../../../../components/Icons';
import { PostEventStatusResult } from '../types';

interface PostEventMemoriesModalProps {
  isOpen: boolean;
  onClose: () => void;
  loadingPostEventStatus: boolean;
  postEventStatus: PostEventStatusResult | null;
  postEventGalleryUrl: string;
  onGalleryUrlChange: (url: string) => void;
  sendingPostEvent: boolean;
  onSendPostEvent: () => void;
}

export const PostEventMemoriesModal: React.FC<PostEventMemoriesModalProps> = ({
  isOpen,
  onClose,
  loadingPostEventStatus,
  postEventStatus,
  postEventGalleryUrl,
  onGalleryUrlChange,
  sendingPostEvent,
  onSendPostEvent
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 max-w-lg w-full shadow-2xl space-y-4 max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-xs sm:text-sm font-black text-slate-900 flex items-center gap-2">
              <CameraIcon className="w-4 h-4 text-rose-600" />
              <span>Post-Event Communication (Memories &amp; Feedback)</span>
            </h3>
            <p className="text-[11px] text-slate-500 font-medium">
              Single combined WhatsApp with Photo Gallery URL button and Feedback Form URL button.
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

        {loadingPostEventStatus ? (
          <div className="py-8 text-center text-slate-500 text-xs flex items-center justify-center gap-2">
            <RefreshCwIcon className="w-4 h-4 animate-spin text-rose-600" />
            <span>Checking midnight schedule &amp; attendee counts...</span>
          </div>
        ) : (
          <div className="space-y-3 text-xs">
            {/* Status Alert */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="font-bold text-slate-700">Lifecycle Status:</span>
              {postEventStatus?.lifecycleStatus === 'READY_TO_SEND' ? (
                <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-lg text-xs font-extrabold flex items-center gap-1.5">
                  <CheckIcon className="w-3.5 h-3.5 text-emerald-600" />
                  READY TO SEND (Past Midnight)
                </span>
              ) : postEventStatus?.lifecycleStatus === 'SENT' ? (
                <span className="px-2.5 py-1 bg-sky-100 text-sky-800 border border-sky-300 rounded-lg text-xs font-extrabold flex items-center gap-1.5">
                  <CheckIcon className="w-3.5 h-3.5 text-sky-600" />
                  SENT ({postEventStatus.alreadySentCount} queued)
                </span>
              ) : (
                <span className="px-2.5 py-1 bg-amber-100 text-amber-900 border border-amber-300 rounded-lg text-xs font-extrabold flex items-center gap-1.5">
                  <ClockIcon className="w-3.5 h-3.5 text-amber-700" />
                  NOT READY (Auto-queues 10:00 AM IST next day)
                </span>
              )}
            </div>

            {/* Attendee Metrics */}
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                <span className="text-[10px] text-slate-500 font-bold block uppercase">Present Gate</span>
                <span className="text-base font-black text-slate-900">{postEventStatus?.presentCount ?? 0}</span>
              </div>
              <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl">
                <span className="text-[10px] text-emerald-700 font-bold block uppercase">Eligible WhatsApp</span>
                <span className="text-base font-black text-emerald-700">{postEventStatus?.eligibleWhatsappCount ?? 0}</span>
              </div>
              <div className="p-2.5 bg-sky-50 border border-sky-200 rounded-xl">
                <span className="text-[10px] text-sky-700 font-bold block uppercase">Already Queued</span>
                <span className="text-base font-black text-sky-700">{postEventStatus?.alreadySentCount ?? 0}</span>
              </div>
            </div>

            {/* Gallery URL Input */}
            <div>
              <label className="font-extrabold text-slate-700 block mb-1">Official Event Gallery URL:</label>
              <input
                type="text"
                value={postEventGalleryUrl}
                onChange={(e) => onGalleryUrlChange(e.target.value)}
                placeholder="https://www.ekdujekeliye.in/gallery"
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-900 focus:outline-none focus:border-rose-500"
              />
              <span className="text-[10px] text-slate-500 block mt-1">
                Button 1 opens this URL. Button 2 opens the personalized attendee feedback form.
              </span>
            </div>

            {/* Message Template Preview */}
            <div className="p-3 bg-amber-50/60 border border-amber-200 rounded-xl space-y-1.5">
              <span className="text-[10px] font-extrabold text-amber-900 uppercase tracking-wider block">
                Message Preview (edkl_post_event_memories_feedback_v1)
              </span>
              <p className="text-[11px] text-slate-700 italic leading-relaxed">
                &ldquo;નમસ્તે [Jaynesh &amp; Pooja], {postEventStatus?.eventName || 'Seminar'} કાર્યક્રમમાં જોડાવા બદલ આપનો દિલથી આભાર. આશા છે કે આ સંગમ આપના દાંપત્યજીવન માટે યાદગાર બન્યો હશે...&rdquo;
              </p>
              <div className="flex gap-2 pt-1">
                <span className="flex-1 text-center py-1 bg-white border border-slate-300 rounded text-[10px] font-bold text-sky-700">
                  [View Event Photos]
                </span>
                <span className="flex-1 text-center py-1 bg-white border border-slate-300 rounded text-[10px] font-bold text-sky-700">
                  [Give Feedback]
                </span>
              </div>
            </div>
          </div>
        )}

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
            disabled={sendingPostEvent || (postEventStatus?.eligibleWhatsappCount ?? 0) === 0}
            onClick={onSendPostEvent}
            className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-xs transition-all disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
          >
            <CameraIcon className="w-3.5 h-3.5" />
            <span>
              {sendingPostEvent
                ? 'Queueing...'
                : `Send to ${postEventStatus?.eligibleWhatsappCount ?? 0} Attended`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
