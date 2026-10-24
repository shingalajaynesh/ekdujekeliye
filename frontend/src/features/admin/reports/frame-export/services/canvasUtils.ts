import { API_BASE_URL } from '../../../../../config';
import { getOptimizedPhotoUrl as getPresetPhotoUrl, MediaPreset } from '../../../../../utils/mediaPresets';
import { safeSessionStorage, safeLocalStorage } from '../../../../../utils/safeStorage';

export const matchCplToken = (inquiryId: string, searchToken: string, isBulk: boolean): boolean => {
  const id = inquiryId.trim().toUpperCase();
  const token = searchToken.trim().toUpperCase();

  if (id === token) return true;

  if (
    token.startsWith('CPL-') ||
    token.startsWith('IP-') ||
    token.includes('-IP-') ||
    /^EK\d+-(IP-)?\d+$/i.test(token)
  ) {
    return id === token;
  }

  if (/^\d+$/.test(token)) {
    return id.endsWith(`-${token}`) || id.endsWith(token);
  }

  if (isBulk) return false;

  return id.includes(token);
};

export const resolvePhotoUrl = (photoPath: string): string => {
  if (!photoPath) return '';
  if (
    photoPath.startsWith('data:') ||
    photoPath.startsWith('http://') ||
    photoPath.startsWith('https://') ||
    photoPath.startsWith('/sample_couple.png') ||
    photoPath.startsWith('/logo.png') ||
    photoPath.startsWith('/frame_template.png') ||
    photoPath.startsWith('/card_template.png')
  ) {
    return photoPath;
  }
  return `${API_BASE_URL}${photoPath.startsWith('/') ? photoPath : `/${photoPath}`}`;
};

export const getOptimizedPhotoUrl = (
  url: string,
  presetOrWidth?: MediaPreset | number,
  height?: number
): string => {
  if (!url) return '';
  let full = resolvePhotoUrl(url);
  let preset: MediaPreset = 'thumbnail';
  if (
    typeof presetOrWidth === 'string' &&
    (presetOrWidth === 'thumbnail' || presetOrWidth === 'normal' || presetOrWidth === 'large')
  ) {
    preset = presetOrWidth;
  } else if (typeof presetOrWidth === 'number') {
    if (presetOrWidth >= 1000) preset = 'large';
    else if (presetOrWidth >= 500) preset = 'normal';
    else preset = 'thumbnail';
  }

  if (full.includes('/couple-photo?') || full.includes('/preview?')) {
    const targetPreset = preset === 'large' ? 'large' : preset === 'normal' ? 'normal' : 'thumb';
    full = full.replace(/preset=(normal|large|thumb|thumbnail)/, `preset=${targetPreset}`);
  }

  return getPresetPhotoUrl(full, preset);
};

export const CANONICAL_25OCT_TIERS = [
  {
    id: 'zone-forever-love',
    name: 'Forever Love',
    price: 4999,
    badge: '👑 VVIP Front Row',
    hasPhotoFrame: true,
    accentColor: 'from-purple-600 to-indigo-600',
    borderClass: 'border-purple-300 bg-purple-50/80 text-purple-900'
  },
  {
    id: 'zone-beloved',
    name: 'Beloved',
    price: 3499,
    badge: '★ Prime Executive',
    hasPhotoFrame: true,
    accentColor: 'from-blue-600 to-cyan-600',
    borderClass: 'border-blue-300 bg-blue-50/80 text-blue-900'
  },
  {
    id: 'zone-pure-love',
    name: 'Pure Love',
    price: 2999,
    badge: '♥ Center Heart',
    hasPhotoFrame: true,
    accentColor: 'from-rose-600 to-pink-600',
    borderClass: 'border-rose-300 bg-rose-50/80 text-rose-900'
  },
  {
    id: 'zone-warm-hug',
    name: 'Warm Hug',
    price: 1499,
    badge: 'Classic Couple',
    hasPhotoFrame: false,
    accentColor: 'from-amber-600 to-orange-600',
    borderClass: 'border-amber-300 bg-amber-50/80 text-amber-900'
  },
  {
    id: 'zone-heartbeat',
    name: 'Heartbeat',
    price: 999,
    badge: 'World Record Pass',
    hasPhotoFrame: false,
    accentColor: 'from-slate-600 to-slate-800',
    borderClass: 'border-slate-300 bg-slate-50/80 text-slate-800'
  },
  {
    id: 'zone-vvip-guest',
    name: 'Special VVIP Guest (સ્પેશિયલ VVIP ગેસ્ટ)',
    price: 0,
    badge: '👑 Special VVIP Guest',
    hasPhotoFrame: true,
    accentColor: 'from-amber-600 to-rose-600',
    borderClass: 'border-amber-300 bg-amber-50/90 text-amber-950'
  }
];

