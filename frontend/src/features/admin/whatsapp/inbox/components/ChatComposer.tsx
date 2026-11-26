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
  isKeyboardOpen?: boolean;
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
  onCancelReply,
  isKeyboardOpen = false
}) => {
  const [mode, setMode] = useState<'reply' | 'note'>(isWindowActive ? 'reply' : 'note');
  const [text, setText] = useState('');
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingPreviewUrl, setPendingPreviewUrl] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMode(prev => (!isWindowActive && prev === 'reply' ? 'reply' : prev));
  }, [isWindowActive]);

  useEffect(() => {
    const looksLikeImg = pendingFile && (
      pendingFile.type.startsWith('image/') ||
      /\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i.test(pendingFile.name || '')
    );
    if (looksLikeImg && pendingFile) {
      const url = URL.createObjectURL(pendingFile);
      setPendingPreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    }
    setPendingPreviewUrl(null);
  }, [pendingFile]);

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

  const attachValidatedFile = (file?: File | null) => {
    if (!file) return;
    if (file.size > 16 * 1024 * 1024) {
      toast.error('File exceeds WhatsApp 16 MB attachment limit.');
      return;
    }
    setMode('reply');
    setPendingFile(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    attachValidatedFile(file);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (mode !== 'reply' || !isWindowActive || !onSendMedia) return;
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith('image/')) {
        const pastedFile = items[i].getAsFile();
        if (pastedFile) {
          e.preventDefault();
          attachValidatedFile(pastedFile);
          return;
        }
      }
    }
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = text.trim();
    const replyTargetId = replyingTo?.providerMessageId || undefined;

    if (mode === 'reply' && pendingFile && onSendMedia) {
      try {
        await onSendMedia(pendingFile, trimmed, replyTargetId);
        setPendingFile(null);
        setText('');
        onCancelReply?.();
      } catch {
        // Keep selected media and caption intact so staff can retry or change file
      }
      return;
    }

    if (!trimmed) return;

    if (mode === 'reply') {
      try {
        await onSendReply(trimmed, replyTargetId);
        setText('');
        onCancelReply?.();
      } catch {
        // Keep typed reply intact on network error
      }
    } else {
      try {
        await onAddNote(trimmed);
        setText('');
      } catch {}
    }
  };

  const handleSelectQuickReply = (qr: string) => {
    setMode('reply');
    setText(qr);
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  const bottomSafePad = isKeyboardOpen ? 'pb-1.5' : 'pb-[max(env(safe-area-inset-bottom),0.5rem)]';

  // 1. If 24-Hour Session is Expired: Allow Template Dispatch OR Internal Team Notes
  if (!isWindowActive) {
    return (
      <div className={`bg-amber-50/95 border-t border-amber-200 flex-shrink-0 ${bottomSafePad}`}>
        <div className="p-2.5 sm:p-3.5 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="text-xs font-black text-amber-950 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500 flex-shrink-0" />
                <span>24-Hour WhatsApp Session Expired</span>
              </p>
              <p className="text-[11px] text-amber-800 mt-0.5 font-medium">
                Send an approved Meta template to reopen chat, or log an internal staff note below.
              </p>
            </div>

            <button
              type="button"
              onClick={onOpenTemplateModal}
              className="w-full sm:w-auto px-4 py-2.5 bg-[#881337] hover:bg-[#70102d] text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap min-h-[44px]"
            >
              <FileTextIcon className="w-4 h-4 text-rose-200" />
              <span>Choose Approved Template</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex items-end gap-2 pt-1 border-t border-amber-200/70">
            <textarea
              ref={textareaRef}
              rows={1}
              value={text}
              onFocus={() => setMode('note')}
              onChange={e => {
                setMode('note');
                setText(e.target.value);
              }}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  setMode('note');
                  handleSubmit();
                }
              }}
              placeholder="Write an internal staff note (private to team)..."
              className="flex-1 min-w-0 px-3.5 py-2.5 rounded-2xl text-base lg:text-xs font-medium bg-white border border-amber-300 text-amber-950 focus:outline-none focus:ring-1 focus:ring-amber-600 resize-none placeholder:text-amber-700/60"
            />
            <button
              type="submit"
              disabled={addingNote || !text.trim()}
              onClick={() => setMode('note')}
              className="px-3.5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-2xl shadow-xs flex items-center gap-1.5 disabled:opacity-50 cursor-pointer flex-shrink-0 min-h-[44px]"
            >
              <LockIcon className="w-3.5 h-3.5" />
              <span>{addingNote ? 'Saving...' : 'Note'}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  // 2. Active Session: Live Chat Composer
  return (
    <div className={`bg-[#F5F2EB] border-t border-stone-200 flex-shrink-0 ${bottomSafePad}`}>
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
            className="p-1.5 text-stone-400 hover:text-stone-700 cursor-pointer min-w-[32px] min-h-[32px] flex items-center justify-center"
            aria-label="Cancel quote reply"
          >
            <XIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Pending File Thumbnail / File Preview */}
      {pendingFile && mode === 'reply' && (
        <div className="mx-2.5 mt-2 px-2.5 py-2 bg-white border border-rose-200 rounded-2xl flex items-center justify-between gap-2 text-xs shadow-2xs">
          <div className="flex items-center gap-2.5 min-w-0">
            {pendingPreviewUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={pendingPreviewUrl}
                alt="Attachment preview"
                className="w-11 h-11 rounded-xl object-cover border border-stone-200 flex-shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center flex-shrink-0">
                <FileTextIcon className="w-4 h-4 text-[#881337]" />
              </div>
            )}
            <div className="min-w-0">
              <span className="font-bold text-stone-800 truncate block">{pendingFile.name}</span>
              <span className="text-[10px] text-stone-400">
                {pendingFile.type.startsWith('image/')
                  ? 'Compressed cleanly for fast WhatsApp delivery'
                  : `${Math.max(1, Math.round(pendingFile.size / 1024))} KB`}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPendingFile(null)}
            className="p-1.5 text-stone-400 hover:text-rose-600 cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center"
            aria-label="Remove attachment"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Input Box */}
      <form onSubmit={handleSubmit} className="p-2 sm:p-3 space-y-2">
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
              <span>Chat</span>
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
              className="px-2.5 py-1 rounded-lg bg-white hover:bg-rose-50 text-[#881337] border border-stone-200 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
              title="Send an Approved Meta Template"
            >
              <FileTextIcon className="w-3 h-3" />
              <span>Templates</span>
            </button>
            <span className="text-[10px] text-stone-400 hidden lg:inline font-medium">
              Enter to send &bull; Paste image supported
            </span>
          </div>
        </div>

        <div className="flex items-end gap-1.5 sm:gap-2">
          {mode === 'reply' && onSendMedia && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx,video/mp4,video/quicktime,audio/*"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="p-2.5 bg-white hover:bg-stone-100 active:scale-95 text-stone-700 border border-stone-200 rounded-2xl shadow-xs cursor-pointer flex-shrink-0 min-h-[44px] min-w-[44px] flex items-center justify-center"
                title="Attach Photo, PDF, Audio, or Video (max 16 MB)"
                aria-label="Attach photo or media file"
              >
                <ImageIcon className="w-5 h-5 text-[#881337]" />
              </button>
            </>
          )}

          <div className="flex-1 min-w-0">
            <textarea
              ref={textareaRef}
              rows={1}
              value={text}
              onPaste={handlePaste}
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
                  ? 'Message...'
                  : 'Write an internal staff note...'
              }
              className={`w-full px-3.5 py-2.5 rounded-2xl text-base lg:text-xs font-medium focus:outline-none resize-none transition-all min-h-[44px] ${
                mode === 'reply'
                  ? 'bg-white border border-stone-200 text-stone-900 focus:ring-1 focus:ring-[#881337] focus:border-[#881337] shadow-xs placeholder:text-stone-400'
                  : 'bg-amber-50 border border-amber-300 text-amber-950 focus:ring-1 focus:ring-amber-500 shadow-xs placeholder:text-amber-700/60'
              }`}
            />
          </div>

          <button
            type="submit"
            disabled={sendingReply || sendingMedia || addingNote || (!text.trim() && !pendingFile)}
            className={`px-3.5 sm:px-4 py-2.5 font-bold text-xs rounded-2xl shadow-xs transition-all flex items-center gap-1.5 disabled:opacity-50 cursor-pointer flex-shrink-0 min-h-[44px] active:scale-95 ${
              mode === 'reply'
                ? 'bg-[#881337] hover:bg-[#70102d] text-white'
                : 'bg-amber-600 hover:bg-amber-700 text-white'
            }`}
          >
            <SendIcon className="w-4 h-4" />
            <span className="hidden xs:inline">
              {sendingReply || sendingMedia || addingNote
                ? 'Sending...'
                : mode === 'reply'
                ? 'Send'
                : 'Save'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
};
