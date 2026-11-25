import { SubmissionData } from '../types';
import { formatToDDMMYYYY } from '@/utils/dateFormat';
import { API_BASE_URL } from '../../../config';
import { loadCorsSafeImageForCanvas } from '../../../utils/canvasMediaDownload';

/**
 * Draw Gold CPL Number on Card Canvas
 */
export const drawTextDetails = (ctx: CanvasRenderingContext2D, sub: SubmissionData) => {
  ctx.save();
  const is25Oct =
    sub.program?.id === 'prog-25oct-mega-seminar-2026' ||
    sub.programId === 'prog-25oct-mega-seminar-2026' ||
    (sub.program?.name && /25 October|World Record/i.test(sub.program.name)) ||
    sub.inquiryId?.startsWith('EKDL-');

  const hX = is25Oct ? 68 : (sub.program?.heartX ?? sub.heartX ?? 135);
  const hY = is25Oct ? 83 : (sub.program?.heartY ?? sub.heartY ?? 91);
  const hW = is25Oct ? 440 : (sub.program?.heartWidth ?? sub.heartWidth ?? 305);

  const textX = hX + hW / 2;
  const textY = is25Oct ? 65 : Math.max(32, hY - 20);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Dark outline for crisp contrast
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = is25Oct ? 4 : 6;
  ctx.lineJoin = 'round';
  ctx.font = is25Oct
    ? 'bold 24px "Plus Jakarta Sans", "Inter", system-ui, -apple-system, sans-serif'
    : 'bold 28px "Plus Jakarta Sans", "Inter", system-ui, -apple-system, sans-serif';
  ctx.strokeText(sub.inquiryId, textX, textY);

  // Gold text fill with gradient sheen
  ctx.fillStyle = '#D4AF37';
  ctx.fillText(sub.inquiryId, textX, textY);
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
  if (eventDateStr && !eventDateStr.includes('TBD')) {
    ctx.font = 'bold 15px sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(`Date: ${eventDateStr} • Surat`, canvas.width / 2, 102);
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

  const is25OctEvent =
    sub.program?.id === 'prog-25oct-mega-seminar-2026' ||
    sub.programId === 'prog-25oct-mega-seminar-2026' ||
    (sub.program?.name && /25 October|World Record/i.test(sub.program.name)) ||
    sub.inquiryId?.startsWith('EKDL-') ||
    rawTemplate.includes('25oct');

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

/**
 * Render custom template card with hole cutout and perfectly fitted couple photo
 */
export const renderInvitationCard = async (
  canvas: HTMLCanvasElement,
  sub: SubmissionData,
  userZoom: number = 1.0,
  userOffsetY: number = 0,
  userOffsetX: number = 0,
  onComplete?: (dataUrl?: string, useDirect?: boolean) => void
) => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  if (canvas.width !== 576 || canvas.height !== 1024) {
    canvas.width = 576;
    canvas.height = 1024;
  }

  const templateImgSrc = resolveTemplateUrl(sub);
  if (!templateImgSrc) {
    drawProceduralCard(canvas, ctx, sub, userZoom, userOffsetY, userOffsetX, onComplete || (() => {}));
    return;
  }

  const photoPath = sub.couplePhoto || '/sample_couple.png';
  const coupleImgSrc =
    photoPath.startsWith('data:') || photoPath.startsWith('http')
      ? photoPath
      : photoPath.startsWith('/')
        ? photoPath
        : `${API_BASE_URL}${photoPath}`;

  try {
    const [templateImg, coupleImg] = await Promise.all([
      getCachedImage(templateImgSrc).catch(() => getCachedImage(CIRCULAR_TEMPLATE_25OCT_URL)),
      getCachedImage(coupleImgSrc).catch(() => getCachedImage('/sample_couple.png'))
    ]);

    // Determine hole coordinates:
    // For 25 Oct World Record (576x1024), transparent circular cutout is at [68, 83, 440, 440]
    const is25Oct =
      templateImgSrc.includes('25oct') ||
      sub.program?.id === 'prog-25oct-mega-seminar-2026' ||
      sub.inquiryId?.startsWith('EKDL-');

    const hX = is25Oct ? 68 : (sub.program?.heartX ?? sub.heartX ?? 135);
    const hY = is25Oct ? 83 : (sub.program?.heartY ?? sub.heartY ?? 91);
    const hW = is25Oct ? 440 : (sub.program?.heartWidth ?? sub.heartWidth ?? 305);
    const hH = is25Oct ? 440 : (sub.program?.heartHeight ?? sub.heartHeight ?? 305);

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const imgW = coupleImg.naturalWidth || coupleImg.width || 1;
    const imgH = coupleImg.naturalHeight || coupleImg.height || 1;
    const imgAspect = imgW / imgH;
    const holeAspect = hW / hH;

    // Base cover scale calculation:
    // Ensure the photo completely fills the hole in both dimensions with zero gaps
    let drawW = hW;
    let drawH = hH;

    if (imgAspect > holeAspect) {
      drawH = hH;
      drawW = hH * imgAspect;
    } else {
      drawW = hW;
      drawH = hW / imgAspect;
    }

    // Baseline 6% bleed around the hole for crisp edge antialiasing
    const bleedFactor = 1.06;
    drawW *= bleedFactor;
    drawH *= bleedFactor;

    // Safe zoom: normal zoom is 1.0; clamped to at least 0.85
    const safeZoom = Math.max(0.85, userZoom || 1.0);
    const finalW = drawW * safeZoom;
    const finalH = drawH * safeZoom;

    // Center photo inside the hole
    // For vertical portrait photos (imgAspect < 0.9), faces naturally sit in the upper 20%-35% of the frame.
    // Apply automatic portrait face centering shift so heads and faces are never cut off by default.
    const defaultPortraitShiftY = imgAspect < 0.9 ? Math.round(drawH * 0.20) : 0;
    const holeCenterX = hX + hW / 2;
    const holeCenterY = hY + hH / 2;
    const finalX = holeCenterX - finalW / 2 + (userOffsetX || 0);
    const finalY = holeCenterY - finalH / 2 + defaultPortraitShiftY + (userOffsetY || 0);

    // 1. Draw photo under the hole with circular clip for 25-Oct circular frame
    ctx.save();
    ctx.beginPath();
    if (is25Oct) {
      const radius = (hW / 2) + 2;
      ctx.arc(holeCenterX, holeCenterY, radius, 0, Math.PI * 2);
    } else {
      ctx.rect(hX - 35, hY - 35, hW + 70, hH + 70);
    }
    ctx.clip();
    ctx.drawImage(coupleImg, finalX, finalY, finalW, finalH);
    ctx.restore();

    // 2. Draw template frame overlay on top
    ctx.drawImage(templateImg, 0, 0, canvas.width, canvas.height);

    // 3. Draw CPL Number / Inquiry ID in gold
    drawTextDetails(ctx, sub);

    // 4. Complete render with exportable data URL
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
