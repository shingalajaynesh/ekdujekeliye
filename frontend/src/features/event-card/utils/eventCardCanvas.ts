import { API_BASE_URL } from '../../../config';
import {
  isIosDevice,
  isInAppBrowser,
  isMobileOrTabletDevice,
  loadCorsSafeImageForCanvas,
  triggerAnchorDownload,
  shareImageFileNative
} from '../../../utils/canvasMediaDownload';

export { isIosDevice };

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
  topApexY?: number;
  contentCenterY: number;
  width?: number;
  height?: number;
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
  maxDimension?: number;
  skipExport?: boolean;
  onSuccess?: (result: { dataUrl: string; blob: Blob | null }) => void;
  onError?: (err: Error) => void;
}

const frameImageCache = new Map<string, HTMLImageElement>();
const frameLoadPromises = new Map<string, Promise<HTMLImageElement>>();

/**
 * Resolves frame overlay URL properly (handling backend uploads, absolute URLs, or local assets)
 */
export function resolveFrameImageUrl(url?: string): string {
  if (!url) return '/frame_template.png';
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

export function loadFrameImage(rawUrl: string = '/frame_template.png'): Promise<HTMLImageElement> {
  const url = resolveFrameImageUrl(rawUrl);
  const cached = frameImageCache.get(url);
  if (cached && cached.complete && cached.naturalWidth > 0) {
    return Promise.resolve(cached);
  }
  const existingPromise = frameLoadPromises.get(url);
  if (existingPromise) {
    return existingPromise;
  }

  const promise = loadCorsSafeImageForCanvas(url)
    .then(({ img }) => {
      frameImageCache.set(url, img);
      return img;
    })
    .catch(() => {
      frameLoadPromises.delete(url);
      if (url !== '/frame_template.png') {
        console.warn(`[EventCard] Failed to load frame template from ${url}, falling back to default frame`);
        return loadFrameImage('/frame_template.png');
      }
      throw new Error(`Failed to load default invitation frame overlay template: ${url}`);
    });

  frameLoadPromises.set(url, promise);
  return promise;
}

/**
 * Inspect a transparent PNG frame overlay in-browser to measure its natural pixel dimensions
 * and enclosed transparent cutout window geometry (circle, ellipse, rectangle, or arch).
 */
export async function detectCutoutFromImage(
  frameImageUrl: string
): Promise<{
  frameWidth: number;
  frameHeight: number;
  archGeometry: ArchGeometryConfig;
}> {
  const { img } = await loadCorsSafeImageForCanvas(resolveFrameImageUrl(frameImageUrl));
  const naturalW = img.naturalWidth || img.width || FRAME_WIDTH;
  const naturalH = img.naturalHeight || img.height || FRAME_HEIGHT;

  const scale = Math.min(1, 600 / Math.max(naturalW, naturalH));
  const w = Math.max(1, Math.round(naturalW * scale));
  const h = Math.max(1, Math.round(naturalH * scale));

  const offscreen = document.createElement('canvas');
  offscreen.width = w;
  offscreen.height = h;
  const octx = offscreen.getContext('2d', { willReadFrequently: true });
  if (!octx) {
    return {
      frameWidth: naturalW,
      frameHeight: naturalH,
      archGeometry: { ...ARCH_GEOMETRY, shape: 'arch' }
    };
  }

  octx.clearRect(0, 0, w, h);
  octx.drawImage(img, 0, 0, w, h);
  const { data } = octx.getImageData(0, 0, w, h);

  const total = w * h;
  const isTransparent = (idx: number) => data[idx * 4 + 3] < 128;

  // Exclude outer border transparency (e.g., rounded outer corners)
  const exterior = new Uint8Array(total);
  const queue: number[] = [];
  let qHead = 0;

  const markEdge = (x: number, y: number) => {
    const idx = y * w + x;
    if (!exterior[idx] && isTransparent(idx)) {
      exterior[idx] = 1;
      queue.push(idx);
    }
  };

  for (let x = 0; x < w; x++) {
    markEdge(x, 0);
    markEdge(x, h - 1);
  }
  for (let y = 1; y < h - 1; y++) {
    markEdge(0, y);
    markEdge(w - 1, y);
  }

  while (qHead < queue.length) {
    const idx = queue[qHead++];
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0 && !exterior[idx - 1] && isTransparent(idx - 1)) {
      exterior[idx - 1] = 1;
      queue.push(idx - 1);
    }
    if (x + 1 < w && !exterior[idx + 1] && isTransparent(idx + 1)) {
      exterior[idx + 1] = 1;
      queue.push(idx + 1);
    }
    if (y > 0 && !exterior[idx - w] && isTransparent(idx - w)) {
      exterior[idx - w] = 1;
      queue.push(idx - w);
    }
    if (y + 1 < h && !exterior[idx + w] && isTransparent(idx + w)) {
      exterior[idx + w] = 1;
      queue.push(idx + w);
    }
  }

  let minX = w;
  let maxX = -1;
  let minY = h;
  let maxY = -1;
  let interiorCount = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (!exterior[idx] && isTransparent(idx)) {
        interiorCount++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (interiorCount < 50 || maxX <= minX || maxY <= minY) {
    const sx = naturalW / FRAME_WIDTH;
    const sy = naturalH / FRAME_HEIGHT;
    return {
      frameWidth: naturalW,
      frameHeight: naturalH,
      archGeometry: {
        shape: 'arch',
        centerX: Math.round(ARCH_GEOMETRY.centerX * sx),
        centerY: Math.round(ARCH_GEOMETRY.centerY * sy),
        radius: Math.round(ARCH_GEOMETRY.radius * Math.min(sx, sy)),
        radiusX: 0,
        radiusY: 0,
        leftX: Math.round(ARCH_GEOMETRY.leftX * sx),
        rightX: Math.round(ARCH_GEOMETRY.rightX * sx),
        bottomY: Math.round(ARCH_GEOMETRY.bottomY * sy),
        topApexY: Math.round(398.5 * sy),
        contentCenterY: Math.round(ARCH_GEOMETRY.contentCenterY * sy),
        width: Math.round(463 * sx),
        height: Math.round(601.5 * sy)
      }
    };
  }

  const boxW = maxX - minX + 1;
  const boxH = maxY - minY + 1;
  const fillRatio = interiorCount / (boxW * boxH);
  const padX = Math.max(1, Math.round(boxW * 0.08));
  const padY = Math.max(1, Math.round(boxH * 0.08));
  const topCornersOpen =
    isTransparent((minY + padY) * w + (minX + padX)) &&
    isTransparent((minY + padY) * w + (maxX - padX));
  const bottomCornersOpen =
    isTransparent((maxY - padY) * w + (minX + padX)) &&
    isTransparent((maxY - padY) * w + (maxX - padX));

  let shape: ArchGeometryConfig['shape'] = 'arch';
  if (fillRatio >= 0.9 || (topCornersOpen && bottomCornersOpen)) {
    shape = 'rectangle';
  } else if (!topCornersOpen && bottomCornersOpen) {
    shape = 'arch';
  } else if (fillRatio < 0.86) {
    shape = Math.abs(boxW - boxH) / Math.max(boxW, boxH) <= 0.08 ? 'circle' : 'ellipse';
  }

  const sx = naturalW / w;
  const sy = naturalH / h;
  const bleedX = Math.max(2, Math.round(sx * 1.5));
  const bleedY = Math.max(2, Math.round(sy * 1.5));
  const leftX = Math.max(0, Math.round(minX * sx) - bleedX);
  const rightX = Math.min(naturalW, Math.round((maxX + 1) * sx) + bleedX);
  const topY = Math.max(0, Math.round(minY * sy) - bleedY);
  const bottomY = Math.min(naturalH, Math.round((maxY + 1) * sy) + bleedY);
  const width = Math.max(10, rightX - leftX);
  const height = Math.max(10, bottomY - topY);
  const centerX = Math.round(leftX + width / 2);
  const centerY = shape === 'arch' ? Math.round(topY + width / 2) : Math.round(topY + height / 2);
  const radius = Math.round(Math.max(width, height) / 2);

  return {
    frameWidth: naturalW,
    frameHeight: naturalH,
    archGeometry: {
      shape,
      centerX,
      centerY,
      radius,
      radiusX: shape === 'ellipse' ? Math.round(width / 2) : shape === 'circle' ? Math.round(Math.min(width, height) / 2) : 0,
      radiusY: shape === 'ellipse' ? Math.round(height / 2) : shape === 'circle' ? Math.round(Math.min(width, height) / 2) : 0,
      leftX,
      rightX,
      bottomY,
      topApexY: topY,
      contentCenterY: Math.round(topY + height / 2),
      width,
      height
    }
  };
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
  frameImageUrl = '/frame_template.png',
  frameWidth = FRAME_WIDTH,
  frameHeight = FRAME_HEIGHT,
  archGeometry = ARCH_GEOMETRY,
  namingConfig,
  coupleName,
  maxDimension,
  skipExport = false,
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
    const dimScale = maxDimension ? Math.min(1, maxDimension / Math.max(naturalW, naturalH)) : 1;
    const renderW = Math.max(1, Math.round(naturalW * dimScale));
    const renderH = Math.max(1, Math.round(naturalH * dimScale));

    if (canvas.width !== renderW || canvas.height !== renderH) {
      canvas.width = renderW;
      canvas.height = renderH;
    }

    // Dynamically scale arch geometry to match current render buffer resolution
    const origBaseW = frameWidth || FRAME_WIDTH;
    const origBaseH = frameHeight || FRAME_HEIGHT;
    const scaleX = renderW / origBaseW;
    const scaleY = renderH / origBaseH;

    const geo = archGeometry || ARCH_GEOMETRY;
    const explicitShape = geo.shape;
    const isEllipse =
      explicitShape === 'ellipse' ||
      (!explicitShape && !!geo.radiusX && !!geo.radiusY);
    const resolvedShape = explicitShape || (isEllipse ? 'ellipse' : 'arch');
    const scaledGeo = {
      shape: resolvedShape,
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
    ctx.clearRect(0, 0, renderW, renderH);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, renderW, renderH);

    // 2. Define clipping path strictly around the cutout window (circle, ellipse, rectangle, or arch)
    ctx.save();
    ctx.beginPath();
    if (scaledGeo.shape === 'circle') {
      ctx.arc(scaledGeo.centerX, scaledGeo.centerY, scaledGeo.radius, 0, Math.PI * 2);
    } else if (scaledGeo.shape === 'ellipse') {
      ctx.ellipse(
        scaledGeo.centerX,
        scaledGeo.centerY,
        scaledGeo.radiusX,
        scaledGeo.radiusY,
        0,
        0,
        Math.PI * 2
      );
    } else if (scaledGeo.shape === 'rectangle') {
      const topY = scaledGeo.centerY - (scaledGeo.height / 2);
      ctx.rect(scaledGeo.leftX, topY, scaledGeo.width, scaledGeo.height);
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
    ctx.drawImage(frameImg, 0, 0, renderW, renderH);

    // 4.5. Draw Couple Name / Inviter Name onto the Ribbon inside the imaginary boundary box
    if (namingConfig?.enabled !== false && coupleName && coupleName.trim()) {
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

    // 5. Fast return during interactive preview (avoid blocking main thread with megabyte PNG encoding)
    if (skipExport) {
      onSuccess?.({ dataUrl: '', blob: null });
      return;
    }

    // High-resolution export (only on final download / save)
    let dataUrl = '';
    try {
      dataUrl = canvas.toDataURL('image/png', 0.96);
    } catch (_) {}

    canvas.toBlob(
      (blob) => {
        onSuccess?.({ dataUrl, blob });
      },
      'image/png',
      0.96
    );
  } catch (err: any) {
    console.error('Frame rendering error:', err);
    onError?.(err);
  }
}

/**
 * Cross-platform direct download helper (Desktop, Android & Apple iOS — no modal popup)
 */
export async function downloadEventCardImage({
  blob,
  dataUrl,
  fileName = 'Ek_Duje_Ke_Liye_Card.png'
}: {
  blob: Blob;
  dataUrl?: string;
  fileName?: string;
  title?: string;
  text?: string;
}): Promise<{ outcome: 'shared' | 'downloaded' | 'modal_required' | 'cancelled'; isIos: boolean }> {
  const isIos = isIosDevice();
  const triggered = triggerAnchorDownload(blob || dataUrl || '', fileName);
  return { outcome: triggered ? 'downloaded' : 'modal_required', isIos };
}
