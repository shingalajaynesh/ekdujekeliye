import React, { useEffect, useRef, useState } from 'react';
import { whatsappApi, MediaFetchError } from '@/services/admin/whatsappApi';
import {
  FileTextIcon,
  DownloadIcon,
  RefreshCwIcon,
  PlayIcon,
  PauseIcon,
  EyeIcon
} from '@/components/Icons';

// Media shown inside a chat bubble: voice notes and protected images, video and documents.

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

export const WhatsAppAudioPlayer: React.FC<{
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

export const ProtectedWhatsappMedia: React.FC<{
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
