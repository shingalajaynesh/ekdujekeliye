import { API_BASE_URL } from '../../../config';

/**
 * Ek Duje Ke Liye - Dynamic Event Card Canvas Engine
 * 
 * Base Reference Dimensions: 847 x 1505 px (9:16 vertical poster/card)
 * Arch Cutout Geometry:
 *  - Semicircle Top: Center (423.5, 630), Radius: 231.5 (Arc from PI to 0, apex at Y=398.5)
 *  - Vertical Sides: X = 192 (left) and X = 655 (right), extending down to Y = 1000
 *  - Bottom Baseline: Y = 1000
 *  - Frame cutout: '/images/ek-dooje-ke-liye-frame-cutout.png'
 */

export const FRAME_WIDTH = 847;
export const FRAME_HEIGHT = 1505;

export const ARCH_GEOMETRY = {
  centerX: 423.5,
  centerY: 630,
  radius: 231.5,
  leftX: 192,
  rightX: 655,
  bottomY: 1000,
  topApexY: 398.5,
  contentCenterY: 699,
  width: 463,
  height: 601.5
};

export interface ArchGeometryConfig {
  shape?: 'arch' | 'ellipse' | 'circle' | 'rectangle';
  centerX: number;
  centerY: number;
  radius: number;
  radiusX?: number;
  radiusY?: number;
  leftX: number;
  rightX: number;
  bottomY: number;
  contentCenterY: number;
  width: number;
  height: number;
}

export interface CardNamingConfig {
  enabled?: boolean;
  label?: string;
  placeholder?: string;
  x?: number;
  y?: number;
  boxX?: number;
  boxY?: number;
  boxWidth?: number;
  boxHeight?: number;
  maxWidth?: number;
  fontSize?: number;
  color?: string;
  align?: 'center' | 'left' | 'right';
}

export interface EventCardRenderOptions {
  canvas: HTMLCanvasElement;
  photoImage: HTMLImageElement;
  userZoom?: number;
  userOffsetX?: number;
  userOffsetY?: number;
  userRotation?: number; // 0, 90, 180, 270
  fitMode?: 'cover' | 'contain';
  frameImageUrl?: string;
  frameWidth?: number;
  frameHeight?: number;
  archGeometry?: ArchGeometryConfig;
  namingConfig?: CardNamingConfig;
  coupleName?: string;
  onSuccess?: (result: { dataUrl: string; blob: Blob | null }) => void;
  onError?: (err: Error) => void;
}

const frameImageCache = new Map<string, HTMLImageElement>();
const frameLoadPromises = new Map<string, Promise<HTMLImageElement>>();

/**
 * Resolves frame overlay URL properly (handling backend uploads, absolute URLs, or local assets)
 */
export function resolveFrameImageUrl(url?: string): string {
  if (!url) return '/images/ek-dooje-ke-liye-frame-cutout.png';
  const trimmed = url.trim();
  if (
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://')
  ) {
    return trimmed;
  }
  if (trimmed.startsWith('/uploads/')) {
    return `${API_BASE_URL}${trimmed}`;
  }
  return trimmed;
}

export function loadFrameImage(rawUrl: string = '/images/ek-dooje-ke-liye-frame-cutout.png'): Promise<HTMLImageElement> {
  const url = resolveFrameImageUrl(rawUrl);
  const cached = frameImageCache.get(url);
  if (cached && cached.complete && cached.naturalWidth > 0) {
    return Promise.resolve(cached);
  }
  const existingPromise = frameLoadPromises.get(url);
  if (existingPromise) {
    return existingPromise;
  }

  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    if (url.startsWith('http://') || url.startsWith('https://')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      frameImageCache.set(url, img);
      resolve(img);
    };
    img.onerror = () => {
      frameLoadPromises.delete(url);
      if (url !== '/images/ek-dooje-ke-liye-frame-cutout.png') {
        console.warn(`[EventCard] Failed to load frame template from ${url}, falling back to default frame`);
        loadFrameImage('/images/ek-dooje-ke-liye-frame-cutout.png')
          .then(resolve)
          .catch(reject);
      } else {
        reject(new Error(`Failed to load default invitation frame overlay template: ${url}`));
      }
    };
    img.src = url;
  });

  frameLoadPromises.set(url, promise);
  return promise;
}

/**
 * Render attendee photo inside the arch cutout with zoom, pan, rotation, and dynamic aspect scaling,
 * then stamp the official transparent frame overlay on top.
 */
