'use client';

import { API_BASE_URL } from '../config';
import { safeLocalStorage, safeSessionStorage } from './safeStorage';

/**
 * Returns true on Apple iOS / iPadOS devices (including desktop-mode iPad Safari).
 */
export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent || '') ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

/**
 * Returns true on mobile or tablet devices so desktop browsers never hijack
 * direct file downloads with an OS share sheet.
 */
export function isMobileOrTabletDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  if (isIosDevice()) return true;
  if (/Android|webOS|BlackBerry|IEMobile|Opera Mini|Mobile|Tablet/i.test(navigator.userAgent || '')) {
    return true;
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(pointer: coarse)').matches && window.innerWidth < 1024;
  }
  return false;
}

/**
 * Returns true inside WhatsApp, Instagram, Facebook, or Android WebView in-app browsers
 * where `<a download>` or pop-ups are commonly restricted.
 */
export function isInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /WhatsApp|FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|; wv\)/i.test(ua);
}

/**
 * Checks whether a URL belongs to the current frontend origin or configured backend API origin.
 * External CDNs (Cloudflare R2, Cloudinary) must never receive credentials or custom auth headers.
 */
export function isSameApiOrSiteOrigin(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/')) return true;
  if (API_BASE_URL && url.startsWith(API_BASE_URL)) return true;
  if (typeof window === 'undefined') return false;
  try {
    const resolved = new URL(url, window.location.origin);
    return resolved.origin === window.location.origin;
  } catch {
    return false;
  }
}

