import { SubmissionData } from '../types';
import { formatToDDMMYYYY } from '@/utils/dateFormat';
import { API_BASE_URL } from '../../../config';
import { loadCorsSafeImageForCanvas } from '../../../utils/canvasMediaDownload';

function isOct25Invitation(sub: SubmissionData, templateHint = ''): boolean {
  const isExplicitOtherEvent = Boolean(
    sub.program?.id &&
    sub.program.id !== 'prog-25oct-mega-seminar-2026' &&
    !sub.program.isMegaEvent &&
    !(sub.program.name && /25 October|World Record/i.test(sub.program.name))
  );
  if (isExplicitOtherEvent) return false;
  return Boolean(
    sub.program?.id === 'prog-25oct-mega-seminar-2026' ||
    sub.programId === 'prog-25oct-mega-seminar-2026' ||
    sub.program?.isMegaEvent ||
    (sub.program?.name && /25 October|World Record/i.test(sub.program.name)) ||
    sub.inquiryId?.startsWith('EKDL-') ||
    templateHint.includes('25oct')
  );
}

/**
 * Draw Gold CPL Number on Card Canvas
 */
export const drawTextDetails = (ctx: CanvasRenderingContext2D, sub: SubmissionData) => {
  ctx.save();
  const is25Oct = isOct25Invitation(sub);
  // Same rule as the server card and the pass: the seat number once issued, else the inquiry number.
  const displayId = sub.seatNumber || sub.inquiryId;

  const hX = is25Oct ? 68 : (sub.program?.heartX ?? sub.heartX ?? 135);
  const hY = is25Oct ? 83 : (sub.program?.heartY ?? sub.heartY ?? 91);
  const hW = is25Oct ? 440 : (sub.program?.heartWidth ?? sub.heartWidth ?? 305);

  const hasCustomIdBox =
    sub.program?.idBoxX !== null &&
    sub.program?.idBoxX !== undefined &&
    sub.program?.idBoxY !== null &&
    sub.program?.idBoxY !== undefined &&
    Number(sub.program?.idBoxWidth) > 0;

  const textX = hasCustomIdBox
    ? Number(sub.program!.idBoxX) + Number(sub.program!.idBoxWidth) / 2
    : hX + hW / 2;
  const textY = hasCustomIdBox
    ? Number(sub.program!.idBoxY) + Number(sub.program!.idBoxHeight || 26) / 2
    : is25Oct
      ? 65
      : Math.max(32, hY - 20);
  const boxHeight = Number(sub.program?.idBoxHeight || 26);
  const customFontSize = Math.max(12, Math.min(18, Math.round(boxHeight * 0.62)));

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (hasCustomIdBox) {
    ctx.font = `bold ${customFontSize}px "Plus Jakarta Sans", "Inter", system-ui, -apple-system, sans-serif`;
    ctx.fillStyle = (sub.program?.idBoxColor && sub.program.idBoxColor.trim()) || '#7A0C1E';
    ctx.fillText(displayId, textX, textY);
  } else {
    // Dark outline for crisp contrast
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = is25Oct ? 4 : 6;
    ctx.lineJoin = 'round';
    ctx.font = is25Oct
      ? 'bold 24px "Plus Jakarta Sans", "Inter", system-ui, -apple-system, sans-serif'
      : 'bold 28px "Plus Jakarta Sans", "Inter", system-ui, -apple-system, sans-serif';
    ctx.strokeText(displayId, textX, textY);

    // Gold text fill with gradient sheen
    ctx.fillStyle = '#D4AF37';
    ctx.fillText(displayId, textX, textY);
  }
  ctx.restore();
};

/**
 * Render procedural fallback card with smooth fit & zoom/pan controls
 */
