'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Image from 'next/image';
import { PlusIcon } from '../Icons';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

export function PwaManager() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showBanner, setShowBanner] = useState(false);
  const [showIOSModal, setShowIOSModal] = useState(false);

  useEffect(() => {
    // 1. Check if running in standalone mode (already installed)
    const checkStandalone = () => {
      const isStandaloneMode =
        window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true ||
        document.referrer.includes('android-app://');
      setIsStandalone(isStandaloneMode);
      return isStandaloneMode;
    };

    const standalone = checkStandalone();
    if (standalone) return;

    // 2. Detect iOS
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIOSDevice = /iphone|ipad|ipod/.test(userAgent);
    setIsIOS(isIOSDevice);

    // 3. Register Service Worker
    if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
      window.addEventListener('load', () => {
        navigator.serviceWorker
          .register('/sw.js')
          .then((reg) => {
            // Check for updates
            reg.addEventListener('updatefound', () => {
              const newWorker = reg.installing;
              if (newWorker) {
                newWorker.addEventListener('statechange', () => {
                  if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                    // New version ready
                  }
                });
              }
            });
          })
          .catch((err) => {
            console.warn('EDKL ServiceWorker registration error:', err);
          });
      });
    }

    // 4. Listen for Chrome / Android beforeinstallprompt event
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      const promptEvent = e as BeforeInstallPromptEvent;
      setDeferredPrompt(promptEvent);

      // Check if user recently dismissed
      const dismissedUntil = localStorage.getItem('edkl_pwa_dismissed_until');
      if (!dismissedUntil || Date.now() > parseInt(dismissedUntil, 10)) {
        // Show after a pleasant delay
        const timer = setTimeout(() => {
          setShowBanner(true);
        }, 3000);
        return () => clearTimeout(timer);
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // 5. Handle successful app install
    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setShowBanner(false);
      setShowIOSModal(false);
      setIsStandalone(true);
    };

    window.addEventListener('appinstalled', handleAppInstalled);

    // 6. Listen for manual trigger from header/footer/menu
    const handleManualTrigger = () => {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then((choiceResult) => {
          if (choiceResult.outcome === 'accepted') {
            setDeferredPrompt(null);
            setShowBanner(false);
          }
        });
      } else if (isIOSDevice) {
        setShowIOSModal(true);
      } else {
        // Prompt already dismissed or in browser not supporting beforeinstallprompt
        setShowBanner(true);
      }
    };

    window.addEventListener('trigger-pwa-install', handleManualTrigger);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('trigger-pwa-install', handleManualTrigger);
    };
  }, [deferredPrompt]);

  const handleInstallClick = useCallback(async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choiceResult = await deferredPrompt.userChoice;
      if (choiceResult.outcome === 'accepted') {
        setDeferredPrompt(null);
        setShowBanner(false);
      }
    } else if (isIOS) {
      setShowBanner(false);
      setShowIOSModal(true);
    } else {
      setShowBanner(false);
    }
  }, [deferredPrompt, isIOS]);

  const handleDismiss = useCallback(() => {
    setShowBanner(false);
    // Suppress automatic banner for 5 days
    localStorage.setItem('edkl_pwa_dismissed_until', (Date.now() + 5 * 24 * 60 * 60 * 1000).toString());
  }, []);

  if (isStandalone) {
    return null;
  }

  return (
    <>
      {/* Floating Install Prompt Banner */}
      {showBanner && (
        <aside
          aria-label="Install Ek Duje Ke Liye Application"
          className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-md z-[100] animate-in fade-in slide-in-from-bottom-5 duration-300 pointer-events-auto"
        >
          <div className="bg-white/95 backdrop-blur-xl border border-rose-200/80 rounded-2xl p-4 shadow-2xl shadow-stone-900/15 ring-1 ring-stone-900/5">
            <div className="flex items-start gap-3.5">
              <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-stone-50 border border-rose-100 flex-shrink-0 shadow-xs">
                <Image
                  src="/icons/icon-192x192.png"
                  alt="Ek Duje Ke Liye App"
                  fill
                  sizes="48px"
                  className="object-contain p-1"
                />
              </div>

              <div className="flex-1 min-w-0 pr-6">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-black text-stone-900 leading-tight">Ek Duje Ke Liye</span>
                  <span className="text-[10px] font-bold uppercase tracking-wider bg-rose-100 text-rose-800 px-1.5 py-0.5 rounded">App</span>
                </div>
                <p className="text-xs text-stone-600 mt-0.5 leading-snug line-clamp-2">
                  {isIOS
                    ? 'Add to your iPhone Home Screen for instant offline access and digital passes.'
                    : 'Install official app on your device for fast access and instant digital passes.'}
                </p>

                <div className="flex items-center gap-2 mt-3">
                  <button
                    onClick={handleInstallClick}
                    type="button"
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white font-bold text-xs rounded-xl shadow-sm transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                    </svg>
                    <span>{isIOS ? 'How to Install' : 'Install App'}</span>
                  </button>

                  <button
                    onClick={handleDismiss}
                    type="button"
                    className="px-3 py-1.5 text-stone-500 hover:text-stone-800 font-semibold text-xs hover:bg-stone-100 rounded-xl transition-colors cursor-pointer"
                  >
                    Later
                  </button>
                </div>
              </div>

              {/* Close Button */}
              <button
                onClick={handleDismiss}
                aria-label="Dismiss install banner"
                className="absolute top-3 right-3 text-stone-400 hover:text-stone-700 p-1 rounded-lg hover:bg-stone-100 transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* iOS Installation Instruction Modal */}
      {showIOSModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Instructions to Install on iPhone and iPad"
          className="fixed inset-0 z-[120] bg-stone-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-4 animate-in fade-in duration-200"
        >
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-stone-200 text-stone-900 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-stone-100">
              <div className="flex items-center gap-2.5">
                <div className="relative w-9 h-9 rounded-xl overflow-hidden bg-rose-50 border border-rose-100">
                  <Image src="/icons/icon-192x192.png" alt="Ek Duje Ke Liye" fill sizes="36px" className="object-contain p-0.5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-stone-900 leading-tight">Install on iPhone / iPad</h3>
                  <p className="text-[11px] text-stone-500">Ek Duje Ke Liye App</p>
                </div>
              </div>
              <button
                onClick={() => setShowIOSModal(false)}
                className="text-stone-400 hover:text-stone-700 p-1.5 rounded-xl hover:bg-stone-100 transition-colors"
                aria-label="Close dialog"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <p className="text-xs text-stone-600 leading-relaxed">
              Safari on iOS lets you install Ek Duje Ke Liye directly to your home screen with the official logo:
            </p>

            <ol className="space-y-3 text-xs text-stone-800 font-medium">
              <li className="flex items-start gap-2.5 bg-stone-50 p-2.5 rounded-xl border border-stone-100">
                <span className="flex-shrink-0 w-5 h-5 rounded-full bg-rose-600 text-white font-bold text-[11px] flex items-center justify-center">1</span>
                <div>
                  Tap the <strong className="text-stone-900">Share</strong> icon at the bottom of Safari:
                  <div className="mt-1 inline-flex items-center gap-1.5 px-2 py-1 bg-white rounded-md border border-stone-200 text-[11px] text-stone-700 font-semibold">
                    <svg className="w-3.5 h-3.5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                    </svg>
                    <span>Share Button (⎋ / Box with Arrow)</span>
                  </div>
                </div>
              </li>

              <li className="flex items-start gap-2.5 bg-stone-50 p-2.5 rounded-xl border border-stone-100">
                <span className="flex-shrink-0 w-5 h-5 rounded-full bg-rose-600 text-white font-bold text-[11px] flex items-center justify-center">2</span>
                <div>
                  Scroll down the menu and choose:
                  <div className="mt-1 inline-flex items-center gap-1.5 px-2 py-1 bg-white rounded-md border border-stone-200 text-[11px] text-stone-700 font-semibold">
                    <PlusIcon className="w-3.5 h-3.5 text-stone-900" />
                    <span>Add to Home Screen</span>
                  </div>
                </div>
              </li>

              <li className="flex items-start gap-2.5 bg-stone-50 p-2.5 rounded-xl border border-stone-100">
                <span className="flex-shrink-0 w-5 h-5 rounded-full bg-rose-600 text-white font-bold text-[11px] flex items-center justify-center">3</span>
                <div>
                  Tap <strong className="text-stone-900 font-bold">Add</strong> at top right. The Ek Duje Ke Liye app will now appear on your home screen with the official logo!
                </div>
              </li>
            </ol>

            <button
              onClick={() => setShowIOSModal(false)}
              className="w-full py-2.5 bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs rounded-xl transition-colors cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
}
