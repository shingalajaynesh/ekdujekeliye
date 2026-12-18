import JSZip from 'jszip';
import { API_BASE_URL } from '../../../../../config';
import { Submission } from '../../../../../types';
import { Program } from '../../../../../types/event';
import { getOptimizedPhotoUrl as getPresetPhotoUrl, MediaPreset } from '../../../../../utils/mediaPresets';
import { safeSessionStorage, safeLocalStorage } from '../../../../../utils/safeStorage';
import { BatchExportFailure, ExportImageFormat } from '../types';

/** Number printed on a frame and used in file names: the seat number once issued, else the inquiry number. */
export const frameToken = (sub: Pick<Submission, 'inquiryId' | 'seatNumber'>): string =>
  sub.seatNumber || sub.inquiryId;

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
    photoPath.startsWith('/frame_template.webp') ||
    photoPath.startsWith('/card_template.png')
  ) {
    return photoPath;
  }
  return `${API_BASE_URL}${photoPath.startsWith('/') ? photoPath : `/${photoPath}`}`;
};

export const getOptimizedPhotoUrl = (
  url: string,
  presetOrWidth?: MediaPreset | number,
  _height?: number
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

export const getInternalMediaHeaders = (
  src: string
): { headers: Record<string, string>; isInternal: boolean } => {
  const isInternal = src.startsWith('/') || src.includes('/api/');
  const headers: Record<string, string> = {};
  if (isInternal && typeof window !== 'undefined') {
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
  return { headers, isInternal };
};

export const CANONICAL_25OCT_TIERS = [
  {
    id: 'zone-forever-love',
    name: 'Forever Love',
    price: 4999,
    badge: 'VVIP Front Row',
    hasPhotoFrame: true,
    accentColor: 'from-purple-600 to-indigo-600',
    borderClass: 'border-purple-300 bg-purple-50/80 text-purple-900'
  },
  {
    id: 'zone-beloved',
    name: 'Beloved',
    price: 3499,
    badge: 'Prime Executive',
    hasPhotoFrame: true,
    accentColor: 'from-blue-600 to-cyan-600',
    borderClass: 'border-blue-300 bg-blue-50/80 text-blue-900'
  },
  {
    id: 'zone-pure-love',
    name: 'Pure Love',
    price: 2999,
    badge: 'Center Heart',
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
    badge: 'Special VVIP Guest',
    hasPhotoFrame: true,
    accentColor: 'from-amber-600 to-rose-600',
    borderClass: 'border-amber-300 bg-amber-50/90 text-amber-950'
  }
];

export const isMega25OctProgram = (programId?: string, program?: Partial<Program> | null): boolean => {
  const idLower = String(programId || program?.id || '').toLowerCase();
  const slugLower = String(program?.slug || '').toLowerCase();
  return Boolean(
    program?.isMegaEvent ||
      idLower === 'prog-25oct-mega-seminar-2026' ||
      idLower === 'couple-seminar-25-october-2026' ||
      slugLower === 'couple-seminar-25-october-2026'
  );
};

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
    badge: sub.zoneName ? (hasFrame ? 'Frame Included' : sub.zoneName) : 'Standard',
    hasPhotoFrame: hasFrame,
    borderClass: hasFrame
      ? 'border-rose-300 bg-rose-50/80 text-rose-900'
      : 'border-slate-300 bg-slate-50 text-slate-700'
  };
};

// Bounded LRU Image Cache + Blob URL lifecycle + In-Flight Deduplication
const MAX_IMAGE_CACHE_SIZE = 180;
const imageMemoryCache = new Map<string, HTMLImageElement>();
const objectUrlBySrc = new Map<string, string>();
const inFlightImageLoads = new Map<string, Promise<HTMLImageElement | null>>();

export const clearFrameImageMemoryCache = () => {
  objectUrlBySrc.forEach((url) => {
    try {
      URL.revokeObjectURL(url);
    } catch {}
  });
  objectUrlBySrc.clear();
  imageMemoryCache.clear();
};

export const getCachedImage = (src: string): HTMLImageElement | undefined => {
  const cached = imageMemoryCache.get(src);
  if (cached) {
    // Refresh LRU order
    imageMemoryCache.delete(src);
    imageMemoryCache.set(src, cached);
  }
  return cached;
};