function getOptionalAuthHeaders(url: string): Record<string, string> {
  if (!isSameApiOrSiteOrigin(url)) return {};
  const token =
    safeLocalStorage.getItem('edkl_attendee_token') ||
    safeSessionStorage.getItem('edkl_attendee_token') ||
    safeLocalStorage.getItem('edkl_krishna_token') ||
    safeSessionStorage.getItem('edkl_krishna_token') ||
    safeLocalStorage.getItem('edkl_superadmin_token') ||
    safeSessionStorage.getItem('edkl_superadmin_token') ||
    safeLocalStorage.getItem('edkl_vidura_token') ||
    safeSessionStorage.getItem('edkl_vidura_token') ||
    safeLocalStorage.getItem('edkl_karna_token') ||
    safeSessionStorage.getItem('edkl_karna_token') ||
    safeLocalStorage.getItem('edkl_staff_token') ||
    safeSessionStorage.getItem('edkl_staff_token') ||
    safeSessionStorage.getItem('edkl_admin_token') ||
    safeLocalStorage.getItem('edkl_admin_token') ||
    safeSessionStorage.getItem('edkl_scanner_token') ||
    safeLocalStorage.getItem('edkl_scanner_token') ||
    safeSessionStorage.getItem('krishnaPassword') ||
    safeLocalStorage.getItem('krishnaPassword') ||
    safeSessionStorage.getItem('superAdminPassword') ||
    safeLocalStorage.getItem('superAdminPassword') ||
    safeSessionStorage.getItem('viduraPassword') ||
    safeLocalStorage.getItem('viduraPassword') ||
    safeSessionStorage.getItem('adminPassword') ||
    safeLocalStorage.getItem('adminPassword') ||
    safeSessionStorage.getItem('attendee_token') ||
    safeLocalStorage.getItem('attendee_token') ||
    '';
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/**
 * Fetches an image resource as a Blob safely across same-origin API routes and external CORS CDNs.
 * Never attaches `credentials: 'include'` to external wildcard-CORS CDNs like R2/Cloudinary.
 */
export async function fetchImageBlobCorsSafe(src: string): Promise<Blob> {
  if (src.startsWith('data:') || src.startsWith('blob:')) {
    const res = await fetch(src);
    if (!res.ok) throw new Error(`Local image read failed (${res.status})`);
    return res.blob();
  }

  const isMediaPresetRoute = src.includes('/api/media/') && src.includes('preset=');
  const isDynamicApi = (src.includes('/api/') && !isMediaPresetRoute) || src.includes('_edkl_cors=');
  const fetchCacheMode: RequestCache = isMediaPresetRoute ? 'default' : isDynamicApi ? 'no-store' : 'force-cache';

  const sameOrigin = isSameApiOrSiteOrigin(src);
  if (sameOrigin) {
    try {
      const headers = getOptionalAuthHeaders(src);
      const res = await fetch(src, {
        headers: Object.keys(headers).length ? headers : undefined,
        credentials: 'include',
        cache: fetchCacheMode
      });
      if (res.ok) {
        return await res.blob();
      }
    } catch {
      // Fall through to anonymous CORS fetch in case the same-origin route redirected to external R2/CDN
    }
  }

  const res = await fetch(src, {
    mode: 'cors',
    credentials: 'omit',
    cache: fetchCacheMode
  });
  if (!res.ok) {
    throw new Error(`CORS image fetch failed (${res.status})`);
  }
  return res.blob();
}

export interface LoadedCanvasImage {
  img: HTMLImageElement;
  cleanup: () => void;
}

/**
 * Loads an image safely for `<canvas>` rendering without triggering Chrome/Safari's cached non-CORS
 * `<img>` collision and without ever falling back to an untagged cross-origin image that taints canvas.
 */
export async function loadCorsSafeImageForCanvas(
  src: string,
  timeoutMs = 12000
): Promise<LoadedCanvasImage> {
  if (!src) {
    throw new Error('Empty image source');
  }

  // Path 1: Data / Blob URLs load directly without object URL wrapping
  if (src.startsWith('data:') || src.startsWith('blob:')) {
    const img = await decodeImageElement(src, false, timeoutMs);
    return { img, cleanup: () => {} };
  }

  // Fast path for static same-origin assets (/images/*, /frame_template.png, etc.): direct browser HTTP cache without blob cloning
  if (src.startsWith('/') && !src.startsWith('/api/') && !src.startsWith('/uploads/')) {
    try {
      const img = await decodeImageElement(src, false, timeoutMs);
      return { img, cleanup: () => {} };
    } catch {
      // Fall through to fetch path
    }
  }

  // Path 2: Fetch Blob with `cache: 'no-store'` + `objectURL` (immune to HTTP cache CORS mismatch)
  try {
    const blob = await fetchImageBlobCorsSafe(src);
    if (blob && blob.size > 0) {
      const objectUrl = URL.createObjectURL(blob);
      try {
        const img = await decodeImageElement(objectUrl, false, timeoutMs);
        return {
          img,
          cleanup: () => {
            try {
              URL.revokeObjectURL(objectUrl);
            } catch {}
          }
        };
      } catch (decodeErr) {
        try {
          URL.revokeObjectURL(objectUrl);
        } catch {}
        throw decodeErr;
      }
    }
  } catch {
    // Fall back to direct cache-busted anonymous CORS Image element below
  }

  // Path 3: Direct cache-busted anonymous CORS image element (never strips crossOrigin)
  const sep = src.includes('?') ? '&' : '?';
  const bustedSrc = `${src}${sep}_edkl_cors=${Date.now()}`;
  const img = await decodeImageElement(bustedSrc, true, timeoutMs);
  return { img, cleanup: () => {} };
}

function decodeImageElement(
  src: string,
  useCrossOriginAnonymous: boolean,
  timeoutMs: number
): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (useCrossOriginAnonymous && /^https?:\/\//i.test(src)) {
      img.crossOrigin = 'anonymous';
    }
    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error('Image decode timed out'));
    }, timeoutMs);

    img.onload = async () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (typeof img.decode === 'function') {
        try {
          await img.decode();
        } catch {
          // Image already loaded; ignore occasional Safari decode() rejection on cached bitmaps
        }
      }
      resolve(img);
    };

    img.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      reject(new Error('Image load failed'));
    };

    img.src = src;
  });
}

