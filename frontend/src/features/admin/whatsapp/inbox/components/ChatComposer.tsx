import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  SendIcon,
  LockIcon,
  FileTextIcon,
  MessageSquareIcon,
  ImageIcon,
  XIcon,
  MicIcon,
  PlusIcon,
  SmileIcon,
  CameraIcon,
  MapPinIcon,
  Trash2Icon,
  Volume2Icon
} from '@/components/Icons';
import { QuickRepliesBar } from './QuickRepliesBar';
import { LocationPickerModal } from './LocationPickerModal';
import { Program } from '@/types/event';
import { WhatsappConversationItem, WhatsappThreadMessage } from '@/services/admin/whatsappApi';
import { remuxWebmOpusToOggOpus } from '../utils/webmOpusToOggOpus';
import toast from 'react-hot-toast';

interface ChatComposerProps {
  isWindowActive: boolean;
  onSendReply: (text: string, replyToMessageId?: string) => Promise<void>;
  onSendMedia?: (file: File, caption?: string, replyToMessageId?: string) => Promise<void>;
  onSendLocation?: (payload: {
    latitude: number;
    longitude: number;
    name?: string;
    address?: string;
    replyToMessageId?: string;
  }) => Promise<void>;
  onAddNote: (text: string) => Promise<void>;
  onOpenTemplateModal: () => void;
  sendingReply: boolean;
  sendingMedia?: boolean;
  addingNote: boolean;
  activeEvent?: Program | null;
  activeInquiryId?: string | null;
  lastTemplateMessage?: WhatsappConversationItem['lastTemplateMessage'];
  replyingTo?: WhatsappThreadMessage | null;
  onCancelReply?: () => void;
  onUserActivity?: () => void;
  isKeyboardOpen?: boolean;
}

const COMPOSER_EMOJIS = ['👍', '❤️', '🙏', '✅', '🎉', '😊', '😂', '👏', '💐', '📍', '🎫', '📸'];

const formatRecTimer = (sec: number) => {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
};

