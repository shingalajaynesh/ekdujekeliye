import React, { useState, useRef, useEffect } from 'react';
import { SendIcon, LockIcon, FileTextIcon, MessageSquareIcon, ImageIcon, XIcon } from '@/components/Icons';
import { QuickRepliesBar } from './QuickRepliesBar';
import { Program } from '@/types/event';
import { WhatsappThreadMessage } from '@/services/admin/whatsappApi';
import toast from 'react-hot-toast';

interface ChatComposerProps {
  isWindowActive: boolean;
  onSendReply: (text: string, replyToMessageId?: string) => Promise<void>;
  onSendMedia?: (file: File, caption?: string, replyToMessageId?: string) => Promise<void>;
  onAddNote: (text: string) => Promise<void>;
  onOpenTemplateModal: () => void;
  sendingReply: boolean;
  sendingMedia?: boolean;
  addingNote: boolean;
  activeEvent?: Program | null;
  replyingTo?: WhatsappThreadMessage | null;
  onCancelReply?: () => void;
}

export const ChatComposer: React.FC<ChatComposerProps> = ({
  isWindowActive,
  onSendReply,
  onSendMedia,
  onAddNote,
  onOpenTemplateModal,
  sendingReply,
  sendingMedia = false,
  addingNote,
  activeEvent,
  replyingTo,
  onCancelReply
}) => {
  const [mode, setMode] = useState<'reply' | 'note'>('reply');
  const [text, setText] = useState('');
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  }, [text]);

  useEffect(() => {
    if (replyingTo && textareaRef.current) {
      setMode('reply');
      textareaRef.current.focus();
    }
  }, [replyingTo]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 16 * 1024 * 1024) {
      toast.error('File exceeds WhatsApp 16 MB attachment limit.');
      return;
    }
    setMode('reply');
    setPendingFile(file);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = text.trim();
    const replyTargetId = replyingTo?.providerMessageId || undefined;

    if (mode === 'reply' && pendingFile && onSendMedia) {
      await onSendMedia(pendingFile, trimmed, replyTargetId);
      setPendingFile(null);
      setText('');
      onCancelReply?.();
      return;
    }

    if (!trimmed) return;

    if (mode === 'reply') {
      await onSendReply(trimmed, replyTargetId);
      setText('');
      onCancelReply?.();
    } else {
      await onAddNote(trimmed);
      setText('');
    }
  };

  const handleSelectQuickReply = (qr: string) => {
    setText(qr);
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  // 1. If 24-Hour Session is Expired: Allow Notes OR Template Dispatch
  if (!isWindowActive) {
    return (
      <div className="p-3 sm:p-3.5 bg-amber-50/95 border-t border-amber-200 flex-shrink-0 pb-[max(env(safe-area-inset-bottom),0.75rem)] space-y-2">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5">
          <div className="text-center sm:text-left">
            <p className="text-xs font-black text-amber-950 flex items-center gap-1.5 justify-center sm:justify-start">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              24-Hour WhatsApp Session Expired
            </p>
            <p className="text-[11px] text-amber-800 mt-0.5 font-medium">
              Meta policy requires an approved template to message this contact.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenTemplateModal}
            className="w-full sm:w-auto px-4 py-2.5 bg-[#881337] hover:bg-[#70102d] text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap min-h-[42px]"
          >
            <FileTextIcon className="w-4 h-4 text-rose-200" />
            <span>Choose Approved Template</span>
          </button>
        </div>
      </div>
    );
  }

  // 2. Active Session: Live Chat Composer
  return (
    <div className="bg-[#F5F2EB] border-t border-stone-200 flex-shrink-0 pb-[max(env(safe-area-inset-bottom),0.5rem)]">
      {/* Quick Replies Bar */}
      {mode === 'reply' && <QuickRepliesBar onSelectReply={handleSelectQuickReply} activeEvent={activeEvent} />}

      {/* Quote-Reply Banner */}
      {replyingTo && mode === 'reply' && (
        <div className="mx-2.5 mt-2 px-3 py-1.5 bg-white border-l-4 border-[#881337] rounded-xl flex items-center justify-between gap-2 text-xs shadow-2xs">
          <div className="min-w-0">
            <span className="text-[10px] font-extrabold text-[#881337] block">
              Replying to {replyingTo.direction === 'INBOUND' ? 'Attendee' : (replyingTo.sentByAdminName || 'Staff')}
            </span>
            <p className="text-[11px] text-stone-600 truncate">{replyingTo.content}</p>
          </div>
          <button
            type="button"
            onClick={onCancelReply}
            className="p-1 text-stone-400 hover:text-stone-700 cursor-pointer"
            aria-label="Cancel quote reply"
          >
            <XIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Pending File Preview */}
      {pendingFile && mode === 'reply' && (
        <div className="mx-2.5 mt-2 px-3 py-1.5 bg-white border border-rose-200 rounded-xl flex items-center justify-between gap-2 text-xs shadow-2xs">
          <div className="flex items-center gap-2 min-w-0">
            <ImageIcon className="w-4 h-4 text-[#881337] shrink-0" />
            <span className="font-bold text-stone-800 truncate">{pendingFile.name}</span>
            <span className="text-[10px] text-stone-400 shrink-0">
              ({Math.max(1, Math.round(pendingFile.size / 1024))} KB)
            </span>
          </div>
          <button
            type="button"
            onClick={() => setPendingFile(null)}
            className="p-1 text-stone-400 hover:text-rose-600 cursor-pointer"
            aria-label="Remove attachment"
          >
            <XIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Input Box */}
      <form onSubmit={handleSubmit} className="p-2.5 sm:p-3 space-y-2">
        <div className="flex items-center justify-between text-[11px] gap-2">
          {/* Mode Switcher: Reply vs Note */}
          <div className="flex items-center gap-1 bg-stone-200/70 p-0.5 rounded-xl text-[10px] font-bold">
            <button
              type="button"
              onClick={() => setMode('reply')}
              className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                mode === 'reply'
                  ? 'bg-[#881337] text-white shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <MessageSquareIcon className="w-2.5 h-2.5" />
              <span>WhatsApp Chat</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('note')}
              className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                mode === 'note'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <LockIcon className="w-2.5 h-2.5" />
              <span>Internal Note</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenTemplateModal}
              className="px-2 py-1 rounded-lg bg-white hover:bg-rose-50 text-[#881337] border border-stone-200 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
              title="Send an Approved Meta Template"
            >
              <FileTextIcon className="w-3 h-3" />
              <span>Templates</span>
            </button>
            <span className="text-[10px] text-stone-400 hidden sm:inline font-medium">
              Enter to send &bull; Shift+Enter for new line
            </span>
          </div>
        </div>

        <div className="flex items-end gap-2">
          {mode === 'reply' && onSendMedia && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,application/pdf,video/mp4,audio/*"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="p-2.5 bg-white hover:bg-stone-100 text-stone-700 border border-stone-200 rounded-2xl shadow-xs cursor-pointer flex-shrink-0 min-h-[42px] min-w-[42px] flex items-center justify-center"
                title="Attach Image, PDF, Audio, or Video (max 16 MB)"
                aria-label="Attach media file"
              >
                <ImageIcon className="w-4 h-4 text-[#881337]" />
              </button>
            </>
          )}

          <div className="flex-1 min-w-0">
            <textarea
              ref={textareaRef}
              rows={1}
              value={text}
              onChange={e => setText(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
              placeholder={
                pendingFile
                  ? 'Add optional caption...'
                  : mode === 'reply'
                  ? 'Type your WhatsApp reply here...'
                  : 'Write an internal staff note (visible only to admin team)...'
              }
              className={`w-full px-3.5 py-2.5 rounded-2xl text-base sm:text-xs font-medium focus:outline-none resize-none transition-all ${
                mode === 'reply'
                  ? 'bg-white border border-stone-200 text-stone-900 focus:ring-1 focus:ring-[#881337] focus:border-[#881337] shadow-xs placeholder:text-stone-400'
                  : 'bg-amber-50 border border-amber-300 text-amber-950 focus:ring-1 focus:ring-amber-500 shadow-xs placeholder:text-amber-700/60'
              }`}
            />
          </div>

          <button
            type="submit"
            disabled={sendingReply || sendingMedia || addingNote || (!text.trim() && !pendingFile)}
            className={`px-4 py-2.5 font-bold text-xs rounded-2xl shadow-xs transition-all flex items-center gap-1.5 disabled:opacity-50 cursor-pointer flex-shrink-0 min-h-[42px] ${
              mode === 'reply'
                ? 'bg-[#881337] hover:bg-[#70102d] text-white'
                : 'bg-amber-600 hover:bg-amber-700 text-white'
            }`}
          >
            <SendIcon className="w-3.5 h-3.5" />
            <span>
              {sendingReply || sendingMedia || addingNote
                ? 'Sending...'
                : mode === 'reply'
                ? 'Send'
                : 'Save Note'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
};
