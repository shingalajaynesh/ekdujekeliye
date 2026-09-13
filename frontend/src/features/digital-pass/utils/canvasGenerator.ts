import { PassData } from '../types';
import { formatToDDMMYYYY } from '@/utils/dateFormat';
import { API_BASE_URL } from '../../../config';

/**
 * Render high-resolution 720x1260 Digital Pass Canvas
 */
export const generatePassCanvas = async (
  data: PassData,
  qrSrc: string
): Promise<HTMLCanvasElement> => {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context not available');

  const width = 720;
  const height = 1260;
  canvas.width = width;
  canvas.height = height;

  // 1. Overall Background
  ctx.fillStyle = '#FAF9F6';
  ctx.fillRect(0, 0, width, height);

  // Helper: Rounded Rectangle
  const drawRoundRect = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  };

  // 2. Outer Card with Rounded Corners
  const cardX = 30;
  const cardY = 30;
  const cardW = width - 60;
  const cardH = height - 60;
  const cardRadius = 32;

  ctx.save();
  drawRoundRect(cardX, cardY, cardW, cardH, cardRadius);
  ctx.clip();

  // Fill Card Background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(cardX, cardY, cardW, cardH);

  // 3. Header Gradient
  const headerH = 220;
  const headerGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + headerH);
  headerGrad.addColorStop(0, '#9f1239'); // rose-700
  headerGrad.addColorStop(0.5, '#be123c'); // rose-600
  headerGrad.addColorStop(1, '#b45309'); // amber-700
  ctx.fillStyle = headerGrad;
  ctx.fillRect(cardX, cardY, cardW, headerH);

  // Top Subtitle
  ctx.fillStyle = '#fecdd3';
  ctx.font = 'bold 15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('OFFICIAL GATE ENTRY PASS', width / 2, 75);

  // Main Title
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 34px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('EK DUJE KE LIYE', width / 2, 118);

  // Tagline
  ctx.fillStyle = '#ffe4e6';
  ctx.font = '500 16px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('A Special Program for Couples', width / 2, 146);

  // Status Pill: ENTRY APPROVED
  const pillW = 210;
  const pillH = 34;
  const pillX = (width - pillW) / 2;
  const pillY = 170;
  ctx.fillStyle = '#10b981';
  drawRoundRect(pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('✓  ENTRY APPROVED', width / 2, pillY + 22);

  ctx.restore(); // Restore from card clip

  // Card border
  ctx.strokeStyle = '#e5e7eb';
  ctx.lineWidth = 2;
  drawRoundRect(cardX, cardY, cardW, cardH, cardRadius);
  ctx.stroke();

  // 4. Hero Registration Number Box
  const regX = 60;
  const regY = 275;
  const regW = width - 120;
  const regH = 125;
  ctx.fillStyle = '#fffbeb'; // amber-50
  drawRoundRect(regX, regY, regW, regH, 20);
  ctx.fill();
  ctx.strokeStyle = '#fcd34d'; // amber-300
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#78350f'; // amber-900
  ctx.font = '900 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('REGISTRATION NUMBER', width / 2, regY + 30);

  ctx.fillStyle = '#451a03'; // amber-950
  ctx.font = '900 48px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(data.inquiryId, width / 2, regY + 82);

  ctx.fillStyle = '#92400e';
  ctx.font = '600 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('Please present this number or QR code at entry', width / 2, regY + 108);

  // 5. Couple Details Row
  const coupleBoxY = 420;
  const coupleBoxH = 95;
  ctx.fillStyle = '#fafaf9'; // stone-50
  drawRoundRect(regX, coupleBoxY, regW, coupleBoxH, 18);
  ctx.fill();
  ctx.strokeStyle = '#e7e5e4';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Try loading couple photo safely without tainting canvas
  let coupleImgLoaded = false;
  if (data.couplePhoto) {
    try {
      const photoPath = data.couplePhoto;
      const cImg = new Image();
      cImg.crossOrigin = 'anonymous';
      await new Promise<void>((res) => {
        cImg.onload = () => {
          const photoX = regX + 15;
          const photoY = coupleBoxY + 12;
          const photoSize = 71;
          ctx.save();
          drawRoundRect(photoX, photoY, photoSize, photoSize, 14);
          ctx.clip();
          ctx.drawImage(cImg, photoX, photoY, photoSize, photoSize);
          ctx.restore();
          ctx.strokeStyle = '#d6d3d1';
          ctx.lineWidth = 1;
          drawRoundRect(photoX, photoY, photoSize, photoSize, 14);
          ctx.stroke();
          coupleImgLoaded = true;
          res();
        };
        cImg.onerror = () => res(); // Never fail the pass generation
        cImg.src =
          photoPath.startsWith('data:') || photoPath.startsWith('http')
            ? photoPath
            : `${API_BASE_URL}${photoPath.startsWith('/') ? photoPath : `/${photoPath}`}`;
      });
    } catch (_) {}
  }

  if (!coupleImgLoaded) {
    const photoX = regX + 15;
    const photoY = coupleBoxY + 12;
    const photoSize = 71;
    ctx.fillStyle = '#ffe4e6';
    drawRoundRect(photoX, photoY, photoSize, photoSize, 14);
    ctx.fill();
    ctx.fillStyle = '#be123c';
    ctx.font = 'bold 20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('EDKL', photoX + photoSize / 2, photoY + 44);
  }

  // Couple Name
  ctx.textAlign = 'left';
  ctx.fillStyle = '#be123c';
  ctx.font = '900 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('ADMIT COUPLE', regX + 105, coupleBoxY + 38);

  ctx.fillStyle = '#1c1917';
  ctx.font = 'bold 22px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  const coupleText =
    data.coupleName.length > 28 ? data.coupleName.substring(0, 27) + '…' : data.coupleName;
  ctx.fillText(coupleText, regX + 105, coupleBoxY + 70);

  // 6. Seminar Details Box
  const evBoxY = 535;
  const evBoxH = 135;
  ctx.fillStyle = '#fafaf9';
  drawRoundRect(regX, evBoxY, regW, evBoxH, 18);
  ctx.fill();
  ctx.strokeStyle = '#e7e5e4';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#1c1917';
  ctx.font = 'bold 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  const progText =
    data.programName.length > 38 ? data.programName.substring(0, 37) + '…' : data.programName;
  ctx.fillText(progText, regX + 22, evBoxY + 36);

  ctx.fillStyle = '#44403c';
  ctx.font = '600 15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(
    `📅  ${formatToDDMMYYYY(data.programDate)}    •    ⏰  ${data.programTime}`,
    regX + 22,
    evBoxY + 74
  );

  ctx.fillStyle = '#57534e';
  ctx.font = '500 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  const venueText = data.venue.length > 44 ? data.venue.substring(0, 43) + '…' : data.venue;
  ctx.fillText(`📍  ${venueText}`, regX + 22, evBoxY + 110);

  // 7. QR Code Box
  const qrBoxW = 400;
  const qrBoxH = 370;
  const qrBoxX = (width - qrBoxW) / 2;
  const qrBoxY = 690;
  ctx.fillStyle = '#FFFFFF';
  drawRoundRect(qrBoxX, qrBoxY, qrBoxW, qrBoxH, 24);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Draw QR Code
  if (qrSrc) {
    const qrImg = new Image();
    await new Promise<void>((res) => {
      qrImg.onload = () => {
        const qrSize = 280;
        const qrImgX = (width - qrSize) / 2;
        const qrImgY = qrBoxY + 25;
        ctx.drawImage(qrImg, qrImgX, qrImgY, qrSize, qrSize);
        res();
      };
      qrImg.onerror = () => res();
      qrImg.src = qrSrc;
    });
  }

  ctx.fillStyle = '#78716c';
  ctx.font = '800 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SCAN AT GATE ENTRANCE', width / 2, qrBoxY + 340);

  // 8. Security & Info Footer
  ctx.fillStyle = '#78716c';
  ctx.font = '600 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(`Pass Security ID: ${data.passId}`, width / 2, 1095);

  ctx.fillStyle = '#a8a29e';
  ctx.font = '500 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(
    'Valid for admission of registered couple only • Please keep screen brightness high',
    width / 2,
    1125
  );

  ctx.fillStyle = '#d6d3d1';
  ctx.font = 'bold 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('© 2026 Ek Duje Ke Liye • All Rights Reserved', width / 2, 1152);

  return canvas;
};
