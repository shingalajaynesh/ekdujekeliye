'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { PlayIcon, PauseIcon, Volume2Icon } from '../../../components/Icons';

export function ManishVoicePlayer() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const [needsClickPrompt, setNeedsClickPrompt] = useState(false);
  const [isScrolledPastHero, setIsScrolledPastHero] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const hasAutoPlayedRef = useRef(false);
  const hasManuallyPausedRef = useRef(false);
  const isAttemptingPlayRef = useRef(false);

  useEffect(() => {
    // Initialize & preload audio immediately so it's buffered for instant playback
    const audio = audioRef.current || new Audio('/audio/manish_greeting.mp3');
    audio.preload = 'auto';
    audio.load();
    audioRef.current = audio;

    const handlePlay = () => {
      setIsPlaying(true);
      setNeedsClickPrompt(false);
    };

    const handlePause = () => {
      setIsPlaying(false);
    };

    const handleEnded = () => {
      setIsPlaying(false);
      hasAutoPlayedRef.current = true;
      setNeedsClickPrompt(false);
    };

    const handleError = () => {
      setIsPlaying(false);
      if (audio.error) {
        setAudioError(true);
        setTimeout(() => setAudioError(false), 4000);
      }
    };

    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);

    // Track scroll position to show floating mini-player when scrolled past Hero
    const handleScrollTracking = () => {
      setIsScrolledPastHero(window.scrollY > 280);
    };
    window.addEventListener('scroll', handleScrollTracking, { passive: true });
    handleScrollTracking();

    // Universal interaction events to trigger playback on ANY device (Desktop, Tablet, Mobile)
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

    const removeInteractionListeners = () => {
      interactionEvents.forEach((evt) => {
        window.removeEventListener(evt, onUniversalInteraction, true);
        document.removeEventListener(evt, onUniversalInteraction, true);
      });
    };

    const tryPlay = () => {
      if (
        hasAutoPlayedRef.current ||
        hasManuallyPausedRef.current ||
        isAttemptingPlayRef.current
      ) {
        return;
      }

      if (!audio.paused) {
        hasAutoPlayedRef.current = true;
        setNeedsClickPrompt(false);
        removeInteractionListeners();
        return;
      }

      isAttemptingPlayRef.current = true;
      const playPromise = audio.play();

      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            hasAutoPlayedRef.current = true;
            isAttemptingPlayRef.current = false;
            setNeedsClickPrompt(false);
            removeInteractionListeners();
          })
          .catch(() => {
            isAttemptingPlayRef.current = false;
            // On desktop Chrome, pure mouse wheel scroll without prior click triggers NotAllowedError.
            // Prompt the desktop user with a floating one-click trigger.
            if (!hasAutoPlayedRef.current && !hasManuallyPausedRef.current) {
              setNeedsClickPrompt(true);
            }
          });
      }
    };

    function onUniversalInteraction() {
      if (hasAutoPlayedRef.current || hasManuallyPausedRef.current) {
        removeInteractionListeners();
        return;
      }
      tryPlay();
    }

    // Attach listeners with capture on both window and document for full event interception
    interactionEvents.forEach((evt) => {
      window.addEventListener(evt, onUniversalInteraction, { capture: true, passive: true });
      document.addEventListener(evt, onUniversalInteraction, { capture: true, passive: true });
    });

    // Attempt instant autoplay upon landing (if browser policy / MEI allows)
    tryPlay();

    return () => {
      removeInteractionListeners();
      window.removeEventListener('scroll', handleScrollTracking);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
      if (!audio.paused) {
        audio.pause();
      }
    };
  }, []);

  const togglePlayback = useCallback(() => {
    let audio = audioRef.current;
    if (!audio && typeof window !== 'undefined') {
      audio = new Audio('/audio/manish_greeting.mp3');
      audio.preload = 'auto';
      audio.load();
      audioRef.current = audio;
    }
    if (!audio) return;

    setAudioError(false);
    setNeedsClickPrompt(false);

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

  return (
    <>
      {/* 1. Primary In-Hero Voice Player Capsule */}
      <div className="relative inline-flex flex-col items-center sm:items-start max-w-full">
        <button
          type="button"
          onClick={togglePlayback}
          aria-label={isPlaying ? 'Pause voice message' : 'Listen to authentic message from Mr. Manish Vaghasiya'}
          className="group inline-flex items-center gap-3 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-full bg-white/95 hover:bg-stone-50 border border-stone-200/90 hover:border-rose-300 shadow-xs hover:shadow-md transition-all cursor-pointer text-left max-w-full"
        >
          <div
            className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-105 ${
              isPlaying ? 'bg-amber-600 text-white shadow-sm' : 'bg-rose-600 text-white shadow-xs'
            }`}
          >
            {isPlaying ? (
              <PauseIcon className="w-3.5 h-3.5" />
            ) : (
              <PlayIcon className="w-3.5 h-3.5 ml-0.5" />
            )}
          </div>

          <div className="flex flex-col min-w-0 pr-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-stone-900 group-hover:text-rose-700 transition-colors truncate">
                સાંભળો મનીષજી નો સંદેશ
              </span>
              {isPlaying ? (
                <span className="flex items-end gap-0.5 h-3 flex-shrink-0">
                  <span className="w-0.5 bg-rose-600 h-2 animate-bounce" />
                  <span className="w-0.5 bg-rose-600 h-3 animate-bounce [animation-delay:0.15s]" />
                  <span className="w-0.5 bg-rose-600 h-1.5 animate-bounce [animation-delay:0.3s]" />
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200/60 px-1.5 py-0.2 rounded-md uppercase tracking-wider flex-shrink-0">
                  <Volume2Icon className="w-2.5 h-2.5" />
                  Real Audio
                </span>
              )}
            </div>
            <span className="text-[11px] text-stone-500 font-medium truncate max-w-[200px] sm:max-w-xs">
              “કેમ છો મારા દોસ્તો, હું મનીષ વાઘાસિયા...”
            </span>
          </div>
        </button>

        {/* Gentle feedback when user clicks and the audio file is still waiting to be uploaded */}
        {audioError && (
          <div className="absolute top-full mt-2 left-0 right-0 sm:right-auto z-20 px-3 py-1.5 rounded-xl bg-stone-900 text-white text-[11px] font-medium shadow-lg animate-fade-in text-center sm:text-left whitespace-nowrap">
            <span>મનીષ વાઘાસિયાનો અસલ ઓડિયો ટૂંક સમયમાં અપલોડ થશે (/audio/manish_greeting.mp3)</span>
          </div>
        )}
      </div>

      {/* 2. Floating Persistent Controller & Desktop One-Click Trigger */}
      <div
        className={`fixed z-50 transition-all duration-300 transform ${
          // Mobile: sits safely above StickyBottomBar (bottom-20). Desktop: bottom-6 right-6
          'bottom-20 right-3.5 sm:bottom-6 sm:right-6'
        } ${
          (isPlaying && isScrolledPastHero) || needsClickPrompt
            ? 'translate-y-0 opacity-100 pointer-events-auto scale-100'
            : 'translate-y-10 opacity-0 pointer-events-none scale-95'
        }`}
      >
        {needsClickPrompt && !isPlaying ? (
          /* Desktop Scroll Prompt: Informs desktop users that 1 click anywhere will play Manishji's message */
          <button
            type="button"
            onClick={togglePlayback}
            className="group flex items-center gap-3 px-4 py-2.5 rounded-full bg-stone-900/95 hover:bg-stone-900 text-white shadow-2xl border border-rose-500/40 backdrop-blur-xl cursor-pointer transition-all hover:scale-105 active:scale-95"
          >
            <div className="w-8 h-8 rounded-full bg-rose-600 text-white flex items-center justify-center flex-shrink-0 shadow-md">
              <PlayIcon className="w-4 h-4 ml-0.5" />
            </div>
            <div className="flex flex-col text-left pr-1">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-black text-white">સાંભળો મનીષજી નો સંદેશ</span>
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
              </div>
              <span className="text-[10px] text-stone-300 font-medium">
                Click anywhere to play Manishji's voice
              </span>
            </div>
          </button>
        ) : isPlaying && isScrolledPastHero ? (
          /* Floating Mini-Player: Allows pausing or resuming while reading downstream sections */
          <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-full bg-white/95 hover:bg-white text-stone-900 shadow-2xl border border-stone-200/90 backdrop-blur-xl transition-all">
            <button
              type="button"
              onClick={togglePlayback}
              aria-label="Pause voice message"
              className="w-8 h-8 rounded-full bg-amber-600 text-white flex items-center justify-center shadow-xs hover:scale-105 active:scale-95 transition-transform cursor-pointer flex-shrink-0"
            >
              <PauseIcon className="w-3.5 h-3.5" />
            </button>
            <div className="flex flex-col text-left pr-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-stone-900 truncate">મનીષજી નો સંદેશ</span>
                <span className="flex items-end gap-0.5 h-2.5 flex-shrink-0">
                  <span className="w-0.5 bg-rose-600 h-2 animate-bounce" />
                  <span className="w-0.5 bg-rose-600 h-2.5 animate-bounce [animation-delay:0.15s]" />
                  <span className="w-0.5 bg-rose-600 h-1.5 animate-bounce [animation-delay:0.3s]" />
                </span>
              </div>
              <span className="text-[10px] text-stone-500 font-medium truncate max-w-[150px]">
                Mr. Manish Vaghasiya
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                if (audioRef.current) audioRef.current.pause();
                hasManuallyPausedRef.current = true;
                setIsPlaying(false);
              }}
              title="Close Player"
              className="ml-0.5 text-stone-400 hover:text-stone-700 p-1 text-xs cursor-pointer"
            >
              ✕
            </button>
          </div>
        ) : null}
      </div>
    </>
  );
}