/**
 * Converts a Blob into a persistent `data:` URL that survives iOS / WhatsApp press-and-hold saves.
 */
export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string' && reader.result) {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read blob as data URL'));
      }
    };
    reader.onerror = () => reject(new Error('FileReader failed'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Exports a `<canvas>` reliably as both a Blob and a persistent Data URL.
 */
export async function canvasToImageData(
  canvas: HTMLCanvasElement,
  mimeType: 'image/png' | 'image/jpeg' = 'image/png',
  quality = 0.94
): Promise<{ blob: Blob; dataUrl: string }> {
  const dataUrl = canvas.toDataURL(mimeType, quality);

  const blob = await new Promise<Blob | null>((resolve) => {
    try {
      canvas.toBlob((b) => resolve(b), mimeType, quality);
    } catch {
      resolve(null);
    }
  });

  if (blob) {
    return { blob, dataUrl };
  }

  // Fallback decode from dataUrl if canvas.toBlob is unavailable
  const fetched = await fetch(dataUrl);
  const fallbackBlob = await fetched.blob();
  return { blob: fallbackBlob, dataUrl };
}

/**
 * Triggers a direct `<a download>` in Desktop & standard Mobile browsers cleanly without opening
 * blank tabs or failing silently before the file stream finishes reading the ObjectURL.
 */
export function triggerAnchorDownload(hrefOrBlob: string | Blob, fileName: string): boolean {
  if (typeof document === 'undefined') return false;
  let url = '';
  let createdObjectUrl = false;

  if (hrefOrBlob instanceof Blob) {
    url = URL.createObjectURL(hrefOrBlob);
    createdObjectUrl = true;
  } else if (hrefOrBlob.startsWith('data:')) {
    try {
      const [header, dataPart] = hrefOrBlob.split(',');
      const mimeMatch = header.match(/data:([^;]+)/);
      const mime = mimeMatch ? mimeMatch[1] : 'image/png';
      const byteString = atob(dataPart);
      const bytes = new Uint8Array(byteString.length);
      for (let i = 0; i < byteString.length; i++) {
        bytes[i] = byteString.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: mime });
      url = URL.createObjectURL(blob);
      createdObjectUrl = true;
    } catch {
      url = hrefOrBlob;
    }
  } else {
    url = hrefOrBlob;
  }

  if (!url) return false;

  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.rel = 'noopener noreferrer';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    window.setTimeout(() => {
      try {
        document.body.removeChild(link);
      } catch {}
      if (createdObjectUrl) {
        try {
          URL.revokeObjectURL(url);
        } catch {}
      }
    }, 60000);
    return true;
  } catch {
    if (createdObjectUrl) {
      try {
        URL.revokeObjectURL(url);
      } catch {}
    }
    return false;
  }
}

/**
 * Converts a `data:` or `blob:` URL into a File object synchronously usable from a share button tap.
 */
export async function urlToShareFile(
  url: string,
  fileName: string,
  fallbackMime = 'image/png'
): Promise<File | null> {
  if (!url || typeof File === 'undefined') return null;
  try {
    const blob = await fetchImageBlobCorsSafe(url);
    return new File([blob], fileName, { type: blob.type || fallbackMime });
  } catch {
    return null;
  }
}

/**
 * Checks whether the current browser supports Web Share Level 2 file sharing.
 */
export function canShareImageFile(file: File | null): boolean {
  if (!file || typeof navigator === 'undefined') return false;
  try {
    return typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

/**
 * Invokes native mobile share sheet for an image File (e.g. Save to iPhone Photos / Share to WhatsApp).
 * Should be invoked synchronously inside a direct button tap or immediately in a user gesture.
 */
export async function shareImageFileNative(
  file: File,
  title: string,
  text: string
): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (!canShareImageFile(file) || typeof navigator.share !== 'function') {
    return 'unsupported';
  }
  try {
    await navigator.share({
      files: [file],
      title,
      text
    });
    return 'shared';
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return 'cancelled';
    }
    return 'unsupported';
  }
}
