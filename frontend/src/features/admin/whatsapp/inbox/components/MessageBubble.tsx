import React, { useEffect, useMemo, useRef, useState } from 'react';
import { whatsappApi, MediaFetchError, WhatsappThreadMessage } from '@/services/admin/whatsappApi';
import { parseLocationFromText } from '../utils/locationParser';
import {
  CheckIcon,
  CheckCheckIcon,
  ClockIcon,
  AlertTriangleIcon,
  LockIcon,
  BellIcon,
  FileTextIcon,
  DownloadIcon,
  MapPinIcon,
  RefreshCwIcon,
  PlayIcon,
  PauseIcon,
  SmileIcon,
  PhoneIcon,
  MessageSquareIcon,
  InfoIcon,
  EyeIcon,
  ExternalLinkIcon
} from '@/components/Icons';

interface MessageBubbleProps {
  message: WhatsappThreadMessage;
  customerName?: string;
  quotedMessage?: WhatsappThreadMessage | null;
  isWindowActive?: boolean;
  highlighted?: boolean;
  onReply?: (message: WhatsappThreadMessage) => void;
  onRetry?: (messageId: string) => void;
  onReact?: (message: WhatsappThreadMessage, emoji: string) => void;
  onOpenLightbox?: (url: string, caption?: string) => void;
  onOpenPdf?: (url: string, title?: string) => void;
  onScrollToMessage?: (targetId: string) => void;
  onInspectMessage?: (message: WhatsappThreadMessage) => void;
  onStartChatWithPhone?: (phone: string, name?: string) => void;
}

const QUICK_REACT_EMOJIS = ['👍', '❤️', '😂', '😮', '🙏', '✅'];

const formatAudioSecs = (secs: number) => {
  if (!Number.isFinite(secs) || secs < 0) return '0:00';
  const mins = Math.floor(secs / 60);
  const rem = Math.floor(secs % 60);
  return `${mins}:${rem < 10 ? '0' : ''}${rem}`;
};

const formatFileSize = (bytes?: number | null) => {
  if (!bytes || bytes <= 0) return null;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
};

