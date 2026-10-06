import JSZip from 'jszip';
import { FramePreset, PhotoItem, PhotoAdjustments, BatchExportProgress, ExportFormat } from '../types';

export const DEFAULT_ADJUSTMENTS: PhotoAdjustments = {
  zoom: 1.0,
  offsetX: 0,
  offsetY: 0,
  rotation: 0,
  flipH: false,
  flipV: false,
  fitMode: 'cover'
};

// Official Ek Duje Ke Liye Frame Arch Cutout Geometry (847 x 1505 base)
export const OFFICIAL_ARCH_GEOMETRY = {
  baseWidth: 847,
  baseHeight: 1505,
  centerX: 423.5,
  centerY: 630,
  radius: 231.5,
  leftX: 192,
  rightX: 655,
  bottomY: 1000,
  contentCenterY: 699,
  cutoutWidth: 463,
  cutoutHeight: 601.5
};

// Built-in presets (Official generic Ek Duje Ke Liye frames)
export const DEFAULT_FRAME_PRESETS: FramePreset[] = [
  {
    id: 'ek-duje-invitation-card',
    name: 'Ek Duje Ke Liye Royal Frame',
    nameGujarati: 'એક દુજે કે લિયે રોયલ ગોલ્ડ ફ્રેમ',
    url: '/frame_template.png',
    description: 'સત્તાવાર ગોલ્ડ ફ્રેમ ટેમ્પલેટ (Official Gold Frame - 768x1024)',
    width: 768,
    height: 1024,
    cutoutMode: 'universal'
  }
];

const imageCache = new Map<string, HTMLImageElement>();
const imageLoadPromises = new Map<string, Promise<HTMLImageElement>>();

export function loadHtmlImage(url: string): Promise<HTMLImageElement> {
  const cached = imageCache.get(url);
  if (cached && cached.complete && cached.naturalWidth > 0) {
    return Promise.resolve(cached);
  }

  const existingPromise = imageLoadPromises.get(url);
  if (existingPromise) {
    return existingPromise;
  }

  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    if (url.startsWith('http://') || url.startsWith('https://')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      imageCache.set(url, img);
      resolve(img);
    };
    img.onerror = () => {
      imageLoadPromises.delete(url);
      reject(new Error(`Failed to load image from: ${url}`));
    };
    img.src = url;
  });

  imageLoadPromises.set(url, promise);
  return promise;
}

export interface RenderCanvasOptions {
  canvas: HTMLCanvasElement;
  photoImg: HTMLImageElement;
  frameImg: HTMLImageElement;
  adjustments: PhotoAdjustments;
  cutoutMode: 'universal' | 'arch';
  backgroundColor?: string;
}

/**
 * High-precision canvas renderer for a single framed photo.
 * Renders at full native frame resolution.
 */
