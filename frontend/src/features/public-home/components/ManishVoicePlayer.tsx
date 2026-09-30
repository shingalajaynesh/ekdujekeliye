'use client';

import React, { useState, useRef, useEffect } from 'react';
import { PlayIcon, PauseIcon, Volume2Icon } from '../../../components/Icons';

export function ManishVoicePlayer() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, []);

  const togglePlayback = () => {
    if (isPlaying) {
      if (audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
      }
      setIsPlaying(false);
      return;
    }

    setAudioError(false);

    // Strictly real voice playback (NO AI / synthetic speech)
    if (!audioRef.current) {
      const audio = new Audio('/audio/manish_greeting.mp3');
      audio.onended = () => setIsPlaying(false);
      audio.onerror = () => {
        setIsPlaying(false);
        setAudioError(true);
        setTimeout(() => setAudioError(false), 4000);
      };
      audioRef.current = audio;
    }

    audioRef.current
      .play()
      .then(() => {
        setIsPlaying(true);
      })
      .catch(() => {
        setIsPlaying(false);
        setAudioError(true);
        setTimeout(() => setAudioError(false), 4000);
      });
  };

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
