'use client';

import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { usePathname } from 'next/navigation';

interface ManishVoiceContextType {
  isPlaying: boolean;
  audioError: boolean;
  togglePlayback: () => void;
  playVoice: (fromBeginning?: boolean) => void;
  pauseVoice: () => void;
}

const ManishVoiceContext = createContext<ManishVoiceContextType | null>(null);

// Slugs associated with the 25 Oct World Record mega event
const MEGA_EVENT_SLUGS = [
  'couple-seminar-25-october-2026',
  'prog-25oct-mega-seminar-2026'
];

// Helper to normalize paths
const cleanPath = (p: string | null): string => {
  if (!p) return '';
  return p.replace(/\/+$/, '') || '/';
};

// Check if a path is the mega event page
const isMegaEventRoute = (path: string | null): boolean => {
  if (!path) return false;
  const p = cleanPath(path);
  return MEGA_EVENT_SLUGS.some(
    (slug) => p === `/event/${slug}` || p.startsWith(`/event/${slug}/`)
  );
};

// Master flag: Temporarily disable Manish Vaghasiya greeting audio across all pages per user request
export const IS_MANISH_VOICE_DISABLED = true;

// Check if route is eligible for Manishji voice greeting
const isEligibleRoute = (path: string | null): boolean => {
  if (IS_MANISH_VOICE_DISABLED) return false;
  if (!path) return false;
  const p = cleanPath(path);
  return p === '/' || isMegaEventRoute(p);
};