export async function renderEventCard({
  canvas,
  photoImage,
  userZoom = 1.0,
  userOffsetX = 0,
  userOffsetY = 0,
  userRotation = 0,
  fitMode = 'cover',
  frameImageUrl = '/images/ek-dooje-ke-liye-frame-cutout.png',
  frameWidth = FRAME_WIDTH,
  frameHeight = FRAME_HEIGHT,
  archGeometry = ARCH_GEOMETRY,
  namingConfig,
  coupleName,
  onSuccess,
  onError
}: EventCardRenderOptions) {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    onError?.(new Error('Could not acquire 2D canvas context'));
    return;
  }

  try {
    const frameImg = await loadFrameImage(frameImageUrl);

    const naturalW = frameImg.naturalWidth || frameWidth || FRAME_WIDTH;
    const naturalH = frameImg.naturalHeight || frameHeight || FRAME_HEIGHT;

    canvas.width = naturalW;
    canvas.height = naturalH;

    // Dynamically scale arch geometry to match the natural frame image resolution
    const origBaseW = frameWidth || FRAME_WIDTH;
    const origBaseH = frameHeight || FRAME_HEIGHT;
    const scaleX = naturalW / origBaseW;
    const scaleY = naturalH / origBaseH;

    const geo = archGeometry || ARCH_GEOMETRY;
    const isEllipse = geo.shape === 'ellipse' || (!!geo.radiusX && !!geo.radiusY);
    const scaledGeo = {
      shape: geo.shape || (isEllipse ? 'ellipse' : 'arch'),
      centerX: (geo.centerX || 423.5) * scaleX,
      centerY: (geo.centerY || 630) * scaleY,
      radius: (geo.radius || 231.5) * Math.min(scaleX, scaleY),
      radiusX: (geo.radiusX || geo.radius || 231.5) * scaleX,
      radiusY: (geo.radiusY || geo.radius || 231.5) * scaleY,
      leftX: (geo.leftX || 192) * scaleX,
      rightX: (geo.rightX || 655) * scaleX,
      bottomY: (geo.bottomY || 1000) * scaleY,
      contentCenterY: (geo.contentCenterY || geo.centerY || 699) * scaleY,
      width: (geo.width || 463) * scaleX,
      height: (geo.height || 601.5) * scaleY
    };

    // 1. Clear canvas and fill arch background with clean white base
    ctx.clearRect(0, 0, naturalW, naturalH);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, naturalW, naturalH);

    // 2. Define clipping path strictly around the cutout window (arch or ellipse)
    ctx.save();
    ctx.beginPath();
    if (scaledGeo.shape === 'ellipse' || isEllipse) {
      ctx.ellipse(
        scaledGeo.centerX,
        scaledGeo.centerY,
        scaledGeo.radiusX,
        scaledGeo.radiusY,
        0,
        0,
        Math.PI * 2
      );
    } else {
      ctx.arc(scaledGeo.centerX, scaledGeo.centerY, scaledGeo.radius, Math.PI, 0, false);
      ctx.lineTo(scaledGeo.rightX, scaledGeo.bottomY);
      ctx.lineTo(scaledGeo.leftX, scaledGeo.bottomY);
    }
    ctx.closePath();
    ctx.clip();

    // 3. User photo dimension, fit mode, and rotation
    const imgW = photoImage.naturalWidth || photoImage.width || 1;
    const imgH = photoImage.naturalHeight || photoImage.height || 1;

    // Support rotation (0, 90, 180, 270)
    const isQuarterTurn = (userRotation === 90 || userRotation === 270);
    const effectiveW = isQuarterTurn ? imgH : imgW;
    const effectiveH = isQuarterTurn ? imgW : imgH;
    const imgAspect = effectiveW / effectiveH;
    const archAspect = scaledGeo.width / scaledGeo.height;

    let baseDrawW: number;
    let baseDrawH: number;

    if (fitMode === 'contain') {
      // Fit whole photo inside arch window without cropping
      if (imgAspect > archAspect) {
        baseDrawW = scaledGeo.width;
        baseDrawH = scaledGeo.width / imgAspect;
      } else {
        baseDrawH = scaledGeo.height;
        baseDrawW = scaledGeo.height * imgAspect;
      }
    } else {
      // Cover (default): completely fill arch window
      if (imgAspect > archAspect) {
        baseDrawH = scaledGeo.height;
        baseDrawW = scaledGeo.height * imgAspect;
      } else {
        baseDrawW = scaledGeo.width;
        baseDrawH = scaledGeo.width / imgAspect;
      }
    }

    const finalDrawW = baseDrawW * userZoom;
    const finalDrawH = baseDrawH * userZoom;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // Position, pan offset, and rotation transformation
    ctx.save();
    ctx.translate(
      scaledGeo.centerX + (userOffsetX * scaleX),
      scaledGeo.contentCenterY + (userOffsetY * scaleY)
    );

    if (userRotation !== 0) {
      ctx.rotate((userRotation * Math.PI) / 180);
    }

    const drawW = isQuarterTurn ? finalDrawH : finalDrawW;
    const drawH = isQuarterTurn ? finalDrawW : finalDrawH;
    ctx.drawImage(photoImage, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    ctx.restore(); // Restore clipping path

    // 4. Draw frame overlay on top
    ctx.drawImage(frameImg, 0, 0, naturalW, naturalH);

    // 4.5. Draw Couple Name / Inviter Name onto the Ribbon inside the imaginary boundary box
    if (coupleName && coupleName.trim()) {
      const cleanName = coupleName.trim();
      const nameCfg = namingConfig || {};
      const baseNameX = nameCfg.x !== undefined ? nameCfg.x : 910;
      const baseNameY = nameCfg.y !== undefined ? nameCfg.y : 470;
      const baseBoxX = nameCfg.boxX !== undefined ? nameCfg.boxX : 750;
      const baseBoxY = nameCfg.boxY !== undefined ? nameCfg.boxY : 452;
      const baseBoxW = nameCfg.boxWidth !== undefined ? nameCfg.boxWidth : 320;
      const baseBoxH = nameCfg.boxHeight !== undefined ? nameCfg.boxHeight : 36;
      const baseMaxW = nameCfg.maxWidth !== undefined ? nameCfg.maxWidth : 310;
      const baseFontSize = nameCfg.fontSize || 22;

      const nameX = baseNameX * scaleX;
      const nameY = baseNameY * scaleY;
      const boxX = baseBoxX * scaleX;
      const boxY = baseBoxY * scaleY;
      const boxW = baseBoxW * scaleX;
      const boxH = baseBoxH * scaleY;
      const maxW = baseMaxW * scaleX;

      ctx.save();
      // Define imaginary clipping box outline so text NEVER bleeds outside the red ribbon
      ctx.beginPath();
      ctx.rect(boxX, boxY, boxW, boxH);
      ctx.clip();

      // Dynamic font auto-shrink loop so any name fits cleanly inside maxW
      let fontSize = Math.round(baseFontSize * Math.min(scaleX, scaleY));
      ctx.font = `bold ${fontSize}px "Inter", "Noto Sans Gujarati", "Segoe UI", sans-serif`;

      while (ctx.measureText(cleanName).width > maxW && fontSize > 12) {
        fontSize -= 1;
        ctx.font = `bold ${fontSize}px "Inter", "Noto Sans Gujarati", "Segoe UI", sans-serif`;
      }

      ctx.fillStyle = nameCfg.color || '#FFFFFF';
      ctx.textAlign = (nameCfg.align as CanvasTextAlign) || 'center';
      ctx.textBaseline = 'middle';

      // Subtle drop shadow for crisp readability on any ribbon
      ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
      ctx.shadowBlur = 5;
      ctx.shadowOffsetX = 1;
      ctx.shadowOffsetY = 2;

      ctx.fillText(cleanName, nameX, nameY);
      ctx.restore();
    }

    // 5. High-resolution export
    let dataUrl = '';
    try {
      dataUrl = canvas.toDataURL('image/png', 0.98);
    } catch (_) {}

    canvas.toBlob(
      (blob) => {
        onSuccess?.({ dataUrl, blob });
      },
      'image/png',
      0.98
    );
  } catch (err: any) {
    console.error('Frame rendering error:', err);
    onError?.(err);
  }
}

