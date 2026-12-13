/**
 * Service Worker for Ek Duje Ke Liye Progressive Web App (PWA)
 * Enables offline shell caching, instant loading, and installability on Chrome/Android/Desktop/iOS
 */

const CACHE_NAME = 'edkl-pwa-v5';

const PRECACHE_ASSETS = [
  '/',
  '/garuda',
  '/0703/garuda',
  '/sample_couple.png',
  '/manifest.webmanifest',
  '/manifest.json',
  '/scanner-manifest.json',
  '/logo.png',
  '/apple-touch-icon.png',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png',
  '/icons/icon-maskable-192x192.png',
  '/icons/icon-maskable-512x512.png',
  '/icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        PRECACHE_ASSETS.map((asset) => cache.add(asset))
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip cross-origin or non-GET requests
  if (request.method !== 'GET') {
    return;
  }

  // Bypass API calls and Next.js RSC prefetch requests (let network handle them directly without SW serialization overhead)
  if (url.pathname.startsWith('/api/') || url.searchParams.has('_rsc')) {
    return;
  }

  const navUrl = new URL(request.url);
  // Keep admin/internal panels network-only while allowing the offline gate scanner (/0703/garuda) to work offline
  const isOfflineScannerShell =
    navUrl.pathname === '/0703/garuda' ||
    navUrl.pathname.startsWith('/0703/garuda/') ||
    navUrl.pathname === '/garuda' ||
    navUrl.pathname.startsWith('/garuda/');
  const bypassNavigationCache =
    request.mode === 'navigate' &&
    !isOfflineScannerShell &&
    [
      '/pass',
      '/invitation',
      '/payment',
      '/login',
      '/dashboard',
      '/0703',
      '/1177',
      '/photo',
      '/gallery',
      '/track',
      '/free-pass',
      '/freeguest',
      '/vip-entry',
      '/book'
    ].some((prefix) => navUrl.pathname === prefix || navUrl.pathname.startsWith(`${prefix}/`));

  if (bypassNavigationCache) {
    return;
  }

  // Navigation requests (static/marketing HTML pages): Network first with generous timeout, never substituting '/' for other routes
  if (request.mode === 'navigate') {
    const networkWithTimeout = new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => reject(new Error('SW navigation timeout')), 8000);
      fetch(request)
        .then((res) => {
          clearTimeout(timeoutId);
          resolve(res);
        })
        .catch((err) => {
          clearTimeout(timeoutId);
          reject(err);
        });
    });

    event.respondWith(
      networkWithTimeout
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone));
          }
          return networkResponse;
        })
        .catch(async () => {
          const cachedResponse =
            (await caches.match(request, { ignoreSearch: isOfflineScannerShell })) ||
            (isOfflineScannerShell ? await caches.match(navUrl.pathname) : null);
          if (cachedResponse) {
            return cachedResponse;
          }
          if (navUrl.pathname === '/') {
            const rootCached = await caches.match('/');
            if (rootCached) {
              return rootCached;
            }
          }
          return new Response(
            '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Offline - Ek Duje Ke Liye</title><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="font-family:sans-serif;background:#FAF9F6;color:#1c1917;text-align:center;padding:40px 20px;"><h2>You are currently offline</h2><p>Please check your internet connection to continue browsing Ek Duje Ke Liye.</p></body></html>',
            {
              status: 503,
              headers: { 'Content-Type': 'text/html; charset=utf-8' }
            }
          );
        })
    );
    return;
  }

  // Static assets (images, fonts, styles, scripts, manifests): Stale-while-revalidate
  if (
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname.endsWith('.png') ||
    url.pathname.endsWith('.jpg') ||
    url.pathname.endsWith('.jpeg') ||
    url.pathname.endsWith('.svg') ||
    url.pathname.endsWith('.webp') ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.json') ||
    url.pathname.endsWith('.webmanifest')
  ) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        const fetchPromise = fetch(request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              const responseClone = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone));
            }
            return networkResponse;
          })
          .catch(() => null);

        return cachedResponse || fetchPromise;
      })
    );
    return;
  }

  // Default network with cache fallback
  event.respondWith(
    fetch(request).catch(() => caches.match(request))
  );
});