export const ChatComposer: React.FC<ChatComposerProps> = ({
  isWindowActive,
  onSendReply,
  onSendMedia,
  onSendLocation,
  onAddNote,
  onOpenTemplateModal,
  sendingReply,
  sendingMedia = false,
  addingNote,
  activeEvent,
  activeInquiryId,
  lastTemplateMessage,
  replyingTo,
  onCancelReply,
  onUserActivity,
  isKeyboardOpen = false
}) => {
  const [mode, setMode] = useState<'reply' | 'note'>(isWindowActive ? 'reply' : 'note');
  const [text, setText] = useState('');
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingPreviewUrl, setPendingPreviewUrl] = useState<string | null>(null);
  const [showAttachSheet, setShowAttachSheet] = useState(false);
  const [showEmojiTray, setShowEmojiTray] = useState(false);
  const [showLocationModal, setShowLocationModal] = useState(false);

  // Voice Note Recording State
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioLevels, setAudioLevels] = useState<number[]>(() => Array(14).fill(20));

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const mediaFileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const docFileInputRef = useRef<HTMLInputElement>(null);
  const audioFileInputRef = useRef<HTMLInputElement>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const rafLevelRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const cancelRecordingRef = useRef(false);

  useEffect(() => {
    setMode(prev => (!isWindowActive && prev === 'reply' ? 'reply' : prev));
    if (!isWindowActive) {
      setShowAttachSheet(false);
      setShowEmojiTray(false);
    }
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

  // Auto-resize textarea cleanly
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

  const cleanupRecordingHardware = useCallback(() => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (rafLevelRef.current !== null) {
      cancelAnimationFrame(rafLevelRef.current);
      rafLevelRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach(t => t.stop());
      micStreamRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setIsRecording(false);
    setRecordingSeconds(0);
    setAudioLevels(Array(14).fill(20));
  }, []);

  useEffect(() => {
    return () => {
      cancelRecordingRef.current = true;
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {}
      }
      cleanupRecordingHardware();
    };
  }, [cleanupRecordingHardware]);

  const attachValidatedFile = (file?: File | null) => {
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      toast.error('File exceeds WhatsApp 25 MB document/media limit.');
      return;
    }
    setMode('reply');
    setPendingFile(file);
    setShowAttachSheet(false);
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

  const startVoiceRecording = async () => {
    if (!isWindowActive || !onSendMedia || isRecording) return;
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      toast.error('Voice recording is not supported on this browser.');
      return;
    }

    try {
      setShowAttachSheet(false);
      setShowEmojiTray(false);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;

      const preferredMime =
        MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')
          ? 'audio/ogg;codecs=opus'
          : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';

      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];
      cancelRecordingRef.current = false;

      recorder.ondataavailable = ev => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const wasCancelled = cancelRecordingRef.current;
        const chunks = [...audioChunksRef.current];
        const recordedMime = (recorder.mimeType || preferredMime || 'audio/webm').toLowerCase();
        cleanupRecordingHardware();

        if (wasCancelled || chunks.length === 0) return;

        const rawBlob = new Blob(chunks, { type: recordedMime });
        if (rawBlob.size < 200) {
          toast.error('Recording too short.');
          return;
        }

        const replyTargetId = replyingTo?.providerMessageId || undefined;
        try {
          let voiceFile: File;
          if (recordedMime.includes('ogg')) {
            voiceFile = new File([rawBlob], `voice-${Date.now()}.ogg`, { type: 'audio/ogg' });
          } else if (recordedMime.includes('mp4') || recordedMime.includes('aac')) {
            voiceFile = new File([rawBlob], `voice-${Date.now()}.m4a`, { type: 'audio/mp4' });
          } else {
            // Remux Chrome/Android WebM-Opus into standard Ogg-Opus accepted by Meta Cloud API
            const webmBytes = new Uint8Array(await rawBlob.arrayBuffer());
            const oggBytes = remuxWebmOpusToOggOpus(webmBytes);
            voiceFile = new File([oggBytes.buffer as ArrayBuffer], `voice-${Date.now()}.ogg`, { type: 'audio/ogg' });
          }
          await onSendMedia(voiceFile, '', replyTargetId);
          onCancelReply?.();
        } catch (err: any) {
          toast.error(err?.message || 'Could not process voice note for Meta upload.');
        }
      };

      // Live visualizer meter
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 32;
          src.connect(analyser);
          const dataArray = new Uint8Array(analyser.frequencyBinCount);
          const tickLevel = () => {
            analyser.getByteFrequencyData(dataArray);
            const bars = Array.from({ length: 14 }, (_, idx) => {
              const v = dataArray[idx % dataArray.length] || 0;
              return Math.max(18, Math.min(100, Math.round((v / 255) * 100)));
            });
            setAudioLevels(bars);
            onUserActivity?.();
            rafLevelRef.current = requestAnimationFrame(tickLevel);
          };
          rafLevelRef.current = requestAnimationFrame(tickLevel);
        }
      } catch {}

      recorder.start(250);
      setIsRecording(true);
      setRecordingSeconds(0);
      onUserActivity?.();
      recordTimerRef.current = setInterval(() => {
        setRecordingSeconds(s => s + 1);
      }, 1000);
    } catch (err: any) {
      cleanupRecordingHardware();
      toast.error(err?.message || 'Microphone permission denied.');
    }
  };

  const stopAndSendVoice = () => {
    if (!mediaRecorderRef.current || mediaRecorderRef.current.state === 'inactive') return;
    cancelRecordingRef.current = false;
    mediaRecorderRef.current.stop();
  };

  const cancelVoiceRecording = () => {
    cancelRecordingRef.current = true;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      cleanupRecordingHardware();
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
        setShowEmojiTray(false);
        onCancelReply?.();
      } catch {}
      return;
    }

    if (!trimmed) return;

    if (mode === 'reply') {
      try {
        await onSendReply(trimmed, replyTargetId);
        setText('');
        setShowEmojiTray(false);
        onCancelReply?.();
      } catch {}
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
    onUserActivity?.();
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  const insertQuickInfoLink = (type: 'pass' | 'venue') => {
    setShowAttachSheet(false);
    if (type === 'pass' && activeInquiryId) {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://ekdujekeliye.com';
      setText(prev => `${prev ? `${prev} ` : ''}તમારો ડિજિટલ પાસ અહીં જુઓ: ${origin}/pass/${activeInquiryId}`);
      textareaRef.current?.focus();
    } else if (type === 'venue' && activeEvent?.venue) {
      setText(prev => `${prev ? `${prev} ` : ''}કાર્યક્રમ સ્થળ: ${activeEvent.venue}${activeEvent.time ? ` • સમય: ${activeEvent.time}` : ''}`);
      textareaRef.current?.focus();
    }
  };

  const bottomSafePad = isKeyboardOpen ? 'pb-1.5' : 'pb-[max(env(safe-area-inset-bottom),0.5rem)]';

  // 1. If 24-Hour Session is Expired: Clear Template Diagnostic + Internal Team Note Bar
  if (!isWindowActive) {
    const tplStatus = lastTemplateMessage?.status;
    const tplTime = lastTemplateMessage?.createdAt
      ? new Date(lastTemplateMessage.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : null;

    return (
      <div className={`bg-amber-50/95 border-t border-amber-200 flex-shrink-0 ${bottomSafePad}`}>
        <div className="p-2.5 sm:p-3 space-y-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-black text-amber-950 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500 flex-shrink-0" />
                <span>24-Hour Free-Form Window Closed</span>
              </p>
              <p className="text-[11px] text-amber-900 mt-0.5 leading-snug">
                {tplStatus === 'FAILED'
                  ? `Last template (${lastTemplateMessage?.templateName}) failed: ${lastTemplateMessage?.lastErrorMessage || 'Meta error'}.`
                  : tplStatus
                  ? `Last template (${lastTemplateMessage?.templateName}) is ${tplStatus}${tplTime ? ` (${tplTime})` : ''}. Per Meta rules, free-form chat stays locked until the attendee replies.`
                  : 'Send an approved template to prompt an attendee reply and reopen 24h chat, or log a private note.'}
              </p>
            </div>

            <button
              type="button"
              onClick={onOpenTemplateModal}
              className="w-full sm:w-auto px-3.5 py-2 bg-[#881337] hover:bg-[#70102d] text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap min-h-[40px] flex-shrink-0"
            >
              <FileTextIcon className="w-4 h-4 text-rose-200" />
              <span>Send Template</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex items-end gap-2 pt-1.5 border-t border-amber-200/70">
            <textarea
              ref={textareaRef}
              rows={1}
              value={text}
              onFocus={() => setMode('note')}
              onChange={e => {
                setMode('note');
                setText(e.target.value);
                onUserActivity?.();
              }}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  setMode('note');
                  handleSubmit();
                }
              }}
              placeholder="Write private staff note..."
              className="flex-1 min-w-0 px-3 py-2 rounded-2xl text-base lg:text-xs font-medium bg-white border border-amber-300 text-amber-950 focus:outline-none focus:ring-1 focus:ring-amber-600 resize-none placeholder:text-amber-700/60 min-h-[40px]"
            />
            <button
              type="submit"
              disabled={addingNote || !text.trim()}
              onClick={() => setMode('note')}
              className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-2xl shadow-xs flex items-center gap-1.5 disabled:opacity-50 cursor-pointer flex-shrink-0 min-h-[40px]"
            >
              <LockIcon className="w-3.5 h-3.5" />
              <span>{addingNote ? 'Saving...' : 'Note'}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  const showMicButton = mode === 'reply' && !text.trim() && !pendingFile && !isRecording && Boolean(onSendMedia);

  // 2. Active Session: Commercial WhatsApp Composer
  return (
    <div className={`bg-[#F5F2EB] border-t border-stone-200 flex-shrink-0 relative ${bottomSafePad}`}>
      {/* Quick Replies Bar */}
      {mode === 'reply' && !isRecording && (
        <QuickRepliesBar onSelectReply={handleSelectQuickReply} activeEvent={activeEvent} />
      )}

      {/* Quote-Reply Banner */}
      {replyingTo && mode === 'reply' && !isRecording && (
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

      {/* Pending File Preview */}
      {pendingFile && mode === 'reply' && !isRecording && (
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
                  ? 'Auto-optimized for fast WhatsApp delivery'
                  : pendingFile.size >= 1024 * 1024
                  ? `${(pendingFile.size / (1024 * 1024)).toFixed(1)} MB`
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

      {/* Rich Attachment Popover Menu */}
      {showAttachSheet && mode === 'reply' && !isRecording && (
        <div className="mx-2.5 mt-2 p-2.5 bg-white border border-stone-200 rounded-2xl shadow-lg grid grid-cols-3 sm:grid-cols-6 gap-2 text-center animate-fade-in">
          <button
            type="button"
            onClick={() => mediaFileInputRef.current?.click()}
            className="flex flex-col items-center gap-1 p-2 rounded-xl hover:bg-stone-50 cursor-pointer"
          >
            <span className="w-9 h-9 rounded-full bg-purple-50 text-purple-700 border border-purple-200 flex items-center justify-center">
              <ImageIcon className="w-4 h-4" />
            </span>
            <span className="text-[10px] font-bold text-stone-700">Photo / Video</span>
          </button>

          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            className="flex flex-col items-center gap-1 p-2 rounded-xl hover:bg-stone-50 cursor-pointer"
          >
            <span className="w-9 h-9 rounded-full bg-rose-50 text-rose-700 border border-rose-200 flex items-center justify-center">
              <CameraIcon className="w-4 h-4" />
            </span>
            <span className="text-[10px] font-bold text-stone-700">Camera</span>
          </button>

          <button
            type="button"
            onClick={() => docFileInputRef.current?.click()}
            className="flex flex-col items-center gap-1 p-2 rounded-xl hover:bg-stone-50 cursor-pointer"
          >
            <span className="w-9 h-9 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center justify-center">
              <FileTextIcon className="w-4 h-4" />
            </span>
            <span className="text-[10px] font-bold text-stone-700">PDF / Doc</span>
          </button>

          <button
            type="button"
            onClick={() => audioFileInputRef.current?.click()}
            className="flex flex-col items-center gap-1 p-2 rounded-xl hover:bg-stone-50 cursor-pointer"
          >
            <span className="w-9 h-9 rounded-full bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center">
              <Volume2Icon className="w-4 h-4" />
            </span>
            <span className="text-[10px] font-bold text-stone-700">Audio File</span>
          </button>

          {onSendLocation && (
            <button
              type="button"
              onClick={() => {
                setShowAttachSheet(false);
                setShowLocationModal(true);
              }}
              className="flex flex-col items-center gap-1 p-2 rounded-xl hover:bg-stone-50 cursor-pointer"
            >
              <span className="w-9 h-9 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center">
                <MapPinIcon className="w-4 h-4" />
              </span>
              <span className="text-[10px] font-bold text-stone-700">Location</span>
            </button>
          )}

          {activeInquiryId && (
            <button
              type="button"
              onClick={() => insertQuickInfoLink('pass')}
              className="flex flex-col items-center gap-1 p-2 rounded-xl hover:bg-stone-50 cursor-pointer"
            >
              <span className="w-9 h-9 rounded-full bg-stone-100 text-[#881337] border border-stone-200 flex items-center justify-center font-black text-xs">
                PASS
              </span>
              <span className="text-[10px] font-bold text-stone-700">Pass Link</span>
            </button>
          )}
        </div>
      )}

      {/* Quick Emoji Row */}
      {showEmojiTray && mode === 'reply' && !isRecording && (
        <div className="mx-2.5 mt-2 px-2.5 py-1.5 bg-white border border-stone-200 rounded-2xl flex items-center gap-1.5 overflow-x-auto scrollbar-none shadow-2xs">
          {COMPOSER_EMOJIS.map(em => (
            <button
              key={em}
              type="button"
              onClick={() => {
                setText(prev => `${prev}${em}`);
                onUserActivity?.();
              }}
              className="w-8 h-8 rounded-xl hover:bg-stone-100 flex items-center justify-center text-base cursor-pointer shrink-0 active:scale-90 transition-transform"
            >
              {em}
            </button>
          ))}
        </div>
      )}

      {/* Hidden File Inputs */}
      <input
        ref={mediaFileInputRef}
        type="file"
        accept="image/*,video/mp4,video/quicktime"
        onChange={handleFileChange}
        className="hidden"
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        className="hidden"
      />
      <input
        ref={docFileInputRef}
        type="file"
        accept="application/pdf,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt"
        onChange={handleFileChange}
        className="hidden"
      />
      <input
        ref={audioFileInputRef}
        type="file"
        accept="audio/mp4,audio/mpeg,audio/ogg,audio/aac,audio/amr,.m4a,.mp3,.ogg,.aac"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Main Input Bar */}
      <form onSubmit={handleSubmit} className="p-2 sm:p-2.5 space-y-1.5">
        {!isRecording && (
          <div className="flex items-center justify-between text-[11px] gap-2">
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
                onClick={() => {
                  setShowAttachSheet(false);
                  setShowEmojiTray(false);
                  setMode('note');
                }}
                className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                  mode === 'note'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <LockIcon className="w-2.5 h-2.5" />
                <span>Note</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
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
                Enter to send &bull; Paste image
              </span>
            </div>
          </div>
        )}

        {isRecording ? (
          <div className="flex items-center gap-2 bg-white border border-emerald-300 rounded-2xl px-3 py-2 shadow-sm min-h-[48px]">
            <button
              type="button"
              onClick={cancelVoiceRecording}
              className="p-2 rounded-full bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer flex-shrink-0 min-w-[38px] min-h-[38px] flex items-center justify-center"
              title="Discard recording"
              aria-label="Discard voice recording"
            >
              <Trash2Icon className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-1.5 flex-shrink-0">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-pulse" />
              <span className="text-xs font-mono font-black text-stone-800">{formatRecTimer(recordingSeconds)}</span>
            </div>

            <div className="flex-1 flex items-center justify-center gap-1 h-7 px-2 overflow-hidden">
              {audioLevels.map((lvl, idx) => (
                <span
                  key={idx}
                  style={{ height: `${Math.max(18, lvl)}%` }}
                  className="w-1 rounded-full bg-emerald-600 transition-[height] duration-75"
                />
              ))}
            </div>

            <button
              type="button"
              onClick={stopAndSendVoice}
              className="px-3.5 py-2 rounded-full bg-[#25D366] hover:bg-emerald-600 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm cursor-pointer flex-shrink-0 min-h-[40px]"
              aria-label="Send voice message"
            >
              <SendIcon className="w-4 h-4" />
              <span className="hidden xs:inline">Send</span>
            </button>
          </div>
        ) : (
          <div className="flex items-end gap-1.5">
            {mode === 'reply' && onSendMedia && (
              <button
                type="button"
                onClick={() => {
                  setShowEmojiTray(false);
                  setShowAttachSheet(prev => !prev);
                }}
                className={`p-2 rounded-full border shadow-2xs cursor-pointer flex-shrink-0 min-h-[44px] min-w-[44px] flex items-center justify-center transition-all active:scale-95 ${
                  showAttachSheet
                    ? 'bg-[#881337] text-white border-[#881337] rotate-45'
                    : 'bg-white hover:bg-stone-100 text-[#881337] border-stone-200'
                }`}
                title="Attachments, Document (PDF), Location & Pass Link"
                aria-label="Open attachments menu"
              >
                <PlusIcon className="w-5 h-5" />
              </button>
            )}

            <div
              className={`flex-1 min-w-0 flex items-end rounded-2xl border shadow-xs transition-all ${
                mode === 'reply'
                  ? 'bg-white border-stone-200 focus-within:ring-1 focus-within:ring-[#881337] focus-within:border-[#881337]'
                  : 'bg-amber-50 border-amber-300 focus-within:ring-1 focus-within:ring-amber-500'
              }`}
            >
              {mode === 'reply' && (
                <button
                  type="button"
                  onClick={() => {
                    setShowAttachSheet(false);
                    setShowEmojiTray(prev => !prev);
                  }}
                  className={`p-2.5 pl-3 cursor-pointer flex-shrink-0 min-h-[44px] flex items-center justify-center ${
                    showEmojiTray ? 'text-[#881337]' : 'text-stone-400 hover:text-stone-700'
                  }`}
                  title="Emoji shortcuts"
                  aria-label="Toggle emoji picker"
                >
                  <SmileIcon className="w-4 h-4" />
                </button>
              )}

              <textarea
                ref={textareaRef}
                rows={1}
                value={text}
                onPaste={handlePaste}
                onChange={e => {
                  setText(e.target.value);
                  onUserActivity?.();
                }}
                onKeyDown={e => {
                  onUserActivity?.();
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
                    : 'Write internal team note...'
                }
                className={`w-full py-2.5 pr-3 ${mode === 'reply' ? 'pl-0.5' : 'pl-3.5'} bg-transparent text-base lg:text-xs font-medium focus:outline-none resize-none min-h-[44px] ${
                  mode === 'reply'
                    ? 'text-stone-900 placeholder:text-stone-400'
                    : 'text-amber-950 placeholder:text-amber-700/60'
                }`}
              />
            </div>

            {showMicButton ? (
              <button
                type="button"
                onClick={startVoiceRecording}
                disabled={sendingMedia}
                className="w-[44px] h-[44px] rounded-full bg-[#25D366] hover:bg-emerald-600 text-white shadow-sm flex items-center justify-center cursor-pointer flex-shrink-0 active:scale-95 transition-transform disabled:opacity-50"
                title="Record Voice Note"
                aria-label="Record voice message"
              >
                <MicIcon className="w-5 h-5" />
              </button>
            ) : (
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
            )}
          </div>
        )}
      </form>

      {onSendLocation && (
        <LocationPickerModal
          isOpen={showLocationModal}
          onClose={() => setShowLocationModal(false)}
          onSendLocation={async payload => {
            await onSendLocation({
              ...payload,
              replyToMessageId: replyingTo?.providerMessageId || undefined
            });
            onCancelReply?.();
          }}
          activeEvent={activeEvent}
          sending={sendingReply}
        />
      )}
    </div>
  );
};