export const drawProceduralCard = async (
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  sub: SubmissionData,
  userZoom: number = 1.0,
  userOffsetY: number = 0,
  userOffsetX: number = 0,
  onComplete: (dataUrl?: string, useDirect?: boolean) => void
) => {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const bgGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  bgGrad.addColorStop(0, '#3b000f');
  bgGrad.addColorStop(0.35, '#610b1a');
  bgGrad.addColorStop(0.7, '#7a0c1e');
  bgGrad.addColorStop(1, '#2c0008');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);

  ctx.fillStyle = '#fce7b2';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(sub.program?.name || sub.programName || 'Ek Duje Ke Liye', canvas.width / 2, 72);

  const rawEventDate = sub.program?.date || sub.programDate || '';
  const eventDateStr = formatToDDMMYYYY(rawEventDate);
  const venueLabel = sub.program?.venue || sub.venue || sub.program?.city || '';
  const metaLine = [
    eventDateStr && !eventDateStr.includes('TBD') ? `Date: ${eventDateStr}` : '',
    venueLabel
  ]
    .filter(Boolean)
    .join(' \u2022 ');
  if (metaLine) {
    ctx.font = 'bold 15px sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(metaLine, canvas.width / 2, 102);
  }

  const photoPath = sub.couplePhoto || '/sample_couple.png';
  const coupleImgSrc =
    photoPath.startsWith('data:') || photoPath.startsWith('blob:') || photoPath.startsWith('http')
      ? photoPath
      : photoPath.startsWith('/')
        ? photoPath
        : `${API_BASE_URL}${photoPath}`;

  let loaded: Awaited<ReturnType<typeof loadCorsSafeImageForCanvas>> | null = null;
  try {
    try {
      loaded = await loadCorsSafeImageForCanvas(coupleImgSrc);
    } catch {
      loaded = await loadCorsSafeImageForCanvas('/sample_couple.png');
    }
    const coupleImg = loaded.img;
    const cX = canvas.width / 2;
    const cY = 330;
    const radius = 175;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cX, cY, radius, 0, Math.PI * 2);
    ctx.clip();

    const imgW = coupleImg.naturalWidth || coupleImg.width || 1;
    const imgH = coupleImg.naturalHeight || coupleImg.height || 1;
    const imgAspect = imgW / imgH;
    const holeSize = radius * 2;
    let drawW = holeSize;
    let drawH = holeSize;

    if (imgAspect > 1) {
      drawW = holeSize * imgAspect;
    } else {
      drawH = holeSize / imgAspect;
    }

    const safeZoom = Math.max(0.85, userZoom || 1.0);
    const finalW = drawW * safeZoom;
    const finalH = drawH * safeZoom;
    const finalX = cX - finalW / 2 + (userOffsetX || 0);
    const finalY = cY - finalH / 2 + (userOffsetY || 0);

    ctx.drawImage(coupleImg, finalX, finalY, finalW, finalH);
    ctx.restore();

    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cX, cY, radius, 0, Math.PI * 2);
    ctx.stroke();
  } catch {
    // Photo unavailable; proceed with text details on clean background
  } finally {
    loaded?.cleanup();
  }

  drawTextDetails(ctx, sub);

  try {
    onComplete(canvas.toDataURL('image/jpeg', 0.94), false);
  } catch {
    try {
      onComplete(canvas.toDataURL('image/png'), false);
    } catch {
      onComplete(undefined, true);
    }
  }
};

export const CIRCULAR_TEMPLATE_25OCT_URL =
  'https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev/event-assets/event_cardTemplate_prog-25oct-mega-seminar-2026_1792743140126.png';

// In-Memory image cache for instantaneous 60fps adjustments
const imageElementCache = new Map<string, HTMLImageElement>();
const pendingLoads = new Map<string, Promise<HTMLImageElement>>();

export function getCachedImage(src: string): Promise<HTMLImageElement> {
  if (imageElementCache.has(src)) {
    const cached = imageElementCache.get(src)!;
    if (cached.complete && cached.naturalWidth > 0) {
      return Promise.resolve(cached);
    }
  }

  if (pendingLoads.has(src)) {
    return pendingLoads.get(src)!;
  }

  const promise = loadCorsSafeImageForCanvas(src)
    .then(({ img }) => {
      imageElementCache.set(src, img);
      pendingLoads.delete(src);
      return img;
    })
    .catch((err) => {
      pendingLoads.delete(src);
      throw err;
    });

  pendingLoads.set(src, promise);
  return promise;
}