export const setCachedImage = (src: string, img: HTMLImageElement, blobUrl?: string) => {
  if (imageMemoryCache.has(src)) {
    imageMemoryCache.delete(src);
  } else if (imageMemoryCache.size >= MAX_IMAGE_CACHE_SIZE) {
    // Evict oldest non-template entry cleanly
    for (const oldKey of imageMemoryCache.keys()) {
      if (!oldKey.includes('frame_template')) {
        imageMemoryCache.delete(oldKey);
        const oldUrl = objectUrlBySrc.get(oldKey);
        if (oldUrl) {
          objectUrlBySrc.delete(oldKey);
          try {
            URL.revokeObjectURL(oldUrl);
          } catch {}
        }
        break;
      }
    }
  }
  imageMemoryCache.set(src, img);
  if (blobUrl) {
    const prevUrl = objectUrlBySrc.get(src);
    if (prevUrl && prevUrl !== blobUrl) {
      try {
        URL.revokeObjectURL(prevUrl);
      } catch {}
    }
    objectUrlBySrc.set(src, blobUrl);
  }
};

export const loadSafeCanvasImage = async (
  src: string,
  timeoutMs: number = 8000
): Promise<HTMLImageElement | null> => {
  if (!src) return null;
  const cached = getCachedImage(src);
  if (cached) return cached;

  const existingPromise = inFlightImageLoads.get(src);
  if (existingPromise) return existingPromise;

  const task = (async (): Promise<HTMLImageElement | null> => {
    let safeSrc = src;
    if (
      typeof window !== 'undefined' &&
      window.location.protocol === 'https:' &&
      safeSrc.startsWith('http://')
    ) {
      safeSrc = safeSrc.replace('http://', 'https://');
    }

    // Method 1: Fetch as CORS/Authenticated Blob to prevent canvas tainting
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      const { headers, isInternal } = getInternalMediaHeaders(safeSrc);
      const isStaticFrame = safeSrc.includes('/frame_template');
      const useForceCache = !isInternal || isStaticFrame;

      const res = await fetch(safeSrc, {
        mode: 'cors',
        credentials: isInternal ? 'include' : 'omit',
        cache: useForceCache ? 'force-cache' : 'default',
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
          if (typeof loadedImg.decode === 'function') {
            await loadedImg.decode().catch(() => {});
          }
          setCachedImage(src, loadedImg, blobUrl);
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
        if (typeof loaded.decode === 'function') {
          await loaded.decode().catch(() => {});
        }
        setCachedImage(src, loaded);
        return loaded;
      }
    } catch {
      // Do not load without crossOrigin as it taints export canvases
    }

    return null;
  })();

  inFlightImageLoads.set(src, task);
  try {
    return await task;
  } finally {
    inFlightImageLoads.delete(src);
  }
};

export interface DrawFramedPhotoOptions {
  inquiryId: string;
  photoZoom?: number;
  photoOffsetX?: number;
  photoOffsetY?: number;
  photoRotate?: number;
  isPreview?: boolean;
  placeholderText?: string;
}