/**
 * Detect iOS device (iPhone / iPad / iPod) including iPadOS Safari
 */
export function isIosDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

/**
 * Cross-platform mobile download helper (iOS & Android)
 * Based on Stack Overflow / Reddit mobile web consensus:
 * 
 * Tier 1: Web Share API Level 2 (navigator.canShare with files)
 *  - iOS: Opens native share sheet with direct "Save Image" to Apple Photos.
 *  - Android: Opens native share sheet (WhatsApp, Gallery, Drive, Files).
 * Tier 2: Direct Anchor Download for Android & Desktop (<a download>)
 * Tier 3: iOS Fallback Modal with touch-callout and clipboard copy
 */
export async function downloadEventCardImage({
  blob,
  dataUrl,
  fileName = 'Ek_Duje_Ke_Liye_Ahmedabad_Card.png',
  title = 'Ek Duje Ke Liye Event Card',
  text = 'Ek Duje Ke Liye Seminar - Ahmedabad, 03 October 2026'
}: {
  blob: Blob;
  dataUrl?: string;
  fileName?: string;
  title?: string;
  text?: string;
}): Promise<{ outcome: 'shared' | 'downloaded' | 'modal_required' | 'cancelled'; isIos: boolean }> {
  const isIos = isIosDevice();

  // Tier 1: Modern Web Share API with File
  if (typeof navigator !== 'undefined' && typeof File !== 'undefined' && navigator.canShare) {
    try {
      const file = new File([blob], fileName, { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title,
          text
        });
        return { outcome: 'shared', isIos };
      }
    } catch (err: any) {
      if (err.name === 'AbortError') {
        return { outcome: 'cancelled', isIos };
      }
    }
  }

  // Tier 2: iOS Safari doesn't support <a download> for canvas blobs
  if (isIos) {
    return { outcome: 'modal_required', isIos: true };
  }

  // Tier 3: Android & Desktop standard anchor download
  try {
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
    return { outcome: 'downloaded', isIos: false };
  } catch (_) {
    return { outcome: 'modal_required', isIos };
  }
}