/**
 * Resolves template image URL reliably (local asset, R2, or remote)
 */
export function resolveTemplateUrl(sub: SubmissionData): string {
  const rawTemplate =
    sub.program?.cardTemplateUrl ||
    sub.program?.cardTemplate ||
    (sub as any)?.cardTemplateUrl ||
    sub.cardTemplate ||
    '';

  const is25OctEvent = isOct25Invitation(sub, rawTemplate);

  if (is25OctEvent) {
    if (rawTemplate && rawTemplate.startsWith('http') && !rawTemplate.includes('card_template.png')) {
      return rawTemplate;
    }
    return CIRCULAR_TEMPLATE_25OCT_URL;
  }

  if (!rawTemplate || rawTemplate.includes('card_template.png')) {
    return CIRCULAR_TEMPLATE_25OCT_URL;
  }

  if (
    rawTemplate.startsWith('data:') ||
    rawTemplate.startsWith('http://') ||
    rawTemplate.startsWith('https://')
  ) {
    return rawTemplate;
  }

  if (rawTemplate.startsWith('/')) {
    return rawTemplate;
  }

  return `${API_BASE_URL}${rawTemplate}`;
}

export interface LoadedInvitationAssets {
  templateImg: CanvasImageSource;
  coupleImg: HTMLImageElement;
  templateImgSrc: string;
}

const processedTemplateCache = new Map<string, CanvasImageSource>();

/**
 * Resolves exact cutout bounds for a submission + template on the 576x1024 invitation canvas.
 */
function resolveCutoutRect(sub: SubmissionData, templateHint = '') {
  const is25Oct = isOct25Invitation(sub, templateHint);
  const hX = is25Oct ? 68 : (sub.program?.heartX ?? sub.heartX ?? 135);
  const hY = is25Oct ? 83 : (sub.program?.heartY ?? sub.heartY ?? 91);
  const hW = is25Oct ? 440 : (sub.program?.heartWidth ?? sub.heartWidth ?? 305);
  const hH = is25Oct ? 440 : (sub.program?.heartHeight ?? sub.heartHeight ?? 305);
  const isCircleCutout =
    sub.program?.photoShape === 'circle' ||
    is25Oct ||
    (sub.program?.photoShape !== 'rectangle' && sub.program?.photoShape !== 'heart' && hW > 0 && Math.abs(hW - hH) <= 10);
  return { is25Oct, hX, hY, hW, hH, isCircleCutout };
}

/**
 * Converts solid-white cutout areas in 3-channel RGB/WebP templates into transparent alpha pixels
 * (matching backend `invitationCard.service.js`), cached per template & cutout bounds for 60fps pan/zoom.
 */