export const drawFramedPhotoOnCanvas = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  coupleImg: HTMLImageElement | null,
  frameImg: HTMLImageElement | null,
  opts: DrawFramedPhotoOptions
) => {
  ctx.clearRect(0, 0, width, height);

  const startX = width * 0.08;
  const startY = height * 0.08;
  const drawWidth = width * 0.84;
  const drawHeight = height * 0.84;

  const rotation = (((opts.photoRotate ?? 0) % 360) + 360) % 360;
  const isSideways = rotation === 90 || rotation === 270;

  if (coupleImg && coupleImg.width > 0 && coupleImg.height > 0) {
    const visualWidth = isSideways ? coupleImg.height : coupleImg.width;
    const visualHeight = isSideways ? coupleImg.width : coupleImg.height;
    const visualAspect = visualWidth / visualHeight;
    const targetAspect = drawWidth / drawHeight;
    let tempW = drawWidth;
    let tempH = drawHeight;
    let offsetX = 0;
    let offsetY = 0;

    if (visualAspect > targetAspect) {
      tempW = drawHeight * visualAspect;
      offsetX = -(tempW - drawWidth) / 2;
    } else {
      tempH = drawWidth / visualAspect;
      offsetY = -(tempH - drawHeight) / 2;
    }

    const zoom = opts.photoZoom ?? 1.0;
    const w = tempW * zoom;
    const h = tempH * zoom;
    const ox = offsetX - (w - tempW) / 2 + (opts.photoOffsetX ?? 0) * (width / 768);
    const oy = offsetY - (h - tempH) / 2 + (opts.photoOffsetY ?? 0) * (height / 1024);

    const centerX = startX + ox + w / 2;
    const centerY = startY + oy + h / 2;
    const drawImgW = isSideways ? h : w;
    const drawImgH = isSideways ? w : h;

    ctx.save();
    ctx.beginPath();
    ctx.rect(startX, startY, drawWidth, drawHeight);
    ctx.clip();

    ctx.translate(centerX, centerY);
    if (rotation !== 0) {
      ctx.rotate((rotation * Math.PI) / 180);
    }
    ctx.drawImage(coupleImg, -drawImgW / 2, -drawImgH / 2, drawImgW, drawImgH);
    ctx.restore();
  } else {
    ctx.fillStyle = opts.isPreview ? '#f1f5f9' : '#f8fafc';
    ctx.fillRect(startX, startY, drawWidth, drawHeight);
    ctx.fillStyle = opts.isPreview ? '#94a3b8' : '#64748b';
    ctx.font = opts.isPreview ? 'bold 12px sans-serif' : 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(opts.placeholderText || 'Photo Pending', width / 2, height / 2);
  }

  if (frameImg) {
    ctx.drawImage(frameImg, 0, 0, width, height);
  }

  ctx.save();
  ctx.fillStyle = '#7a0c0c';
  ctx.font = opts.isPreview ? 'bold 13px sans-serif' : 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(opts.inquiryId, width / 2, height * 0.95);
  ctx.restore();
};

export const getCanvasBlob = async (
  canvas: HTMLCanvasElement,
  format: ExportImageFormat = 'jpeg',
  quality: number = 0.94
): Promise<Blob | null> => {
  const mime = format === 'png' ? 'image/png' : 'image/jpeg';
  try {
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), mime, format === 'jpeg' ? quality : undefined);
    });
    if (blob) return blob;
  } catch (e) {
    console.warn('canvas.toBlob failed, falling back to toDataURL binary conversion', e);
  }
  try {
    const dataUrl = canvas.toDataURL(mime, format === 'jpeg' ? quality : undefined);
    const binStr = atob(dataUrl.split(',')[1]);
    const len = binStr.length;
    const arr = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      arr[i] = binStr.charCodeAt(i);
    }
    return new Blob([arr], { type: mime });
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

const buildPhotoFilename = (sub: Submission, ext: string): string => {
  const cleanHusband = (sub.husbandName || '').trim().replace(/\s+/g, '_');
  const cleanWife = (sub.wifeName || '').trim().replace(/\s+/g, '_');
  const cleanSurname = (sub.surname || '').trim().replace(/\s+/g, '_');
  return `${frameToken(sub)}_${cleanHusband}_${cleanWife}_${cleanSurname}.${ext}`.replace(
    /[^a-zA-Z0-9_.-]/g,
    '_'
  );
};

export const loadSubmissionBestPhoto = async (
  sub: Submission,
  primaryTimeoutMs: number = 10000
): Promise<HTMLImageElement | null> => {
  const photoCandidate =
    sub.largeUrl || sub.downloadUrl || sub.couplePhoto || sub.photoThumbnailUrl || sub.normalUrl || '';
  if (!photoCandidate || photoCandidate.includes('sample_couple')) return null;

  const highResUrl = getOptimizedPhotoUrl(photoCandidate, 1200, 1600);
  let img = await loadSafeCanvasImage(highResUrl, primaryTimeoutMs);
  if (!img) {
    const normalUrl = getOptimizedPhotoUrl(photoCandidate, 'normal');
    if (normalUrl && normalUrl !== highResUrl) {
      img = await loadSafeCanvasImage(normalUrl, 5000);
    }
  }
  return img;
};

export interface BuildFramedZipOptions {
  submissions: Submission[];
  programName: string;
  filenamePrefix?: string;
  format?: ExportImageFormat;
  preloadedFrameImg?: HTMLImageElement | null;
  concurrency?: number;
  allowMissingPhotos?: boolean;
  onProgress?: (percent: number, message: string) => void;
}

