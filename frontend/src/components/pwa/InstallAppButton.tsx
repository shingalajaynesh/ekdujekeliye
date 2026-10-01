'use client';

import React from 'react';

interface InstallAppButtonProps {
  className?: string;
  variant?: 'button' | 'link' | 'mobile-item';
  children?: React.ReactNode;
}

export function InstallAppButton({
  className = '',
  variant = 'button',
  children,
}: InstallAppButtonProps) {
  const triggerInstall = () => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('trigger-pwa-install'));
    }
  };

  if (variant === 'link') {
    return (
      <button
        type="button"
        onClick={triggerInstall}
        className={className || "hover:text-rose-600 transition-colors cursor-pointer text-left inline-flex items-center gap-1.5"}
      >
          <>
            <svg className="w-3.5 h-3.5 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            <span>Install App</span>
          </>
      </button>
    );
  }

  if (variant === 'mobile-item') {
    return (
      <button
        type="button"
        onClick={triggerInstall}
        className={className || "text-stone-800 hover:text-rose-600 py-1 font-bold flex items-center justify-between cursor-pointer w-full text-left"}
      >
        {children || (
          <>
            <span className="flex items-center gap-2">
              <svg className="w-4 h-4 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              <span>Install App</span>
            </span>
            <span className="text-[10px] bg-rose-100 text-rose-800 px-2 py-0.5 rounded-full font-bold">Fast &amp; Offline</span>
          </>
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={triggerInstall}
      className={className || "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs transition-colors cursor-pointer"}
    >
      {children || (
        <>
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
          <span>Install App</span>
        </>
      )}
    </button>
  );
}