function prepareTemplateSource(
  templateImg: HTMLImageElement,
  templateImgSrc: string,
  sub: SubmissionData
): CanvasImageSource {
  const { hX, hY, hW, hH } = resolveCutoutRect(sub, templateImgSrc);
  const shapeKey = sub.program?.photoShape || 'auto';
  const cacheKey = `${templateImgSrc}|${shapeKey}|${hX}|${hY}|${hW}|${hH}`;
  const cached = processedTemplateCache.get(cacheKey);
  if (cached) return cached;

  const width = 576;
  const height = 1024;
  const offscreen = document.createElement('canvas');
  offscreen.width = width;
  offscreen.height = height;
  const octx = offscreen.getContext('2d', { willReadFrequently: true });
  if (!octx) return templateImg;

  octx.drawImage(templateImg, 0, 0, width, height);

  const sx = Math.max(0, Math.floor(hX));
  const sy = Math.max(0, Math.floor(hY));
  const ex = Math.min(width, Math.ceil(hX + hW));
  const ey = Math.min(height, Math.ceil(hY + hH));
  const sw = ex - sx;
  const sh = ey - sy;

  if (sw <= 0 || sh <= 0) {
    processedTemplateCache.set(cacheKey, templateImg);
    return templateImg;
  }

  try {
    const imgData = octx.getImageData(sx, sy, sw, sh);
    const data = imgData.data;

    let hasNativeAlpha = false;
    for (let y = 0; y < sh && !hasNativeAlpha; y += 10) {
      for (let x = 0; x < sw; x += 10) {
        if (data[(y * sw + x) * 4 + 3] < 128) {
          hasNativeAlpha = true;
          break;
        }
      }
    }

    if (hasNativeAlpha) {
      processedTemplateCache.set(cacheKey, templateImg);
      return templateImg;
    }

    for (let i = 0; i < data.length; i += 4) {
      if (data[i] > 215 && data[i + 1] > 215 && data[i + 2] > 215) {
        data[i + 3] = 0;
      }
    }
    octx.putImageData(imgData, sx, sy);
    processedTemplateCache.set(cacheKey, offscreen);
    return offscreen;
  } catch {
    return templateImg;
  }
}

export function resolveCouplePhotoUrl(sub: SubmissionData): string {
  const photoPath = sub.couplePhoto || '/sample_couple.png';
  return photoPath.startsWith('data:') || photoPath.startsWith('blob:') || photoPath.startsWith('http')
    ? photoPath
    : photoPath.startsWith('/')
      ? photoPath
      : `${API_BASE_URL}${photoPath}`;
}

/**
 * Preload template and couple images once into memory cache so interactive pan/zoom redraws are synchronous (<2ms).
 */
export async function preloadInvitationAssets(sub: SubmissionData): Promise<LoadedInvitationAssets | null> {
  const templateImgSrc = resolveTemplateUrl(sub);
  if (!templateImgSrc) return null;

  const coupleImgSrc = resolveCouplePhotoUrl(sub);
  let effectiveTemplateSrc = templateImgSrc;
  const [rawTemplateImg, coupleImg] = await Promise.all([
    getCachedImage(templateImgSrc).catch(() => {
      effectiveTemplateSrc = CIRCULAR_TEMPLATE_25OCT_URL;
      return getCachedImage(CIRCULAR_TEMPLATE_25OCT_URL);
    }),
    getCachedImage(coupleImgSrc).catch(() => getCachedImage('/sample_couple.png'))
  ]);

  const templateImg = prepareTemplateSource(rawTemplateImg, effectiveTemplateSrc, sub);
  return { templateImg, coupleImg, templateImgSrc: effectiveTemplateSrc };
}

/**
 * Pure synchronous 2D canvas draw (<2ms) for smooth 60fps dragging and zooming without async pauses or JPEG encoding.
 */