const WhatsAppAudioPlayer: React.FC<{
  src: string;
  mediaPath: string;
  mimeType?: string;
  isOutbound?: boolean;
}> = ({ src, mediaPath, mimeType, isOutbound }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [audioSrc, setAudioSrc] = useState(src);
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<1 | 1.5 | 2>(1);
  const [transcoding, setTranscoding] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const triedFallbackRef = useRef(false);

  useEffect(() => {
    setAudioSrc(src);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setAudioError(false);
    triedFallbackRef.current = false;
  }, [src]);

  const togglePlay = async () => {
    const el = audioRef.current;
    if (!el) return;
    if (isPlaying) {
      el.pause();
      setIsPlaying(false);
      return;
    }
    try {
      el.playbackRate = playbackRate;
      await el.play();
      setIsPlaying(true);
    } catch {
      await tryWavFallback();
    }
  };

  const tryWavFallback = async () => {
    if (triedFallbackRef.current || mediaPath.startsWith('blob:')) {
      setAudioError(true);
      setIsPlaying(false);
      return;
    }
    triedFallbackRef.current = true;
    try {
      setTranscoding(true);
      const converted = await whatsappApi.fetchProtectedMediaBlob(mediaPath, undefined, {
        forceAudioWavTranscode: true
      });
      setAudioSrc(converted.blobUrl);
      setAudioError(false);
      setTimeout(() => {
        audioRef.current?.play().then(() => setIsPlaying(true)).catch(() => {});
      }, 40);
    } catch {
      setAudioError(true);
    } finally {
      setTranscoding(false);
    }
  };

  const cycleRate = () => {
    const next: 1 | 1.5 | 2 = playbackRate === 1 ? 1.5 : playbackRate === 1.5 ? 2 : 1;
    setPlaybackRate(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    setCurrentTime(val);
    if (audioRef.current) {
      audioRef.current.currentTime = val;
    }
  };

  const fileExt = (mimeType || '').includes('wav') || audioSrc === src ? (mimeType?.includes('ogg') ? 'ogg' : 'mp3') : 'wav';

  return (
    <div
      className={`flex items-center gap-2 px-2.5 py-2 rounded-2xl border min-w-[215px] max-w-[270px] ${
        isOutbound
          ? 'bg-white/12 border-rose-200/30 text-white'
          : 'bg-stone-50 border-stone-200 text-stone-800'
      }`}
    >
      <audio
        ref={audioRef}
        src={audioSrc}
        preload="metadata"
        onLoadedMetadata={e => setDuration(e.currentTarget.duration || 0)}
        onTimeUpdate={e => setCurrentTime(e.currentTarget.currentTime || 0)}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentTime(0);
        }}
        onPause={() => setIsPlaying(false)}
        onPlay={() => setIsPlaying(true)}
        onError={() => {
          void tryWavFallback();
        }}
      />

      <button
        type="button"
        onClick={togglePlay}
        disabled={transcoding || audioError}
        className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 transition-transform active:scale-95 cursor-pointer disabled:opacity-50 ${
          isOutbound ? 'bg-white text-[#881337]' : 'bg-[#881337] text-white'
        }`}
        aria-label={isPlaying ? 'Pause voice message' : 'Play voice message'}
      >
        {transcoding ? (
          <RefreshCwIcon className="w-4 h-4 animate-spin" />
        ) : isPlaying ? (
          <PauseIcon className="w-4 h-4" />
        ) : (
          <PlayIcon className="w-4 h-4 ml-0.5" />
        )}
      </button>

      <div className="flex-1 min-w-0 space-y-1">
        {audioError ? (
          <span className="text-[10px] font-bold block opacity-85">Audio format unsupported</span>
        ) : (
          <input
            type="range"
            min={0}
            max={duration > 0 && Number.isFinite(duration) ? duration : 1}
            step={0.1}
            value={Math.min(currentTime, duration || 1)}
            onChange={handleSeek}
            aria-label="Audio playback progress"
            className="w-full h-1.5 accent-[#881337] cursor-pointer"
          />
        )}
        <div className="flex items-center justify-between text-[10px] font-mono opacity-85">
          <span>
            {formatAudioSecs(currentTime)} / {formatAudioSecs(duration)}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={cycleRate}
              className={`px-1.5 py-0.2 rounded-full text-[9px] font-extrabold cursor-pointer ${
                isOutbound ? 'bg-white/20 text-white' : 'bg-stone-200 text-stone-700'
              }`}
              title="Playback speed"
            >
              {playbackRate}x
            </button>
            <a
              href={audioSrc}
              download={`whatsapp-audio.${fileExt}`}
              className="opacity-75 hover:opacity-100"
              title="Download audio"
              aria-label="Download audio"
            >
              <DownloadIcon className="w-3 h-3" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

const ProtectedWhatsappMedia: React.FC<{
  mediaUrl: string;
  contentType: string;
  mimeType?: string;
  filename?: string | null;
  fileSize?: number | null;
  caption?: string;
  isOutbound?: boolean;
  onOpenLightbox?: (url: string, caption?: string) => void;
  onOpenPdf?: (url: string, title?: string) => void;
}> = ({ mediaUrl, contentType, mimeType, filename, fileSize, caption, isOutbound, onOpenLightbox, onOpenPdf }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const isDirectLocalUrl = mediaUrl.startsWith('blob:') || mediaUrl.startsWith('data:');
  const [shouldLoad, setShouldLoad] = useState(isDirectLocalUrl);
  const [blobUrl, setBlobUrl] = useState<string | null>(isDirectLocalUrl ? mediaUrl : null);
  const [resolvedMime, setResolvedMime] = useState<string | undefined>(mimeType);
  const [resolvedSize, setResolvedSize] = useState<number | null | undefined>(fileSize);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    if (isDirectLocalUrl) {
      setBlobUrl(mediaUrl);
      setShouldLoad(true);
      return;
    }
    if (shouldLoad) return;
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setShouldLoad(true);
      return;
    }
    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(e => e.isIntersecting)) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [isDirectLocalUrl, mediaUrl, shouldLoad]);

  useEffect(() => {
    if (!shouldLoad || isDirectLocalUrl) return;
    let active = true;
    const ctrl = new AbortController();
    setFailed(false);
    setErrorStatus(null);

    whatsappApi
      .fetchProtectedMediaBlob(mediaUrl, ctrl.signal)
      .then(res => {
        if (!active) return;
        setBlobUrl(res.blobUrl);
        if (res.mimeType) setResolvedMime(res.mimeType);
        if (res.size && !resolvedSize) setResolvedSize(res.size);
      })
      .catch(err => {
        if (!active || err?.name === 'AbortError') return;
        setFailed(true);
        if (err instanceof MediaFetchError) {
          setErrorStatus(err.status);
        }
      });

    return () => {
      active = false;
      ctrl.abort();
    };
  }, [shouldLoad, isDirectLocalUrl, mediaUrl, retryTick, resolvedSize]);

  const effectiveMime = resolvedMime || mimeType;

  if (failed) {
    const isExpired = errorStatus === 410 || errorStatus === 404;
    return (
      <div
        ref={containerRef}
        className={`px-2.5 py-2 rounded-xl text-[11px] border flex items-center justify-between gap-2 ${
          isOutbound
            ? 'bg-white/10 border-rose-300/30 text-rose-100'
            : 'bg-stone-100 border-stone-200 text-stone-600'
        }`}
      >
        <span>
          {isExpired
            ? 'Media expired on Meta (>30 days)'
            : `Unable to load ${contentType}`}
        </span>
        {!isExpired && (
          <button
            type="button"
            onClick={() => {
              setShouldLoad(true);
              setRetryTick(t => t + 1);
            }}
            className="px-2 py-0.5 rounded-lg bg-white text-[#881337] font-bold text-[10px] border border-stone-200 cursor-pointer shrink-0"
          >
            Retry
          </button>
        )}
      </div>
    );
  }

  if (!blobUrl) {
    return (
      <div
        ref={containerRef}
        onClick={() => setShouldLoad(true)}
        className={`px-3 py-3 rounded-xl text-[11px] flex items-center gap-2 cursor-pointer ${
          isOutbound ? 'bg-white/10 text-rose-100' : 'bg-stone-100 text-stone-500'
        }`}
      >
        <RefreshCwIcon className="w-3.5 h-3.5 animate-spin" />
        <span>Loading {contentType}...</span>
      </div>
    );
  }

  if (contentType === 'image') {
    return (
      <div ref={containerRef}>
        <button
          type="button"
          onClick={() => onOpenLightbox?.(blobUrl, caption)}
          className="group/img relative block rounded-xl overflow-hidden border border-black/10 max-w-[260px] w-full text-left cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#881337]"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={blobUrl}
            alt={caption || 'WhatsApp image attachment'}
            className="w-full max-h-[280px] min-h-[110px] object-cover bg-stone-100 transition-transform duration-200 group-hover/img:scale-[1.02]"
          />
          <span className="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded-md bg-black/55 text-white text-[9px] font-bold backdrop-blur-xs">
            View
          </span>
        </button>
      </div>
    );
  }

  if (contentType === 'video') {
    return (
      <div ref={containerRef}>
        <video
          src={blobUrl}
          controls
          playsInline
          preload="metadata"
          className="rounded-xl max-w-[260px] max-h-[260px] bg-black w-full"
        />
      </div>
    );
  }

  if (contentType === 'audio') {
    return (
      <div ref={containerRef}>
        <WhatsAppAudioPlayer
          src={blobUrl}
          mediaPath={mediaUrl}
          mimeType={effectiveMime}
          isOutbound={isOutbound}
        />
      </div>
    );
  }

  const docName =
    filename ||
    (caption && !/^\[DOCUMENT(?::[^\]]+)?\]$/i.test(caption.trim()) ? caption : 'Document');
  const isPdf = (effectiveMime || '').includes('pdf') || /\.pdf$/i.test(docName);
  const sizeLabel = formatFileSize(resolvedSize);

  return (
    <div
      ref={containerRef}
      className={`rounded-xl border p-2.5 space-y-2 max-w-[250px] ${
        isOutbound
          ? 'bg-white/12 border-rose-200/30 text-white'
          : 'bg-stone-100 border-stone-200 text-stone-800'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <div
          className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 font-black text-[9px] ${
            isPdf
              ? 'bg-rose-600 text-white'
              : isOutbound
              ? 'bg-white/20 text-white'
              : 'bg-white border border-stone-200 text-stone-700'
          }`}
        >
          {isPdf ? 'PDF' : <FileTextIcon className="w-4 h-4" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold truncate">{docName}</p>
          <span className={`text-[10px] block ${isOutbound ? 'text-rose-100/80' : 'text-stone-500'}`}>
            {sizeLabel || 'Document Attachment'}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        {isPdf && onOpenPdf && (
          <button
            type="button"
            onClick={() => onOpenPdf(blobUrl, docName)}
            className={`flex-1 py-1.5 px-2 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer min-h-[32px] ${
              isOutbound ? 'bg-white text-[#881337]' : 'bg-white border border-stone-200 text-stone-800 hover:bg-stone-50'
            }`}
          >
            <EyeIcon className="w-3 h-3" />
            <span>View PDF</span>
          </button>
        )}
        <a
          href={blobUrl}
          download={docName}
          className={`flex-1 py-1.5 px-2 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 min-h-[32px] ${
            isOutbound ? 'bg-white/20 hover:bg-white/30 text-white' : 'bg-white border border-stone-200 text-stone-800 hover:bg-stone-50'
          }`}
        >
          <DownloadIcon className="w-3 h-3" />
          <span>Save</span>
        </a>
      </div>
    </div>
  );
};

export const MessageBubble: React.FC<MessageBubbleProps> = React.memo(({
  message,
  customerName,
  quotedMessage,
  isWindowActive = false,
  highlighted = false,
  onReply,
  onRetry,
  onReact,
  onOpenLightbox,
  onOpenPdf,
  onScrollToMessage,
  onInspectMessage,
  onStartChatWithPhone
}) => {
  const [showReactPicker, setShowReactPicker] = useState(false);
  const [swipeDx, setSwipeDx] = useState(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const isInbound = message.direction === 'INBOUND';
  const isAutomation =
    message.executionSource !== 'ADMIN_REPLY' &&
    message.executionSource !== 'INBOUND_WEBHOOK' &&
    message.executionSource !== 'MANUAL_ADMIN' &&
    Boolean(message.templateName);
  const isManualTemplate =
    message.executionSource === 'MANUAL_ADMIN' && Boolean(message.templateName);
  const isInternalNote = message.isInternalNote;

  const groupedReactions = useMemo(() => {
    const map = new Map<string, { emoji: string; count: number; byBusiness: boolean }>();
    for (const r of message.reactions || []) {
      if (!r.emoji) continue;
      const prev = map.get(r.emoji) || { emoji: r.emoji, count: 0, byBusiness: false };
      prev.count += 1;
      if (r.fromPhone === 'business') prev.byBusiness = true;
      map.set(r.emoji, prev);
    }
    return Array.from(map.values());
  }, [message.reactions]);

  const formatMessageTime = (iso?: string) => {
    if (!iso) return '';
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
  };

  // Mobile Swipe-Right-to-Reply handler (ignores vertical scroll and range inputs)
  const handleTouchStart = (e: React.TouchEvent) => {
    if (!onReply || isInternalNote || e.touches.length !== 1) return;
    const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
    if (tag === 'input' || tag === 'button' || tag === 'a') return;
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchStartRef.current || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - touchStartRef.current.x;
    const dy = Math.abs(e.touches[0].clientY - touchStartRef.current.y);
    if (dy > 24 && Math.abs(dx) < 28) {
      touchStartRef.current = null;
      setSwipeDx(0);
      return;
    }
    if (dx > 8 && Math.abs(dy) < 28) {
      setSwipeDx(Math.min(54, dx * 0.55));
    }
  };

  const handleTouchEnd = () => {
    if (swipeDx >= 36 && onReply && !isInternalNote) {
      onReply(message);
    }
    touchStartRef.current = null;
    setSwipeDx(0);
  };

  const renderDeliveryStatus = () => {
    if (message.status === 'SENDING') {
      return (
        <span title="Sending to Meta...">
          <ClockIcon className="w-3 h-3 text-rose-200 animate-spin" />
        </span>
      );
    }
    if (message.status === 'READ') {
      return (
        <span className="flex items-center text-sky-300 font-bold" title="Read by customer (Blue Ticks)">
          <CheckCheckIcon className="w-3.5 h-3.5" />
        </span>
      );
    }
    if (message.status === 'DELIVERED') {
      return (
        <span className="flex items-center text-stone-200" title="Delivered to phone">
          <CheckCheckIcon className="w-3.5 h-3.5" />
        </span>
      );
    }
    if (message.status === 'FAILED') {
      return (
        <span className="flex items-center text-red-300" title={message.providerErrorMessage || 'Failed to deliver'}>
          <AlertTriangleIcon className="w-3.5 h-3.5" />
        </span>
      );
    }
    return (
      <span className="flex items-center text-stone-200" title="Sent by Meta">
        <CheckIcon className="w-3.5 h-3.5" />
      </span>
    );
  };

  const renderQuotedSnippet = (outbound: boolean) => {
    if (!quotedMessage && !message.replyToMessageId) return null;
    const targetScrollId = quotedMessage?._id || message.replyToMessageId;
    return (
      <button
        type="button"
        onClick={() => targetScrollId && onScrollToMessage?.(targetScrollId)}
        className={`w-full text-left mb-1.5 px-2.5 py-1.5 rounded-lg border-l-4 text-[11px] cursor-pointer transition-opacity hover:opacity-90 ${
          outbound
            ? 'bg-black/20 border-rose-300 text-rose-100'
            : 'bg-stone-100 border-[#881337] text-stone-700'
        }`}
      >
        <span className="font-extrabold text-[10px] block opacity-85">
          {quotedMessage ? (quotedMessage.direction === 'INBOUND' ? (customerName || 'Attendee') : (quotedMessage.sentByAdminName || 'Staff')) : 'Replied message'}
        </span>
        <p className="truncate text-[10px] opacity-90">
          {quotedMessage?.content || 'Original WhatsApp message'}
        </p>
      </button>
    );
  };

  const renderMediaAttachment = (outbound: boolean) => {
    if (message.contentType === 'location') {
      const coords =
        message.locationData &&
        Number.isFinite(message.locationData.latitude) &&
        Number.isFinite(message.locationData.longitude)
          ? message.locationData
          : (() => {
              const p = parseLocationFromText(message.mediaUrl || message.content || '');
              return p ? { latitude: p.latitude, longitude: p.longitude, name: '', address: '' } : null;
            })();
      const mapsHref =
        message.mediaUrl ||
        (coords ? `https://maps.google.com/?q=${coords.latitude},${coords.longitude}` : null);

      return (
        <div
          className={`my-1 p-2.5 rounded-xl border space-y-1.5 min-w-[200px] ${
            outbound ? 'bg-white/12 border-rose-200/30 text-white' : 'bg-emerald-50/70 border-emerald-200 text-stone-800'
          }`}
        >
          <div className="flex items-start gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5">
              <MapPinIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-extrabold truncate">
                {coords?.name || 'Shared Location'}
              </p>
              {coords?.address && (
                <p className={`text-[10px] line-clamp-2 ${outbound ? 'text-rose-100/85' : 'text-stone-600'}`}>
                  {coords.address}
                </p>
              )}
              {coords && (
                <span className={`text-[9px] font-mono block mt-0.5 ${outbound ? 'text-rose-200/75' : 'text-emerald-700'}`}>
                  {coords.latitude.toFixed(5)}, {coords.longitude.toFixed(5)}
                </span>
              )}
            </div>
          </div>
          {mapsHref && (
            <a
              href={mapsHref}
              target="_blank"
              rel="noreferrer"
              className={`w-full py-1.5 px-2.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 ${
                outbound ? 'bg-white text-[#881337]' : 'bg-emerald-700 text-white hover:bg-emerald-800'
              }`}
            >
              <ExternalLinkIcon className="w-3 h-3" />
              <span>Open in Google Maps</span>
            </a>
          )}
        </div>
      );
    }

    if (message.contentType === 'contacts' && Array.isArray(message.contactsData) && message.contactsData.length > 0) {
      return (
        <div className="my-1 space-y-1.5 min-w-[200px]">
          {message.contactsData.map((c, cIdx) => {
            const primaryPhone = c.phones?.[0]?.waId || c.phones?.[0]?.phone || '';
            return (
              <div
                key={cIdx}
                className={`p-2.5 rounded-xl border space-y-1.5 ${
                  outbound ? 'bg-white/12 border-rose-200/30 text-white' : 'bg-stone-50 border-stone-200 text-stone-900'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-extrabold truncate">{c.name || 'Shared Contact'}</p>
                  {c.org && <p className="text-[10px] opacity-75 truncate">{c.org}</p>}
                  {primaryPhone && (
                    <p className="text-[11px] font-mono opacity-90">{c.phones?.[0]?.phone || primaryPhone}</p>
                  )}
                </div>
                {primaryPhone && (
                  <div className="flex items-center gap-1.5">
                    {onStartChatWithPhone && (
                      <button
                        type="button"
                        onClick={() => onStartChatWithPhone(primaryPhone, c.name)}
                        className="flex-1 py-1 px-2 rounded-lg bg-[#881337] text-white text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <MessageSquareIcon className="w-3 h-3" />
                        <span>Chat</span>
                      </button>
                    )}
                    <a
                      href={`tel:${primaryPhone}`}
                      className="flex-1 py-1 px-2 rounded-lg bg-white border border-stone-200 text-stone-800 text-[10px] font-bold flex items-center justify-center gap-1"
                    >
                      <PhoneIcon className="w-3 h-3" />
                      <span>Call</span>
                    </a>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      );
    }

    if (message.mediaUrl && ['image', 'video', 'audio', 'document'].includes(message.contentType)) {
      return (
        <div className="my-1">
          <ProtectedWhatsappMedia
            mediaUrl={message.mediaUrl}
            contentType={message.contentType}
            mimeType={message.mediaMimeType}
            filename={message.mediaFilename}
            fileSize={message.mediaSize}
            caption={message.mediaCaption || message.content}
            isOutbound={outbound}
            onOpenLightbox={onOpenLightbox}
            onOpenPdf={onOpenPdf}
          />
        </div>
      );
    }
    return null;
  };

  const renderReactionsBar = (outbound: boolean) => {
    if (groupedReactions.length === 0) return null;
    return (
      <div className={`flex flex-wrap gap-1 mt-1 ${outbound ? 'justify-end' : 'justify-start'}`}>
        {groupedReactions.map(r => (
          <button
            key={r.emoji}
            type="button"
            onClick={() => isWindowActive && onReact?.(message, r.emoji)}
            className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold border shadow-2xs flex items-center gap-0.5 ${
              r.byBusiness
                ? 'bg-rose-50 border-rose-300 text-[#881337]'
                : 'bg-white border-stone-200 text-stone-700'
            } ${isWindowActive ? 'cursor-pointer hover:scale-105 transition-transform' : ''}`}
          >
            <span>{r.emoji}</span>
            {r.count > 1 && <span className="text-[9px]">{r.count}</span>}
          </button>
        ))}
      </div>
    );
  };

  const renderActionButtons = (outbound: boolean) => {
    const canReact = !isInternalNote && Boolean(message.providerMessageId) && isWindowActive && Boolean(onReact);
    return (
      <div className={`relative flex items-center gap-1 shrink-0 ${outbound ? 'flex-row-reverse' : 'flex-row'}`}>
        {onReply && (
          <button
            type="button"
            onClick={() => onReply(message)}
            className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity p-1.5 rounded-full bg-white/90 hover:bg-white border border-stone-200 text-stone-500 hover:text-[#881337] cursor-pointer flex-shrink-0"
            title="Quote & Reply"
            aria-label="Reply to this message"
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 17 4 12 9 7" />
              <path d="M20 18v-2a4 4 0 0 0-4-4H4" />
            </svg>
          </button>
        )}

        {canReact && (
          <button
            type="button"
            onClick={() => setShowReactPicker(p => !p)}
            className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity p-1.5 rounded-full bg-white/90 hover:bg-white border border-stone-200 text-stone-500 hover:text-[#881337] cursor-pointer flex-shrink-0"
            title="React with emoji"
            aria-label="React to message"
          >
            <SmileIcon className="w-3.5 h-3.5" />
          </button>
        )}

        {showReactPicker && canReact && (
          <div
            className={`absolute bottom-9 z-30 bg-white border border-stone-200 rounded-full px-1.5 py-1 shadow-lg flex items-center gap-1 ${
              outbound ? 'right-0' : 'left-0'
            }`}
          >
            {QUICK_REACT_EMOJIS.map(em => (
              <button
                key={em}
                type="button"
                onClick={() => {
                  setShowReactPicker(false);
                  onReact?.(message, em);
                }}
                className="w-7 h-7 rounded-full hover:bg-stone-100 flex items-center justify-center text-sm cursor-pointer"
              >
                {em}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  const hasMediaAttachment = Boolean(
    message.mediaUrl && ['image', 'video', 'audio', 'document', 'location'].includes(message.contentType)
  );
  const trimmedContent = (message.content || '').trim();
  const isMediaPlaceholderText =
    hasMediaAttachment && /^\[(IMAGE|AUDIO|VIDEO|DOCUMENT|STICKER)(?::[^\]]+)?\]$/i.test(trimmedContent);

  const highlightRingClass = highlighted ? 'ring-2 ring-amber-400 bg-amber-100/40 rounded-2xl transition-all' : '';

  // 1. Internal Staff Note
  if (isInternalNote) {
    return (
      <div
        id={`wa-msg-${message._id}`}
        style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 76px' }}
        className="flex justify-center my-2 select-none w-full"
      >
        <div className="max-w-md w-full bg-amber-50/95 border border-amber-200 rounded-2xl p-3 text-xs shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-[10px] font-extrabold text-amber-900 uppercase gap-2">
            <span className="flex items-center gap-1">
              <LockIcon className="w-3 h-3 text-amber-700" />
              <span>Internal Staff Note &bull; {message.sentByAdminName || 'Staff'}</span>
            </span>
            <span className="text-amber-700 font-mono">
              {formatMessageTime(message.createdAt)}
            </span>
          </div>
          <p className="text-amber-950 font-medium whitespace-pre-wrap break-words leading-relaxed">
            {message.content}
          </p>
        </div>
      </div>
    );
  }

  // 2. Lifecycle Automation / Template Card
  if (isAutomation) {
    return (
      <div
        id={`wa-msg-${message._id}`}
        data-provider-id={message.providerMessageId || ''}
        style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 120px' }}
        className={`flex justify-center my-2 select-none w-full ${highlightRingClass}`}
      >
        <div className="max-w-md w-full bg-white border border-stone-200 rounded-2xl p-3.5 shadow-2xs space-y-2 text-xs">
          <div className="flex items-center justify-between pb-1.5 border-b border-stone-100 gap-1.5 min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] font-extrabold text-[#881337] uppercase tracking-wider truncate min-w-0">
              <BellIcon className="w-3.5 h-3.5 text-[#881337] shrink-0" />
              <span className="truncate">
                {message.messageType === 'payment_confirmation'
                  ? 'Confirmed Pass Delivery'
                  : message.messageType === 'invitation'
                  ? 'Personalized Invitation'
                  : message.messageType === 'reminder'
                  ? 'Pass Reminder'
                  : message.messageType === 'marketing_broadcast'
                  ? 'Broadcast Invitation'
                  : 'WhatsApp Notification'}
              </span>
            </div>
            <span className="text-[10px] font-mono text-stone-500 font-bold truncate shrink-0 max-w-[110px] sm:max-w-[150px]">
              {message.templateName}
            </span>
          </div>

          <p className="text-stone-800 text-[11px] font-medium whitespace-pre-wrap break-words leading-relaxed">
            {message.content || `Template dispatched: ${message.templateName}`}
          </p>

          {renderReactionsBar(false)}

          <div className="flex items-center justify-between pt-1 border-t border-stone-100 text-[10px] text-stone-500 font-mono">
            <span>{formatMessageTime(message.sentAt || message.createdAt)}</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onInspectMessage?.(message)}
                className={`font-semibold uppercase text-[9px] flex items-center gap-1 cursor-pointer hover:underline ${
                  message.status === 'READ'
                    ? 'text-sky-600'
                    : message.status === 'DELIVERED'
                    ? 'text-emerald-600'
                    : message.status === 'FAILED'
                    ? 'text-rose-600'
                    : 'text-stone-600'
                }`}
                title="View Meta delivery details"
              >
                <span>{message.status}</span>
                <InfoIcon className="w-3 h-3 opacity-70" />
              </button>
              {message.status === 'FAILED' && onRetry && (
                <button
                  type="button"
                  onClick={() => onRetry(message._id)}
                  className="px-1.5 py-0.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded font-bold text-[9px] cursor-pointer"
                >
                  Retry
                </button>
              )}
            </div>
          </div>
          {message.status === 'FAILED' && message.providerErrorMessage && (
            <p className="text-[10px] text-rose-700 bg-rose-50 px-2 py-1 rounded-lg font-medium">
              {message.providerErrorMessage}
            </p>
          )}
        </div>
      </div>
    );
  }

  // 3. Inbound Attendee Message (Left Aligned Crisp White Bubble)
  if (isInbound) {
    return (
      <div
        id={`wa-msg-${message._id}`}
        data-provider-id={message.providerMessageId || ''}
        style={{
          contentVisibility: 'auto',
          containIntrinsicSize: 'auto 84px',
          transform: swipeDx > 0 ? `translateX(${swipeDx}px)` : undefined
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className={`group flex items-end gap-1.5 max-w-[90%] sm:max-w-[75%] my-1.5 mr-auto min-w-0 transition-transform duration-100 ${highlightRingClass}`}
      >
        <div className="min-w-0 max-w-full">
          <div className="bg-white p-3 sm:p-3.5 rounded-2xl rounded-tl-xs shadow-2xs border border-stone-200/90 space-y-1 min-w-0 max-w-full">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-black text-[#881337] block">
                {customerName || 'Attendee'}
              </span>
            </div>
            {renderQuotedSnippet(false)}
            {renderMediaAttachment(false)}
            {message.content && message.contentType !== 'location' && message.contentType !== 'contacts' && !isMediaPlaceholderText && (
              <p className="text-[13px] text-stone-900 whitespace-pre-wrap break-words [overflow-wrap:anywhere] leading-relaxed font-medium">
                {message.content}
              </p>
            )}
            <span className="text-[9px] text-stone-400 block text-right font-mono mt-0.5">
              {formatMessageTime(message.receivedAt || message.createdAt)}
            </span>
          </div>
          {renderReactionsBar(false)}
        </div>
        {renderActionButtons(false)}
      </div>
    );
  }

  // 4. Outbound Operator Reply or Manual Template (Right Aligned Deep Maroon Bubble)
  return (
    <div
      id={`wa-msg-${message._id}`}
      data-provider-id={message.providerMessageId || ''}
      style={{
        contentVisibility: 'auto',
        containIntrinsicSize: 'auto 88px',
        transform: swipeDx > 0 ? `translateX(${swipeDx}px)` : undefined
      }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className={`group flex items-end justify-end gap-1.5 max-w-[90%] sm:max-w-[75%] my-1.5 ml-auto min-w-0 transition-transform duration-100 ${highlightRingClass}`}
    >
      {renderActionButtons(true)}
      <div className="min-w-0 max-w-full">
        <div className="bg-[#881337] text-white p-3 sm:p-3.5 rounded-2xl rounded-tr-xs shadow-xs space-y-1 min-w-0 max-w-full">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-extrabold text-rose-200 block truncate">
              {message.sentByAdminName || 'Staff Support'}
            </span>
            {isManualTemplate && (
              <span className="text-[9px] font-mono bg-white/15 px-1.5 py-0.2 rounded text-rose-100">
                Template
              </span>
            )}
          </div>
          {renderQuotedSnippet(true)}
          {renderMediaAttachment(true)}
          {message.content && message.contentType !== 'location' && !isMediaPlaceholderText && (
            <p className="text-[13px] whitespace-pre-wrap break-words [overflow-wrap:anywhere] leading-relaxed text-white font-medium">
              {message.content}
            </p>
          )}
          {message.status === 'FAILED' && (
            <div className="mt-1 pt-1 border-t border-rose-300/30 flex items-center justify-between gap-2 text-[10px] text-rose-100">
              <span className="truncate">{message.providerErrorMessage || 'Delivery failed'}</span>
              {onRetry && !message._id.startsWith('temp-') && (
                <button
                  type="button"
                  onClick={() => onRetry(message._id)}
                  className="px-2 py-0.5 rounded bg-white text-[#881337] font-bold text-[10px] shrink-0 cursor-pointer"
                >
                  Retry
                </button>
              )}
            </div>
          )}
          <button
            type="button"
            onClick={() => onInspectMessage?.(message)}
            className="w-full flex items-center justify-end gap-1 text-[9px] text-rose-200/80 hover:text-white font-mono mt-0.5 cursor-pointer"
            title="Inspect Meta delivery timeline"
          >
            <span>{formatMessageTime(message.sentAt || message.createdAt)}</span>
            <span className="ml-1">{renderDeliveryStatus()}</span>
          </button>
        </div>
        {renderReactionsBar(true)}
      </div>
    </div>
  );
});
MessageBubble.displayName = 'MessageBubble';