export function ManishVoiceProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioError, setAudioError] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const hasAutoPlayedRef = useRef(false);
  const hasManuallyPausedRef = useRef(false);
  const isAttemptingPlayRef = useRef(false);
  const previousPathRef = useRef<string | null>(null);

  // Initialize persistent HTMLAudioElement once on client
  useEffect(() => {
    if (IS_MANISH_VOICE_DISABLED) return;
    if (typeof window === 'undefined') return;

    const audio = new Audio('/audio/manish_greeting.mp3');
    audio.preload = 'none';
    audioRef.current = audio;

    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    const handleEnded = () => {
      setIsPlaying(false);
      hasAutoPlayedRef.current = true;
    };
    const handleError = () => {
      setIsPlaying(false);
      if (audio.error) {
        setAudioError(true);
        setTimeout(() => setAudioError(false), 4000);
      }
    };

    // Keep session storage timestamp updated during home playback
    const handleTimeUpdate = () => {
      try {
        if (cleanPath(pathname) === '/' && !audio.paused) {
          sessionStorage.setItem('ekduje_home_audio_time', String(audio.currentTime));
          sessionStorage.setItem('ekduje_home_audio_ts', String(Date.now()));
        }
      } catch {
        // Safe fallback if sessionStorage is restricted
      }
    };

    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);
    audio.addEventListener('timeupdate', handleTimeUpdate);

    return () => {
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      if (!audio.paused) {
        audio.pause();
      }
    };
  }, [pathname]);

  // Universal interaction play trigger
  const tryPlay = useCallback((resetToBeginning = false) => {
    if (IS_MANISH_VOICE_DISABLED) return;
    const audio = audioRef.current;
    if (!audio) return;

    if (
      hasAutoPlayedRef.current ||
      hasManuallyPausedRef.current ||
      isAttemptingPlayRef.current
    ) {
      return;
    }

    if (resetToBeginning) {
      audio.currentTime = 0;
    }

    if (!audio.paused) {
      hasAutoPlayedRef.current = true;
      return;
    }

    isAttemptingPlayRef.current = true;
    const playPromise = audio.play();

    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          hasAutoPlayedRef.current = true;
          isAttemptingPlayRef.current = false;
        })
        .catch(() => {
          isAttemptingPlayRef.current = false;
          // Silently waits for next user touch or scroll interaction
        });
    }
  }, []);

  // Route change and navigation detection effect
  useEffect(() => {
    if (IS_MANISH_VOICE_DISABLED) return;
    const audio = audioRef.current;
    if (!audio) return;

    const currentPath = cleanPath(pathname);
    const prevPath = previousPathRef.current !== null ? cleanPath(previousPathRef.current) : null;

    // If navigating to an admin, checkout, or unrelated route, cleanly pause audio
    if (!isEligibleRoute(currentPath)) {
      if (!audio.paused) {
        audio.pause();
      }
      try {
        sessionStorage.removeItem('ekduje_home_audio_ts');
        sessionStorage.removeItem('ekduje_home_audio_time');
      } catch {}
      previousPathRef.current = currentPath;
      return;
    }

    // Scenario A: User navigates/redirects from ekdujekeliye.in ('/') to the mega event page
    if (prevPath === '/' && isMegaEventRoute(currentPath)) {
      // Audio CONTINUES PLAYING continuously without interruption!
      // Do NOT touch currentTime or pause.
      if (audio.paused && !hasManuallyPausedRef.current && hasAutoPlayedRef.current) {
        // If it was paused for any transient transition reason, resume it seamlessly
        audio.play().catch(() => {});
      }
    }

    // Scenario B: User visits the event slug link DIRECTLY (fresh page load on the event page)
    if (prevPath === null && isMegaEventRoute(currentPath)) {
      let isRecentRedirectFromHome = false;
      try {
        const storedTs = sessionStorage.getItem('ekduje_home_audio_ts');
        const storedTime = sessionStorage.getItem('ekduje_home_audio_time');
        if (storedTs && Date.now() - Number(storedTs) < 12000) {
          isRecentRedirectFromHome = true;
          if (storedTime) {
            audio.currentTime = Number(storedTime);
          }
        }
      } catch {}

      if (!isRecentRedirectFromHome) {
        // TRUE DIRECT VISIT (from WhatsApp / Instagram / new tab):
        // Audio MUST START FROM THE BEGINNING (0:00) on first interaction
        audio.currentTime = 0;
        hasAutoPlayedRef.current = false;
        hasManuallyPausedRef.current = false;
      }
    }

    // If returning back to home from the event page, audio also continues smoothly
    if (isMegaEventRoute(prevPath) && currentPath === '/') {
      if (audio.paused && !hasManuallyPausedRef.current && hasAutoPlayedRef.current) {
        audio.play().catch(() => {});
      }
    }

    previousPathRef.current = currentPath;
  }, [pathname]);

  // Setup interaction listeners for autoplay on scroll / touch / tap
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!isEligibleRoute(pathname)) return;

    const interactionEvents: (keyof WindowEventMap)[] = [
      'touchstart',
      'touchend',
      'touchmove',
      'pointerdown',
      'pointerup',
      'mousedown',
      'mouseup',
      'click',
      'keydown',
      'wheel',
      'scroll'
    ];

    const onInteraction = () => {
      if (hasAutoPlayedRef.current || hasManuallyPausedRef.current) {
        removeListeners();
        return;
      }
      tryPlay(false);
    };

    const removeListeners = () => {
      interactionEvents.forEach((evt) => {
        window.removeEventListener(evt, onInteraction, true);
        document.removeEventListener(evt, onInteraction, true);
      });
    };

    interactionEvents.forEach((evt) => {
      window.addEventListener(evt, onInteraction, { capture: true, passive: true });
      document.addEventListener(evt, onInteraction, { capture: true, passive: true });
    });

    // Attempt instant autoplay if permitted by browser environment
    tryPlay(false);

    return () => {
      removeListeners();
    };
  }, [pathname, tryPlay]);

  const togglePlayback = useCallback(() => {
    if (IS_MANISH_VOICE_DISABLED) return;
    const audio = audioRef.current;
    if (!audio) return;

    setAudioError(false);

    if (isPlaying) {
      hasManuallyPausedRef.current = true;
      audio.pause();
    } else {
      hasManuallyPausedRef.current = false;
      hasAutoPlayedRef.current = true;

      if (audio.ended) {
        audio.currentTime = 0;
      }

      audio
        .play()
        .catch(() => {
          setIsPlaying(false);
          setAudioError(true);
          setTimeout(() => setAudioError(false), 4000);
        });
    }
  }, [isPlaying]);

  const playVoice = useCallback((fromBeginning = false) => {
    if (IS_MANISH_VOICE_DISABLED) return;
    const audio = audioRef.current;
    if (!audio) return;

    if (fromBeginning) {
      audio.currentTime = 0;
    }

    hasManuallyPausedRef.current = false;
    hasAutoPlayedRef.current = true;

    audio
      .play()
      .catch(() => {
        setIsPlaying(false);
        setAudioError(true);
      });
  }, []);

  const pauseVoice = useCallback(() => {
    if (IS_MANISH_VOICE_DISABLED) return;
    const audio = audioRef.current;
    if (!audio) return;
    hasManuallyPausedRef.current = true;
    audio.pause();
  }, []);

  return (
    <ManishVoiceContext.Provider
      value={{
        isPlaying,
        audioError,
        togglePlayback,
        playVoice,
        pauseVoice
      }}
    >
      {children}
    </ManishVoiceContext.Provider>
  );
}

export function useManishVoice() {
  const context = useContext(ManishVoiceContext);
  if (!context) {
    throw new Error('useManishVoice must be used within a ManishVoiceProvider');
  }
  return context;
}