export function drawFramedPhotoToCanvas({
  canvas,
  photoImg,
  frameImg,
  adjustments,
  cutoutMode,
  backgroundColor = '#FFFFFF'
}: RenderCanvasOptions): void {
  const ctx = canvas.getContext('2d', { willReadFrequently: false });
  if (!ctx) throw new Error('Could not acquire 2D canvas context');

  const frameW = frameImg.naturalWidth || canvas.width || 847;
  const frameH = frameImg.naturalHeight || canvas.height || 1505;

  canvas.width = frameW;
  canvas.height = frameH;

  // Clear canvas
  ctx.clearRect(0, 0, frameW, frameH);

  // Background
  if (backgroundColor && backgroundColor !== 'transparent') {
    ctx.fillStyle = backgroundColor;
    ctx.fillRect(0, 0, frameW, frameH);
  }

  const { zoom, offsetX, offsetY, rotation, flipH, flipV, fitMode } = adjustments;

  ctx.save();

  // Handle Cutout Mode:
  if (cutoutMode === 'arch') {
    const scaleX = frameW / OFFICIAL_ARCH_GEOMETRY.baseWidth;
    const scaleY = frameH / OFFICIAL_ARCH_GEOMETRY.baseHeight;

    const centerX = OFFICIAL_ARCH_GEOMETRY.centerX * scaleX;
    const centerY = OFFICIAL_ARCH_GEOMETRY.centerY * scaleY;
    const radius = OFFICIAL_ARCH_GEOMETRY.radius * Math.min(scaleX, scaleY);
    const leftX = OFFICIAL_ARCH_GEOMETRY.leftX * scaleX;
    const rightX = OFFICIAL_ARCH_GEOMETRY.rightX * scaleX;
    const bottomY = OFFICIAL_ARCH_GEOMETRY.bottomY * scaleY;
    const contentCenterY = OFFICIAL_ARCH_GEOMETRY.contentCenterY * scaleY;
    const windowW = OFFICIAL_ARCH_GEOMETRY.cutoutWidth * scaleX;
    const windowH = OFFICIAL_ARCH_GEOMETRY.cutoutHeight * scaleY;

    // Define arch clipping path
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, Math.PI, 0, false);
    ctx.lineTo(rightX, bottomY);
    ctx.lineTo(leftX, bottomY);
    ctx.closePath();
    ctx.clip();

    // Draw attendee photo inside arch window
    const imgW = photoImg.naturalWidth || photoImg.width || 1;
    const imgH = photoImg.naturalHeight || photoImg.height || 1;
    const imgAspect = imgW / imgH;
    const windowAspect = windowW / windowH;

    let baseW: number;
    let baseH: number;

    if (fitMode === 'contain') {
      if (imgAspect > windowAspect) {
        baseW = windowW;
        baseH = windowW / imgAspect;
      } else {
        baseH = windowH;
        baseW = windowH * imgAspect;
      }
    } else {
      // Cover (default)
      if (imgAspect > windowAspect) {
        baseH = windowH;
        baseW = windowH * imgAspect;
      } else {
        baseW = windowW;
        baseH = windowW / imgAspect;
      }
    }

    const drawW = baseW * zoom;
    const drawH = baseH * zoom;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    ctx.translate(centerX + (offsetX * scaleX), contentCenterY + (offsetY * scaleY));

    if (rotation !== 0) {
      ctx.rotate((rotation * Math.PI) / 180);
    }
    if (flipH || flipV) {
      ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
    }

    ctx.drawImage(photoImg, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  } else {
    // Universal PNG Overlay Mode:
    // Photo covers the canvas behind the transparent PNG cutout window.
    const imgW = photoImg.naturalWidth || photoImg.width || 1;
    const imgH = photoImg.naturalHeight || photoImg.height || 1;
    const imgAspect = imgW / imgH;
    const frameAspect = frameW / frameH;

    let baseW: number;
    let baseH: number;

    if (fitMode === 'contain') {
      if (imgAspect > frameAspect) {
        baseW = frameW;
        baseH = frameW / imgAspect;
      } else {
        baseH = frameH;
        baseW = frameH * imgAspect;
      }
    } else {
      // Cover (default)
      if (imgAspect > frameAspect) {
        baseH = frameH;
        baseW = frameH * imgAspect;
      } else {
        baseW = frameW;
        baseH = frameW / imgAspect;
      }
    }

    const drawW = baseW * zoom;
    const drawH = baseH * zoom;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    ctx.translate((frameW / 2) + offsetX, (frameH / 2) + offsetY);

    if (rotation !== 0) {
      ctx.rotate((rotation * Math.PI) / 180);
    }
    if (flipH || flipV) {
      ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
    }

    ctx.drawImage(photoImg, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  }

  // Stamp Frame Overlay on top
  ctx.drawImage(frameImg, 0, 0, frameW, frameH);
}

/**
 * Render a single photo item to a Blob at full frame resolution.
 */
export async function renderPhotoToBlob(
  photo: PhotoItem,
  frame: FramePreset,
  format: ExportFormat = 'png'
): Promise<Blob> {
  const [photoImg, frameImg] = await Promise.all([
    loadHtmlImage(photo.previewUrl),
    loadHtmlImage(frame.url)
  ]);

  const canvas = document.createElement('canvas');
  drawFramedPhotoToCanvas({
    canvas,
    photoImg,
    frameImg,
    adjustments: photo.adjustments,
    cutoutMode: frame.cutoutMode,
    backgroundColor: '#FFFFFF'
  });

  const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png';
  const quality = format === 'jpeg' ? 0.92 : 0.98;

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error(`Failed to generate ${format.toUpperCase()} blob for ${photo.name}`));
        }
      },
      mimeType,
      quality
    );
  });
}