export function drawInvitationFrameSync(
  canvas: HTMLCanvasElement,
  sub: SubmissionData,
  assets: LoadedInvitationAssets,
  userZoom: number = 1.0,
  userOffsetY: number = 0,
  userOffsetX: number = 0,
  userRotate: number = 0
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  if (canvas.width !== 576 || canvas.height !== 1024) {
    canvas.width = 576;
    canvas.height = 1024;
  }

  const { templateImg, coupleImg, templateImgSrc } = assets;
  const { hX, hY, hW, hH, isCircleCutout } = resolveCutoutRect(sub, templateImgSrc);

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const rawW = coupleImg.naturalWidth || coupleImg.width || 1;
  const rawH = coupleImg.naturalHeight || coupleImg.height || 1;
  const rotation = (((userRotate || 0) % 360) + 360) % 360;
  const isSideways = rotation === 90 || rotation === 270;
  const imgW = isSideways ? rawH : rawW;
  const imgH = isSideways ? rawW : rawH;
  const imgAspect = imgW / imgH;
  const holeAspect = hW / hH;

  let drawW = hW;
  let drawH = hH;
  if (imgAspect > holeAspect) {
    drawH = hH;
    drawW = hH * imgAspect;
  } else {
    drawW = hW;
    drawH = hW / imgAspect;
  }

  const bleedFactor = 1.06;
  drawW *= bleedFactor;
  drawH *= bleedFactor;

  const safeZoom = Math.max(0.5, userZoom || 1.0);
  const finalW = drawW * safeZoom;
  const finalH = drawH * safeZoom;

  const maxSafeShiftY = Math.max(0, Math.floor((finalH - hH) / 2) - 2);
  const rawPortraitShiftY = imgAspect < 0.9 ? Math.round(drawH * 0.16) : 0;
  const defaultPortraitShiftY = Math.min(rawPortraitShiftY, maxSafeShiftY);
  const holeCenterX = hX + hW / 2;
  const holeCenterY = hY + hH / 2;
  const rawFinalX = holeCenterX - finalW / 2 + (userOffsetX || 0);
  const rawFinalY = holeCenterY - finalH / 2 + defaultPortraitShiftY + (userOffsetY || 0);
  const finalX =
    (userOffsetX || 0) === 0 && finalW >= hW
      ? Math.min(hX, Math.max(hX + hW - finalW, rawFinalX))
      : rawFinalX;
  const finalY =
    (userOffsetY || 0) === 0 && finalH >= hH
      ? Math.min(hY, Math.max(hY + hH - finalH, rawFinalY))
      : rawFinalY;

  ctx.save();
  ctx.beginPath();
  if (isCircleCutout) {
    ctx.ellipse(holeCenterX, holeCenterY, hW / 2 + 2, hH / 2 + 2, 0, 0, Math.PI * 2);
  } else {
    ctx.rect(hX - 6, hY - 6, hW + 12, hH + 12);
  }
  ctx.clip();
  if (rotation !== 0) {
    const drawImgW = isSideways ? finalH : finalW;
    const drawImgH = isSideways ? finalW : finalH;
    ctx.translate(finalX + finalW / 2, finalY + finalH / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(coupleImg, -drawImgW / 2, -drawImgH / 2, drawImgW, drawImgH);
  } else {
    ctx.drawImage(coupleImg, finalX, finalY, finalW, finalH);
  }
  ctx.restore();

  ctx.drawImage(templateImg, 0, 0, canvas.width, canvas.height);
  drawTextDetails(ctx, sub);
}

/**
 * Render custom template card with hole cutout and perfectly fitted couple photo
 */
export const renderInvitationCard = async (
  canvas: HTMLCanvasElement,
  sub: SubmissionData,
  userZoom: number = 1.0,
  userOffsetY: number = 0,
  userOffsetX: number = 0,
  onComplete?: (dataUrl?: string, useDirect?: boolean) => void,
  options?: { skipExport?: boolean; userRotate?: number }
) => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  if (canvas.width !== 576 || canvas.height !== 1024) {
    canvas.width = 576;
    canvas.height = 1024;
  }

  try {
    const assets = await preloadInvitationAssets(sub);
    if (!assets) {
      await drawProceduralCard(canvas, ctx, sub, userZoom, userOffsetY, userOffsetX, onComplete || (() => {}));
      return;
    }

    drawInvitationFrameSync(canvas, sub, assets, userZoom, userOffsetY, userOffsetX, options?.userRotate || 0);

    if (options?.skipExport) {
      if (onComplete) onComplete(undefined, true);
      return;
    }

    let exportedUrl: string | undefined;
    try {
      exportedUrl = canvas.toDataURL('image/jpeg', 0.94);
    } catch {
      try {
        exportedUrl = canvas.toDataURL('image/png');
      } catch {
        exportedUrl = undefined;
      }
    }
    if (onComplete) {
      onComplete(exportedUrl, true);
    }
  } catch (err) {
    console.warn('[renderInvitationCard] Failed to render with images, using procedural fallback:', err);
    await drawProceduralCard(canvas, ctx, sub, userZoom, userOffsetY, userOffsetX, onComplete || (() => {}));
  }
};
