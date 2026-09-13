import { SubmissionData } from '../types';
import { formatToDDMMYYYY } from '@/utils/dateFormat';
import { API_BASE_URL } from '../../../config';

/**
 * Draw Gold CPL Number on Card Canvas
 */
export const drawTextDetails = (ctx: CanvasRenderingContext2D, sub: SubmissionData) => {
  ctx.save();
  const hX = sub.program?.heartX ?? sub.heartX ?? 157;
  const hY = sub.program?.heartY ?? sub.heartY ?? 91;
  const hW = sub.program?.heartWidth ?? sub.heartWidth ?? 260;

  const textX = hX + hW / 2;
  const textY = Math.max(32, hY - 18);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Dark outline for contrast
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.font = 'bold 30px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
  ctx.strokeText(sub.inquiryId, textX, textY);

  // Gold text fill
  ctx.fillStyle = '#D4AF37';
  ctx.fillText(sub.inquiryId, textX, textY);
  ctx.restore();
};

/**
 * Render procedural fallback card when no custom template is uploaded
 */
export const drawProceduralCard = (
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  sub: SubmissionData,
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
    ctx.drawImage(coupleImg, cX - radius, cY - radius, radius * 2, radius * 2);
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
 * Render custom template card with heart cutout and adjusted couple photo
 */
export const renderInvitationCard = (
  canvas: HTMLCanvasElement,
  sub: SubmissionData,
  userZoom: number,
  userOffsetY: number,
  onComplete: (dataUrl?: string, useDirect?: boolean) => void
) => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  canvas.width = 576;
  canvas.height = 1024;

  const rawTemplate =
    sub.program?.cardTemplateUrl ||
    sub.program?.cardTemplate ||
    (sub as any)?.cardTemplateUrl ||
    sub.cardTemplate ||
    '';
  const templatePath = rawTemplate.includes('card_template.png') ? '' : rawTemplate;
  const templateImgSrc = templatePath
    ? templatePath.startsWith('data:') || templatePath.startsWith('http')
      ? templatePath
      : templatePath.startsWith('/')
        ? templatePath
        : `${API_BASE_URL}${templatePath}`
    : '';

  if (!templateImgSrc) {
    drawProceduralCard(canvas, ctx, sub, onComplete);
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
    } else {
      drawProceduralCard(canvas, ctx, sub, onComplete);
    }
  };

  templateImg.onload = () => {
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = canvas.width;
    tempCanvas.height = canvas.height;
    const tempCtx = tempCanvas.getContext('2d');
    if (!tempCtx) return;

    tempCtx.drawImage(templateImg, 0, 0, canvas.width, canvas.height);

    const hX = sub.program?.heartX ?? sub.heartX ?? 157;
    const hY = sub.program?.heartY ?? sub.heartY ?? 91;
    const hW = sub.program?.heartWidth ?? sub.heartWidth ?? 260;
    const hH = sub.program?.heartHeight ?? sub.heartHeight ?? 312;

    try {
      const imgData = tempCtx.getImageData(hX, hY, hW, hH);
      const data = imgData.data;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        if (r > 220 && g > 220 && b > 220) {
          data[i + 3] = 0;
        }
      }
      tempCtx.putImageData(imgData, hX, hY);
    } catch (e) {
      console.warn('Transparency fallback:', e);
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);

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
      const imgW = coupleImg.width || 1;
      const imgH = coupleImg.height || 1;
      const imgAspect = imgW / imgH;
      const heartAspect = hW / hH;
      let drawW = hW;
      let drawH = hH;
      let offsetX = 0;
      let offsetY = 0;

      if (imgAspect > heartAspect) {
        drawW = hH * imgAspect;
        offsetX = -(drawW - hW) / 2;
      } else {
        drawH = hW / imgAspect;
        offsetY = -(drawH - hH) / 2;
      }

      const zoom = userZoom;
      const finalW = drawW * zoom;
      const finalH = drawH * zoom;
      const finalOffsetX = offsetX - (finalW - drawW) / 2;
      const finalOffsetY = offsetY - (finalH - drawH) / 2 + userOffsetY;

      ctx.save();
      ctx.beginPath();
      ctx.rect(hX, hY, hW, hH);
      ctx.clip();
      ctx.drawImage(coupleImg, hX + finalOffsetX, hY + finalOffsetY, finalW, finalH);
      ctx.restore();

      ctx.drawImage(tempCanvas, 0, 0);
      drawTextDetails(ctx, sub);

      try {
        onComplete(canvas.toDataURL('image/png'), false);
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
        ctx.drawImage(tempCanvas, 0, 0);
        drawTextDetails(ctx, sub);
        try {
          onComplete(canvas.toDataURL('image/png'), false);
        } catch {
          onComplete(undefined, true);
        }
      }
    };
    coupleImg.src = coupleImgSrc;
  };

  templateImg.src = templateImgSrc;
};