/**
 * Trigger client-side file download via anchor element.
 */
export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/**
 * Sequential batch export of up to 500 photos into a single ZIP file.
 * Safely yields to main UI thread every step to maintain responsiveness and avoid memory exhaustion.
 */
export async function batchExportToZip({
  photos,
  frame,
  format = 'png',
  onProgress,
  signal
}: {
  photos: PhotoItem[];
  frame: FramePreset;
  format?: ExportFormat;
  onProgress: (progress: BatchExportProgress) => void;
  signal?: AbortSignal;
}): Promise<Blob> {
  const zip = new JSZip();
  const folder = zip.folder('ekdujekeliye_framed_photos') || zip;
  const total = photos.length;

  // Pre-load frame template once
  const frameImg = await loadHtmlImage(frame.url);

  const offscreenCanvas = document.createElement('canvas');
  const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png';
  const quality = format === 'jpeg' ? 0.92 : 0.98;
  const ext = format === 'jpeg' ? 'jpg' : 'png';

  for (let i = 0; i < total; i++) {
    if (signal?.aborted) {
      throw new Error('Batch export was cancelled');
    }

    const photo = photos[i];
    const currentIndex = i + 1;

    onProgress({
      isExporting: true,
      current: currentIndex,
      total,
      percent: Math.round(((currentIndex - 1) / total) * 85),
      currentFileName: photo.name,
      status: 'rendering'
    });

    try {
      // Load current photo image
      const photoImg = await loadHtmlImage(photo.previewUrl);

      // Render onto reusable offscreen canvas
      drawFramedPhotoToCanvas({
        canvas: offscreenCanvas,
        photoImg,
        frameImg,
        adjustments: photo.adjustments,
        cutoutMode: frame.cutoutMode,
        backgroundColor: '#FFFFFF'
      });

      // Convert to ArrayBuffer
      const blob = await new Promise<Blob>((resolve, reject) => {
        offscreenCanvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error(`Failed to export photo #${currentIndex}`))),
          mimeType,
          quality
        );
      });

      const arrayBuffer = await blob.arrayBuffer();

      // Clean filename
      const baseName = photo.name.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');
      const paddedIndex = String(currentIndex).padStart(3, '0');
      const filename = `framed_${paddedIndex}_${baseName}.${ext}`;

      folder.file(filename, arrayBuffer);
    } catch (err) {
      console.error(`Error rendering photo ${photo.name}:`, err);
    }

    // Yield control to browser UI thread to update progress bar and run GC
    await new Promise((r) => setTimeout(r, 16));
  }

  if (signal?.aborted) {
    throw new Error('Batch export was cancelled');
  }

  onProgress({
    isExporting: true,
    current: total,
    total,
    percent: 90,
    currentFileName: 'Compressing ZIP package...',
    status: 'zipping'
  });

  // Generate ZIP archive
  const zipBlob = await zip.generateAsync(
    {
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 4 }
    },
    (metadata) => {
      onProgress({
        isExporting: true,
        current: total,
        total,
        percent: 90 + Math.round(metadata.percent * 0.1),
        currentFileName: 'Writing ZIP file...',
        status: 'zipping'
      });
    }
  );

  onProgress({
    isExporting: false,
    current: total,
    total,
    percent: 100,
    currentFileName: 'Ready',
    status: 'complete'
  });

  return zipBlob;
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}
