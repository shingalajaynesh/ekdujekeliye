/**
 * Ek Duje Ke Liye - Ahmedabad 03 October Event Card Canvas Engine
 * 
 * Frame Dimensions: 847 x 1505 px (high resolution 9:16 vertical poster/card)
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
  centerX: number;
  centerY: number;
  radius: number;
  leftX: number;
  rightX: number;
  bottomY: number;
  contentCenterY: number;
  width: number;
  height: number;
}

export interface EventCardRenderOptions {
  canvas: HTMLCanvasElement;
  photoImage: HTMLImageElement;
  userZoom?: number;
  userOffsetX?: number;
  userOffsetY?: number;
  frameImageUrl?: string;
  frameWidth?: number;
  frameHeight?: number;
  archGeometry?: ArchGeometryConfig;
  onSuccess?: (result: { dataUrl: string; blob: Blob | null }) => void;
  onError?: (err: Error) => void;
}

const frameImageCache = new Map<string, HTMLImageElement>();
const frameLoadPromises = new Map<string, Promise<HTMLImageElement>>();

export function loadFrameImage(url: string = '/images/ek-dooje-ke-liye-frame-cutout.png'): Promise<HTMLImageElement> {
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
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      frameImageCache.set(url, img);
      resolve(img);
    };
    img.onerror = () => {
      frameLoadPromises.delete(url);
      reject(new Error(`Failed to load invitation frame overlay template: ${url}`));
    };
    img.src = url;
  });

  frameLoadPromises.set(url, promise);
  return promise;
}

/**
 * Render attendee photo inside the arch cutout with zoom & pan,
 * then stamp the official Ahmedabad frame overlay on top.
 */
export async function renderEventCard({
  canvas,
  photoImage,
  userZoom = 1.0,
  userOffsetX = 0,
  userOffsetY = 0,
  frameImageUrl = '/images/ek-dooje-ke-liye-frame-cutout.png',
  frameWidth = FRAME_WIDTH,
  frameHeight = FRAME_HEIGHT,
  archGeometry = ARCH_GEOMETRY,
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

    const targetWidth = frameWidth || FRAME_WIDTH;
    const targetHeight = frameHeight || FRAME_HEIGHT;
    const geo = archGeometry || ARCH_GEOMETRY;

    canvas.width = targetWidth;
    canvas.height = targetHeight;

    // 1. Clear canvas and fill arch background with clean white base
    ctx.clearRect(0, 0, targetWidth, targetHeight);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetWidth, targetHeight);

    // 2. Define clipping path strictly around the arch window
    ctx.save();
    ctx.beginPath();
    // Top semicircle arc
    ctx.arc(geo.centerX, geo.centerY, geo.radius, Math.PI, 0, false);
    // Right straight vertical down to bottom
    ctx.lineTo(geo.rightX, geo.bottomY);
    // Bottom horizontal line
    ctx.lineTo(geo.leftX, geo.bottomY);
    // Left vertical up to start of arc
    ctx.closePath();
    ctx.clip();

    // 3. Calculate scaled dimensions for user photo (cover arch with zoom)
    const imgW = photoImage.naturalWidth || photoImage.width || 1;
    const imgH = photoImage.naturalHeight || photoImage.height || 1;
    const imgAspect = imgW / imgH;
    const archAspect = geo.width / geo.height;

    let baseDrawW: number;
    let baseDrawH: number;

    if (imgAspect > archAspect) {
      baseDrawH = geo.height;
      baseDrawW = geo.height * imgAspect;
    } else {
      baseDrawW = geo.width;
      baseDrawH = geo.width / imgAspect;
    }

    const finalDrawW = baseDrawW * userZoom;
    const finalDrawH = baseDrawH * userZoom;

    // Center photo at the arch focal center + user pan offsets
    const finalDrawX = geo.centerX - finalDrawW / 2 + userOffsetX;
    const finalDrawY = geo.contentCenterY - finalDrawH / 2 + userOffsetY;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    ctx.drawImage(photoImage, finalDrawX, finalDrawY, finalDrawW, finalDrawH);
    ctx.restore();

    // 4. Draw the official transparent cutout frame ON TOP
    ctx.drawImage(frameImg, 0, 0, targetWidth, targetHeight);

    // 5. Export result
    let dataUrl = '';
    try {
      dataUrl = canvas.toDataURL('image/png', 0.95);
    } catch (_) {}

    canvas.toBlob(
      (blob) => {
        onSuccess?.({ dataUrl, blob });
      },
      'image/png',
      0.95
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