export interface BuildFramedZipResult {
  zipBlob: Blob;
  zipFilename: string;
  exportedIds: string[];
  failedItems: BatchExportFailure[];
  format: ExportImageFormat;
}

export const buildFramedPhotosZip = async ({
  submissions,
  programName,
  filenamePrefix,
  format = 'jpeg',
  preloadedFrameImg,
  concurrency = 4,
  allowMissingPhotos = false,
  onProgress
}: BuildFramedZipOptions): Promise<BuildFramedZipResult> => {
  onProgress?.(2, 'Loading print frame template...');
  const frameImg =
    preloadedFrameImg ||
    (await loadSafeCanvasImage('/frame_template.webp')) ||
    (await loadSafeCanvasImage('/frame_template.png'));

  if (!frameImg) {
    throw new Error('Could not load print frame template.');
  }

  const targetWidth = frameImg.naturalWidth || 768;
  const targetHeight = frameImg.naturalHeight || 1024;
  const ext = format === 'png' ? 'png' : 'jpg';
  const zip = new JSZip();

  const poolSize = Math.min(Math.max(1, concurrency), Math.max(1, submissions.length));
  const canvasPool: HTMLCanvasElement[] = Array.from({ length: poolSize }, () => {
    const c = document.createElement('canvas');
    c.width = targetWidth;
    c.height = targetHeight;
    return c;
  });

  const exportedIds: string[] = [];
  const failedItems: BatchExportFailure[] = [];
  const exportedFileRows: Array<{ sub: Submission; filename: string }> = [];
  let completedCount = 0;

  try {
    await asyncPool(poolSize, submissions, async (sub, idx) => {
      const workerCanvas = canvasPool[idx % poolSize];
      const ctx = workerCanvas.getContext('2d');
      try {
        const photoCandidate =
          sub.largeUrl || sub.downloadUrl || sub.couplePhoto || sub.photoThumbnailUrl || sub.normalUrl || '';
        const hasCandidate = Boolean(photoCandidate && !photoCandidate.includes('sample_couple'));

        if (!hasCandidate && !allowMissingPhotos) {
          failedItems.push({ inquiryId: sub.inquiryId, reason: 'missing_photo' });
          return;
        }

        const coupleImg = hasCandidate ? await loadSubmissionBestPhoto(sub, 10000) : null;
        if (!coupleImg && !allowMissingPhotos) {
          failedItems.push({ inquiryId: sub.inquiryId, reason: 'load_failed' });
          return;
        }

        if (!ctx) {
          failedItems.push({ inquiryId: sub.inquiryId, reason: 'canvas_error' });
          return;
        }

        // White matte background required before JPEG encoding
        if (format === 'jpeg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, targetWidth, targetHeight);
        }

        drawFramedPhotoOnCanvas(ctx, targetWidth, targetHeight, coupleImg, frameImg, {
          inquiryId: frameToken(sub),
          photoZoom: sub.photoZoom,
          photoOffsetX: sub.photoOffsetX,
          photoOffsetY: sub.photoOffsetY,
          photoRotate: sub.photoRotate,
          isPreview: false
        });

        const blob = await getCanvasBlob(workerCanvas, format, 0.94);
        if (!blob) {
          failedItems.push({ inquiryId: sub.inquiryId, reason: 'canvas_error' });
          return;
        }

        const filename = buildPhotoFilename(sub, ext);
        zip.file(filename, blob);
        exportedIds.push(sub.inquiryId);
        exportedFileRows.push({ sub, filename });
      } catch (err) {
        console.error('Error framing photo for submission:', sub.inquiryId, err);
        failedItems.push({ inquiryId: sub.inquiryId, reason: 'canvas_error' });
      } finally {
        completedCount++;
        const pct = Math.max(5, Math.round((completedCount / submissions.length) * 80));
        onProgress?.(pct, `Framing ${completedCount} of ${submissions.length} (${sub.inquiryId})...`);
      }
    });
  } finally {
    canvasPool.forEach((c) => {
      c.width = 0;
      c.height = 0;
    });
  }

  if (exportedIds.length === 0) {
    throw new Error(
      failedItems.length > 0
        ? `All ${failedItems.length} selected photos failed to load or had no uploaded image.`
        : 'No framed photos could be generated.'
    );
  }

  let manifestCsv = '\uFEFFFile,Token ID,Name\n';
  exportedFileRows.forEach(({ sub, filename }) => {
    const coupleName = [
      sub.husbandName && sub.wifeName
        ? `${sub.husbandName} & ${sub.wifeName}`
        : sub.husbandName || sub.wifeName || '',
      sub.surname || ''
    ]
      .filter(Boolean)
      .join(' ')
      .trim();

    manifestCsv += `"${filename.replace(/"/g, '""')}","${(sub.inquiryId || '').replace(/"/g, '""')}","${coupleName.replace(
      /"/g,
      '""'
    )}"\n`;
  });
  zip.file(`Printing_Manifest_${programName.replace(/\s+/g, '_')}.csv`, manifestCsv);

  onProgress?.(82, 'Packaging ZIP archive...');
  const zipBlob = await zip.generateAsync(
    {
      type: 'blob',
      mimeType: 'application/zip',
      compression: 'STORE'
    },
    (metadata) => {
      onProgress?.(82 + Math.round((metadata.percent / 100) * 18), `Packaging ZIP: ${Math.round(metadata.percent)}%`);
    }
  );

  const safePrefix = (filenamePrefix || programName || 'Event').replace(/\s+/g, '_');
  return {
    zipBlob,
    zipFilename: `${safePrefix}_framed_photos_${ext}.zip`,
    exportedIds,
    failedItems,
    format
  };
};

