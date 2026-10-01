'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { PlayIcon, PauseIcon, Volume2Icon } from '../../../components/Icons';

export function ManishVoicePlayer() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const hasAutoPlayedRef = useRef(false);
  const hasManuallyPausedRef = useRef(false);
  const isAttemptingPlayRef = useRef(false);

  useEffect(() => {
    // Strictly real voice playback (NO AI / synthetic speech)
    const audio = audioRef.current || new Audio('/audio/manish_greeting.mp3');
    audio.preload = 'auto';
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

    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);

    // Window interaction events to trigger playback on landing page touch or scroll
    const interactionEvents: (keyof WindowEventMap)[] = [
      'touchstart',
      'touchend',
      'touchmove',
      'scroll',
      'wheel',
      'pointerdown',
      'click',
      'keydown'
    ];

    const removeInteractionListeners = () => {
      interactionEvents.forEach((evt) => {
        window.removeEventListener(evt, onFirstInteraction, true);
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
            removeInteractionListeners();
          })
          .catch(() => {
            isAttemptingPlayRef.current = false;
            // Browser autoplay policy prevented playback; will retry on first touch/scroll
          });
      }
    };

    function onFirstInteraction() {
      if (hasAutoPlayedRef.current || hasManuallyPausedRef.current) {
        removeInteractionListeners();
        return;
      }
      tryPlay();
    }

    // Attach listeners with capture & passive to respond instantaneously to touch or scroll
    interactionEvents.forEach((evt) => {
      window.addEventListener(evt, onFirstInteraction, { capture: true, passive: true });
    });

    // Also attempt autoplay immediately upon landing (if browser allows it)
    tryPlay();

    return () => {
      removeInteractionListeners();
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
      audioRef.current = audio;
    }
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

  return (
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
  );
}