export const normalizeTierKey = (zoneId?: string, zoneName?: string): string => {
  const combined = `${zoneId || ''} ${zoneName || ''}`.toLowerCase();
  if (combined.includes('forever')) return 'zone-forever-love';
  if (combined.includes('beloved')) return 'zone-beloved';
  if (combined.includes('pure')) return 'zone-pure-love';
  if (combined.includes('warm')) return 'zone-warm-hug';
  if (combined.includes('heartbeat') || combined.includes('હાર્ટબીટ')) return 'zone-heartbeat';
  if (combined.includes('vvip') || combined.includes('સ્પેશિયલ')) return 'zone-vvip-guest';
  if (zoneId) return zoneId.trim().toLowerCase();
  if (zoneName) return zoneName.trim().toLowerCase().replace(/\s+/g, '-');
  return 'general';
};

export const isPhotoFrameTier = (zoneId?: string, zoneName?: string): boolean => {
  const key = normalizeTierKey(zoneId, zoneName);
  return (
    key === 'zone-forever-love' ||
    key === 'zone-beloved' ||
    key === 'zone-pure-love' ||
    key === 'zone-vvip-guest'
  );
};

export const getTierDisplayInfo = (sub: { zoneId?: string; zoneName?: string; zonePrice?: number }) => {
  const key = normalizeTierKey(sub.zoneId, sub.zoneName);
  const matched = CANONICAL_25OCT_TIERS.find((t) => t.id === key);
  if (matched) {
    return {
      id: matched.id,
      name: matched.name,
      price: sub.zonePrice || matched.price,
      badge: matched.badge,
      hasPhotoFrame: matched.hasPhotoFrame,
      borderClass: matched.borderClass
    };
  }

  const name = sub.zoneName || 'General';
  const hasFrame = isPhotoFrameTier(sub.zoneId, sub.zoneName);
  return {
    id: key,
    name,
    price: sub.zonePrice,
    badge: hasFrame ? 'Frame Included' : 'Standard',
    hasPhotoFrame: hasFrame,
    borderClass: hasFrame
      ? 'border-rose-300 bg-rose-50/80 text-rose-900'
      : 'border-slate-300 bg-slate-50 text-slate-700'
  };
};

const imageMemoryCache = new Map<string, HTMLImageElement>();

export const clearFrameImageMemoryCache = () => {
  imageMemoryCache.clear();
};

export const getCachedImage = (src: string): HTMLImageElement | undefined => {
  return imageMemoryCache.get(src);
};

export const setCachedImage = (src: string, img: HTMLImageElement) => {
  imageMemoryCache.set(src, img);
};