export const buildRawPhotosZip = async ({
  submissions,
  programName,
  filenamePrefix,
  concurrency = 6,
  onProgress
}: {
  submissions: Submission[];
  programName: string;
  filenamePrefix?: string;
  concurrency?: number;
  onProgress?: (percent: number, message: string) => void;
}): Promise<{
  zipBlob: Blob;
  zipFilename: string;
  exportedIds: string[];
  failedItems: BatchExportFailure[];
}> => {
  const zip = new JSZip();
  const exportedIds: string[] = [];
  const failedItems: BatchExportFailure[] = [];
  let completedCount = 0;

  await asyncPool(concurrency, submissions, async (sub) => {
    try {
      const rawSrc = sub.largeUrl || sub.downloadUrl || sub.couplePhoto || sub.normalUrl;
      if (!rawSrc || rawSrc.includes('sample_couple')) {
        failedItems.push({ inquiryId: sub.inquiryId, reason: 'missing_photo' });
        return;
      }

      const photoUrl = getOptimizedPhotoUrl(rawSrc, 'large');
      const { headers, isInternal } = getInternalMediaHeaders(photoUrl);
      const res = await fetch(photoUrl, {
        mode: 'cors',
        credentials: isInternal ? 'include' : 'omit',
        headers
      });
      if (!res.ok) {
        failedItems.push({ inquiryId: sub.inquiryId, reason: 'load_failed' });
        return;
      }

      const blob = await res.blob();
      let ext = 'jpg';
      const contentType = res.headers.get('content-type');
      if (contentType?.includes('png')) ext = 'png';
      else if (contentType?.includes('webp')) ext = 'webp';

      zip.file(`${frameToken(sub)}.${ext}`, blob);
      exportedIds.push(sub.inquiryId);
    } catch (err) {
      console.error('Error fetching raw photo:', sub.inquiryId, err);
      failedItems.push({ inquiryId: sub.inquiryId, reason: 'load_failed' });
    } finally {
      completedCount++;
      onProgress?.(
        Math.round((completedCount / submissions.length) * 80),
        `Fetching raw photo ${completedCount} of ${submissions.length}...`
      );
    }
  });

  if (exportedIds.length === 0) {
    throw new Error('No raw photos could be fetched for download.');
  }

  onProgress?.(82, 'Packaging raw photos ZIP...');
  const zipBlob = await zip.generateAsync(
    {
      type: 'blob',
      mimeType: 'application/zip',
      compression: 'STORE'
    },
    (metadata) => {
      onProgress?.(82 + Math.round((metadata.percent / 100) * 18), `Packaging ZIP: ${Math.round(metadata.percent)}%`);
    }
  );

  const safePrefix = (filenamePrefix || programName || 'Event').replace(/\s+/g, '_');
  return {
    zipBlob,
    zipFilename: `${safePrefix}_raw_photos.zip`,
    exportedIds,
    failedItems
  };
};
