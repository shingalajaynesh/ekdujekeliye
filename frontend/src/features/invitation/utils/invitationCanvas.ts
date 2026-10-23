import { SubmissionData } from '../types';
import { formatToDDMMYYYY } from '@/utils/dateFormat';
import { API_BASE_URL } from '../../../config';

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
export const drawProceduralCard = (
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

  const coupleImg = new Image();
  const photoPath = sub.couplePhoto || '/sample_couple.png';
  const coupleImgSrc =
    photoPath.startsWith('data:') || photoPath.startsWith('http')
      ? photoPath
      : photoPath.startsWith('/')
        ? photoPath
        : `${API_BASE_URL}${photoPath}`;

  if (coupleImgSrc.startsWith('http')) coupleImg.crossOrigin = 'anonymous';

  coupleImg.onload = () => {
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

    drawTextDetails(ctx, sub);

    try {
      onComplete(canvas.toDataURL('image/png'), false);
    } catch {
      onComplete(undefined, true);
    }
  };

  coupleImg.onerror = () => {
    drawTextDetails(ctx, sub);
    try {
      onComplete(canvas.toDataURL('image/png'), false);
    } catch {
      onComplete(undefined, true);
    }
  };

  coupleImg.src = coupleImgSrc;
};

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
    return '/images/invitation_25oct.png';
  }

  if (!rawTemplate || rawTemplate.includes('card_template.png')) {
    return '/images/invitation_25oct.png';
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
export const renderInvitationCard = (
  canvas: HTMLCanvasElement,
  sub: SubmissionData,
  userZoom: number = 1.0,
  userOffsetY: number = 0,
  userOffsetX: number = 0,
  onComplete: (dataUrl?: string, useDirect?: boolean) => void
) => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  canvas.width = 576;
  canvas.height = 1024;

  const templateImgSrc = resolveTemplateUrl(sub);

  if (!templateImgSrc) {
    drawProceduralCard(canvas, ctx, sub, userZoom, userOffsetY, userOffsetX, onComplete);
    return;
  }

  const templateImg = new Image();
  if (templateImgSrc.startsWith('http')) {
    templateImg.crossOrigin = 'anonymous';
  }

  let templateRetried = false;
  templateImg.onerror = () => {
    if (!templateRetried && templateImgSrc.startsWith('http')) {
      templateRetried = true;
      templateImg.removeAttribute('crossOrigin');
      templateImg.src =
        templateImgSrc + (templateImgSrc.includes('?') ? '&' : '?') + 'nocache=' + Date.now();
    } else if (templateImgSrc !== '/images/invitation_25oct.png') {
      templateImg.src = '/images/invitation_25oct.png';
    } else {
      drawProceduralCard(canvas, ctx, sub, userZoom, userOffsetY, userOffsetX, onComplete);
    }
  };

  templateImg.onload = () => {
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

    // Prepare couple photo
    const coupleImg = new Image();
    const photoPath = sub.couplePhoto || '/sample_couple.png';
    const coupleImgSrc =
      photoPath.startsWith('data:') || photoPath.startsWith('http')
        ? photoPath
        : photoPath.startsWith('/')
          ? photoPath
          : `${API_BASE_URL}${photoPath}`;

    if (coupleImgSrc.startsWith('http')) {
      coupleImg.crossOrigin = 'anonymous';
    }

    const drawFinalCard = () => {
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

      // Add a baseline 6% bleed around the hole so rounded corners and soft glows
      // never expose any white/empty border around the photo
      const bleedFactor = 1.06;
      drawW *= bleedFactor;
      drawH *= bleedFactor;

      // Safe zoom: normal zoom is 1.0 (full cover fit); clamped to at least 0.85
      const safeZoom = Math.max(0.85, userZoom || 1.0);
      const finalW = drawW * safeZoom;
      const finalH = drawH * safeZoom;

      // Center photo inside the hole
      const holeCenterX = hX + hW / 2;
      const holeCenterY = hY + hH / 2;
      const finalX = holeCenterX - finalW / 2 + (userOffsetX || 0);
      const finalY = holeCenterY - finalH / 2 + (userOffsetY || 0);

      // 1. Draw photo under the hole with circular clip for 25-Oct or generous bleed clipping box
      ctx.save();
      ctx.beginPath();
      if (is25Oct) {
        const radius = (hW / 2) + 6;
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

      // 4. Complete render
      try {
        const dataUrl = canvas.toDataURL('image/png', 0.98);
        onComplete(dataUrl, false);
      } catch {
        onComplete(undefined, true);
      }
    };

    coupleImg.onload = () => drawFinalCard();

    let coupleRetried = false;
    coupleImg.onerror = () => {
      if (!coupleRetried && coupleImgSrc.startsWith('http')) {
        coupleRetried = true;
        coupleImg.removeAttribute('crossOrigin');
        coupleImg.src =
          coupleImgSrc + (coupleImgSrc.includes('?') ? '&' : '?') + 'nocache=' + Date.now();
      } else {
        // Fall back to sample couple photo
        coupleImg.src = '/sample_couple.png';
      }
    };

    coupleImg.src = coupleImgSrc;
  };

  templateImg.src = templateImgSrc;
};