export const loadSafeCanvasImage = async (
  src: string,
  timeoutMs: number = 8000
): Promise<HTMLImageElement | null> => {
  if (!src) return null;
  if (imageMemoryCache.has(src)) {
    return imageMemoryCache.get(src)!;
  }

  let safeSrc = src;
  if (
    typeof window !== 'undefined' &&
    window.location.protocol === 'https:' &&
    safeSrc.startsWith('http://')
  ) {
    safeSrc = safeSrc.replace('http://', 'https://');
  }

  // Method 1: Fetch as same-origin Blob
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const isInternalApi = safeSrc.startsWith('/') || safeSrc.includes('/api/');
    const headers: Record<string, string> = {};
    let credentialsMode: RequestCredentials = 'omit';

    if (isInternalApi && typeof window !== 'undefined') {
      credentialsMode = 'include';
      const activeAuth =
        safeSessionStorage.getItem('edkl_krishna_token') ||
        safeLocalStorage.getItem('edkl_krishna_token') ||
        safeSessionStorage.getItem('edkl_vidura_token') ||
        safeLocalStorage.getItem('edkl_vidura_token') ||
        safeSessionStorage.getItem('edkl_karna_token') ||
        safeLocalStorage.getItem('edkl_karna_token') ||
        safeSessionStorage.getItem('krishnaPassword') ||
        safeLocalStorage.getItem('krishnaPassword') ||
        safeSessionStorage.getItem('superAdminPassword') ||
        safeLocalStorage.getItem('superAdminPassword') ||
        safeSessionStorage.getItem('adminPassword') ||
        safeLocalStorage.getItem('adminPassword') ||
        safeSessionStorage.getItem('edkl_staff_token') ||
        safeLocalStorage.getItem('edkl_staff_token') ||
        '';
      if (activeAuth) {
        headers['Authorization'] = activeAuth.startsWith('Bearer ') ? activeAuth : `Bearer ${activeAuth}`;
      }
    }

    const res = await fetch(safeSrc, {
      mode: 'cors',
      credentials: credentialsMode,
      headers,
      signal: controller.signal
    });
    clearTimeout(timer);

    if (res.ok) {
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const img = new Image();
      const loadedImg = await new Promise<HTMLImageElement | null>((resolve) => {
        img.onload = () => resolve(img);
        img.onerror = () => {
          URL.revokeObjectURL(blobUrl);
          resolve(null);
        };
        img.src = blobUrl;
      });

      if (loadedImg) {
        imageMemoryCache.set(src, loadedImg);
        return loadedImg;
      }
    }
  } catch {
    // Fall back to Method 2
  }

  // Method 2: Direct Image with anonymous crossOrigin
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const loaded = await new Promise<HTMLImageElement | null>((resolve) => {
      const timer = setTimeout(() => resolve(null), timeoutMs);
      img.onload = () => {
        clearTimeout(timer);
        resolve(img);
      };
      img.onerror = () => {
        clearTimeout(timer);
        resolve(null);
      };
      img.src = safeSrc;
    });

    if (loaded) {
      imageMemoryCache.set(src, loaded);
      return loaded;
    }
  } catch {
    // Do not load without crossOrigin as it taints export canvases
  }

  return null;
};

export const getCanvasBlob = async (canvas: HTMLCanvasElement): Promise<Blob | null> => {
  try {
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), 'image/png');
    });
    if (blob) return blob;
  } catch (e) {
    console.warn('canvas.toBlob failed, falling back to toDataURL binary conversion', e);
  }
  try {
    const dataUrl = canvas.toDataURL('image/png');
    const binStr = atob(dataUrl.split(',')[1]);
    const len = binStr.length;
    const arr = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      arr[i] = binStr.charCodeAt(i);
    }
    return new Blob([arr], { type: 'image/png' });
  } catch (e2) {
    console.error('Canvas export failed completely:', e2);
    return null;
  }
};

export const triggerBlobDownload = (blob: Blob, filename: string): string => {
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.style.display = 'none';
  a.href = blobUrl;
  a.download = filename;
  a.setAttribute('download', filename);
  document.body.appendChild(a);

  try {
    a.click();
  } catch {
    try {
      const evt = new MouseEvent('click', { bubbles: true, cancelable: true, view: window });
      a.dispatchEvent(evt);
    } catch {}
  }

  setTimeout(() => {
    try {
      if (document.body.contains(a)) {
        document.body.removeChild(a);
      }
    } catch {}
  }, 10000);

  return blobUrl;
};

export async function asyncPool<T, R>(
  poolLimit: number,
  items: T[],
  iteratorFn: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const ret: Promise<R>[] = [];
  const executing: Promise<any>[] = [];
  for (let i = 0; i < items.length; i++) {
    const p = Promise.resolve().then(() => iteratorFn(items[i], i));
    ret.push(p);
    if (poolLimit <= items.length) {
      const e: Promise<any> = p.then(() => executing.splice(executing.indexOf(e), 1));
      executing.push(e);
      if (executing.length >= poolLimit) {
        await Promise.race(executing);
      }
    }
  }
  return Promise.all(ret);
}
