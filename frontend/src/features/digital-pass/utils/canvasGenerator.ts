import { PassData } from '../types';
import { formatToDDMMYYYY } from '@/utils/dateFormat';
import { API_BASE_URL } from '../../../config';
import { resolveTierTheme } from './tierTheme';

/**
 * Universal Digital Pass Canvas Generator
 * Automatically renders:
 *  - Luxury Physical Ticket-Stub for Surat 2026 Mega Event & Zoned Events
 *  - Classic Pass Canvas for all 19+ Bhavnagar and older production events
 */
export const generatePassCanvas = async (
  data: PassData,
  qrSrc: string
): Promise<HTMLCanvasElement> => {
  try {
    const canvas =
      data.isMegaEvent || data.zoneName || data.zoneId
        ? await generateMegaEventTicketCanvas(data, qrSrc, true)
        : await generateClassicPassCanvas(data, qrSrc, true);

    // Verify canvas is not tainted by attempting export
    canvas.toDataURL('image/png');
    return canvas;
  } catch (err: any) {
    console.warn(
      '[CanvasGenerator] Canvas export failed or was tainted by external photo, re-rendering with safe clean avatar:',
      err?.message || err
    );
    // Bulletproof fallback: re-render with clean monogram avatar to guarantee toDataURL / toBlob works
    return data.isMegaEvent || data.zoneName || data.zoneId
      ? await generateMegaEventTicketCanvas({ ...data, couplePhoto: undefined }, qrSrc, false)
      : await generateClassicPassCanvas({ ...data, couplePhoto: undefined }, qrSrc, false);
  }
};

/**
 * 1. MEGA EVENT TICKET STUB CANVAS (Surat 2026 World Record Couple Seminar & Zoned Events)
 * Dynamic category colors, luxury ticket aesthetics, without venue kit strip
 */
async function generateMegaEventTicketCanvas(
  data: PassData,
  qrSrc: string,
  allowPhoto: boolean = true
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context not available');

  const theme = resolveTierTheme(data);
  const width = 720;
  const height = 1200;
  canvas.width = width;
  canvas.height = height;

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

  // 1. Overall Canvas Background (Warm Luxury Cardstock)
  ctx.fillStyle = '#FAF8F5';
  ctx.fillRect(0, 0, width, height);

  // 2. Main Ticket Card Outer Boundary
  const cardX = 24;
  const cardY = 24;
  const cardW = width - 48;
  const cardH = height - 48;
  const cardRadius = 24;

  ctx.save();
  drawRoundRect(cardX, cardY, cardW, cardH, cardRadius);
  ctx.clip();

  // White Card Interior
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(cardX, cardY, cardW, cardH);

  // 3. Royal Header Banner with Category Gradient
  const headerH = 175;
  const headerGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + headerH);
  headerGrad.addColorStop(0, theme.canvas.headerBgStart);
  headerGrad.addColorStop(1, theme.canvas.headerBgEnd);
  ctx.fillStyle = headerGrad;
  ctx.fillRect(cardX, cardY, cardW, headerH);

  // Category Foil Trim Line below Header
  ctx.fillStyle = theme.canvas.trimColor;
  ctx.fillRect(cardX, cardY + headerH - 3, cardW, 3);

  const rawGate = String(data.gate || '').trim();
  const hasGate = Boolean(rawGate);
  const gateText = rawGate.toUpperCase();

  // Header Subtitle
  ctx.fillStyle = theme.canvas.subColor;
  ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    `${hasGate ? 'OFFICIAL GATE ENTRY PASS' : 'OFFICIAL ENTRY PASS'}  •  ${data.isMegaEvent ? 'SURAT 2026' : 'EK DUJE KE LIYE'}`,
    width / 2,
    cardY + 38
  );

  // Main Brand Title
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 32px Georgia, "Times New Roman", serif';
  ctx.fillText('EK DUJE KE LIYE', width / 2, cardY + 80);

  // Event Subtitle
  ctx.fillStyle = '#F5EBE6';
  ctx.font = '500 15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(
    data.isRecordAttempt || data.isMegaEvent
      ? 'World Record Couple Seminar  •  Mr. Manish Vaghasiya'
      : (data.programName || 'A Special Program for Couples  •  Mr. Manish Vaghasiya'),
    width / 2,
    cardY + 110
  );

  // Verified Admission Tag
  const tagW = 240;
  const tagH = 26;
  const tagX = (width - tagW) / 2;
  const tagY = cardY + 128;
  ctx.fillStyle = '#10B981';
  drawRoundRect(tagX, tagY, tagW, tagH, 6);
  ctx.fill();
  ctx.strokeStyle = '#34D399';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('OFFICIAL ADMISSION CONFIRMED', width / 2, tagY + 17);

  // 4. Designated Gate & Pass Number Block
  const blockY = cardY + headerH;
  const blockH = 125;
  ctx.fillStyle = '#181512';
  ctx.fillRect(cardX, blockY, cardW, blockH);

  if (hasGate) {
    // Gate on Left
    ctx.textAlign = 'left';
    ctx.fillStyle = '#A8A29E';
    ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('DESIGNATED ENTRANCE', cardX + 28, blockY + 32);

    ctx.fillStyle = theme.canvas.gateColor;
    if (gateText.length > 20) {
      ctx.font = '900 17px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    } else if (gateText.length > 14) {
      ctx.font = '900 21px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    } else {
      ctx.font = '900 26px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    }
    ctx.fillText(gateText, cardX + 28, blockY + 68);

    // Vertical Separator
    ctx.fillStyle = '#38332E';
    ctx.fillRect(width / 2, blockY + 18, 1.5, blockH - 36);

    // Pass Number on Right
    ctx.textAlign = 'left';
    ctx.fillStyle = '#A8A29E';
    ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('PASS NUMBER', width / 2 + 24, blockY + 32);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 22px Courier New, monospace, sans-serif';
    ctx.fillText(data.inquiryId, width / 2 + 24, blockY + 68);
  } else {
    // Pass Number on Left, Admits on Right when event has no separate gate names
    ctx.textAlign = 'left';
    ctx.fillStyle = '#A8A29E';
    ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('OFFICIAL PASS NUMBER', cardX + 28, blockY + 32);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 26px Courier New, monospace, sans-serif';
    ctx.fillText(data.inquiryId, cardX + 28, blockY + 68);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#A8A29E';
    ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('ADMITS', cardX + cardW - 28, blockY + 32);

    ctx.fillStyle = theme.canvas.gateColor;
    ctx.font = '900 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('1 COUPLE (2 ADULTS)', cardX + cardW - 28, blockY + 66);
    ctx.textAlign = 'left';
  }

  // Tier Sub-strip
  const tierStripY = blockY + 84;
  ctx.fillStyle = '#24201D';
  ctx.fillRect(cardX, tierStripY, cardW, blockH - 84);

  const tierName = (data.zoneName || theme.name).toUpperCase();
  const badgeText = (data.zoneBadge || theme.badge).toUpperCase();

  ctx.fillStyle = theme.canvas.trimColor;
  ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(`CATEGORY: ${tierName}`, cardX + 28, tierStripY + 25);

  // Badge tag
  const badgeWidth = ctx.measureText(badgeText).width + 16;
  const badgeX = cardX + 28 + ctx.measureText(`CATEGORY: ${tierName}`).width + 12;
  ctx.fillStyle = theme.canvas.badgeBg;
  drawRoundRect(badgeX, tierStripY + 10, badgeWidth, 20, 4);
  ctx.fill();

  ctx.fillStyle = theme.canvas.badgeText;
  ctx.font = 'bold 10px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(badgeText, badgeX + 8, tierStripY + 24);

  if (data.zonePrice) {
    ctx.textAlign = 'right';
    ctx.fillStyle = theme.canvas.trimColor;
    ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(`₹${data.zonePrice.toLocaleString('en-IN')} (COUPLE PASS)`, cardX + cardW - 28, tierStripY + 25);
  }

  // Restore outer card clipping before punch cutouts
  ctx.restore();

  // 5. Physical Ticket Punch Cutout Notches
  const notchY = blockY + blockH + 12;
  const notchRadius = 16;

  // Left notch cutout
  ctx.fillStyle = '#FAF8F5';
  ctx.beginPath();
  ctx.arc(cardX, notchY, notchRadius, -Math.PI / 2, Math.PI / 2);
  ctx.fill();
  ctx.strokeStyle = '#292524';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Right notch cutout
  ctx.beginPath();
  ctx.arc(cardX + cardW, notchY, notchRadius, Math.PI / 2, (3 * Math.PI) / 2);
  ctx.fill();
  ctx.stroke();

  // Dashed perforation line across ticket
  ctx.save();
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = '#A8A29E';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cardX + notchRadius + 4, notchY);
  ctx.lineTo(cardX + cardW - notchRadius - 4, notchY);
  ctx.stroke();
  ctx.restore();

  // 6. Couple Portrait & Name Box
  const coupleY = notchY + 24;
  const coupleH = 110;
  const coupleW = cardW - 40;
  const coupleX = cardX + 20;

  ctx.fillStyle = '#FFFFFF';
  drawRoundRect(coupleX, coupleY, coupleW, coupleH, 14);
  ctx.fill();
  ctx.strokeStyle = '#E2E0D8';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Couple Photo
  const photoSize = 82;
  const photoX = coupleX + 14;
  const photoY = coupleY + 14;

  let imgLoaded = false;
  if (allowPhoto && data.couplePhoto) {
    try {
      const cImg = new Image();
      cImg.crossOrigin = 'anonymous';
      await new Promise<void>((resolve) => {
        cImg.onload = () => {
          ctx.save();
          drawRoundRect(photoX, photoY, photoSize, photoSize, 10);
          ctx.clip();
          ctx.drawImage(cImg, photoX, photoY, photoSize, photoSize);
          ctx.restore();

          // Border around photo
          ctx.strokeStyle = theme.canvas.photoRing;
          ctx.lineWidth = 2.5;
          drawRoundRect(photoX, photoY, photoSize, photoSize, 10);
          ctx.stroke();
          imgLoaded = true;
          resolve();
        };
        cImg.onerror = () => resolve();
        cImg.src =
          data.couplePhoto!.startsWith('data:') || data.couplePhoto!.startsWith('http')
            ? data.couplePhoto!
            : `${API_BASE_URL}${data.couplePhoto!.startsWith('/') ? data.couplePhoto : `/${data.couplePhoto}`}`;
      });
    } catch (_) {}
  }

  if (!imgLoaded) {
    ctx.fillStyle = theme.canvas.headerBgStart;
    drawRoundRect(photoX, photoY, photoSize, photoSize, 10);
    ctx.fill();
    ctx.strokeStyle = theme.canvas.photoRing;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = theme.canvas.trimColor;
    ctx.font = 'bold 20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('EDKL', photoX + photoSize / 2, photoY + 50);
  }

  // Couple Name Details
  ctx.textAlign = 'left';
  ctx.fillStyle = theme.canvas.accent;
  ctx.font = 'bold 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('ADMIT ONE COUPLE (2 ATTENDEES)', photoX + photoSize + 16, coupleY + 36);

  ctx.fillStyle = '#1E1B18';
  ctx.font = 'bold 22px Georgia, "Times New Roman", serif';
  const nameStr = (data.coupleName || 'Respected Couple').trim();
  const maxLen = 26;
  const nameTruncated = nameStr.length > maxLen ? `${nameStr.slice(0, maxLen - 1)}…` : nameStr;
  ctx.fillText(nameTruncated, photoX + photoSize + 16, coupleY + 68);

  ctx.fillStyle = '#78716C';
  ctx.font = '500 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('World Record Registered Participant', photoX + photoSize + 16, coupleY + 92);

  // 7. Seminar Date & Venue Details
  const eventY = coupleY + coupleH + 16;
  const eventH = 92;
  ctx.fillStyle = '#FAF9F6';
  drawRoundRect(coupleX, eventY, coupleW, eventH, 12);
  ctx.fill();
  ctx.strokeStyle = '#E2E0D8';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#1E1B18';
  ctx.font = 'bold 15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(data.programName, coupleX + 18, eventY + 28);

  ctx.fillStyle = '#44403C';
  ctx.font = '600 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(
    `DATE: ${formatToDDMMYYYY(data.programDate)}   •   TIME: ${data.programTime}`,
    coupleX + 18,
    eventY + 54
  );

  ctx.fillStyle = '#78716C';
  ctx.font = '500 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  const vText = data.venue.length > 50 ? `${data.venue.slice(0, 49)}…` : data.venue;
  ctx.fillText(`VENUE: ${vText}`, coupleX + 18, eventY + 77);

  // 8. Check-in QR Code Box
  const qrBoxY = eventY + eventH + 18;
  const qrBoxH = 345;
  ctx.fillStyle = '#FFFFFF';
  drawRoundRect(coupleX, qrBoxY, coupleW, qrBoxH, 16);
  ctx.fill();
  ctx.strokeStyle = '#D6D3D1';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // QR Code Image
  if (qrSrc) {
    const qrImg = new Image();
    await new Promise<void>((resolve) => {
      qrImg.onload = () => {
        const qrSize = 220;
        const qrImgX = (width - qrSize) / 2;
        const qrImgY = qrBoxY + 18;
        ctx.drawImage(qrImg, qrImgX, qrImgY, qrSize, qrSize);
        resolve();
      };
      qrImg.onerror = () => resolve();
      qrImg.src = qrSrc;
    });
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#1E1B18';
  ctx.font = '900 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(
    hasGate ? `PRESENT FOR CHECK-IN AT ${gateText}` : 'PRESENT QR FOR CHECK-IN AT VENUE ENTRY',
    width / 2,
    qrBoxY + 276
  );

  ctx.fillStyle = '#78716C';
  ctx.font = 'bold 11px Courier New, monospace, sans-serif';
  ctx.fillText(`SECURITY TOKEN: ${data.passId}`, width / 2, qrBoxY + 300);

  ctx.fillStyle = '#A8A29E';
  ctx.font = 'bold 10px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('ENCRYPTED ASYMMETRIC PASS  •  NON-TRANSFERABLE', width / 2, qrBoxY + 322);

  // 9. Guidelines / Footer
  const footerY = qrBoxY + qrBoxH + 16;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#78716C';
  ctx.font = '500 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(
    hasGate
      ? `Non-transferable • Admitted couple must present this ticket and matching photo ID at ${gateText}.`
      : 'Non-transferable • Admitted couple must present this ticket and matching photo ID at venue entry.',
    width / 2,
    footerY + 10
  );

  // 10. Outer Ticket Border
  ctx.strokeStyle = '#1E1B18';
  ctx.lineWidth = 2.5;
  drawRoundRect(cardX, cardY, cardW, cardH, cardRadius);
  ctx.stroke();

  return canvas;
}

/**
 * 2. CLASSIC PASS CANVAS (For all 19+ Bhavnagar & older production events)
 */
async function generateClassicPassCanvas(
  data: PassData,
  qrSrc: string,
  allowPhoto: boolean = true
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context not available');

  const theme = resolveTierTheme(data);
  const width = 720;
  const height = 1200;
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
  headerGrad.addColorStop(0, theme.canvas.headerBgStart);
  headerGrad.addColorStop(1, theme.canvas.headerBgEnd);
  ctx.fillStyle = headerGrad;
  ctx.fillRect(cardX, cardY, cardW, headerH);

  // Top Subtitle
  ctx.fillStyle = theme.canvas.subColor;
  ctx.font = 'bold 15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('OFFICIAL GATE ENTRY PASS', width / 2, 75);

  // Main Title
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 34px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('EK DUJE KE LIYE', width / 2, 118);

  // Tagline
  ctx.fillStyle = '#FFE4E6';
  ctx.font = '500 16px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('A Special Program for Couples', width / 2, 146);

  // Status Pill: ENTRY APPROVED
  const pillW = 210;
  const pillH = 34;
  const pillX = (width - pillW) / 2;
  const pillY = 170;
  ctx.fillStyle = '#10B981';
  drawRoundRect(pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('✓  ENTRY APPROVED', width / 2, pillY + 22);

  ctx.restore(); // Restore from card clip

  // Card border
  ctx.strokeStyle = '#E5E7EB';
  ctx.lineWidth = 2;
  drawRoundRect(cardX, cardY, cardW, cardH, cardRadius);
  ctx.stroke();

  // 4. Hero Registration Number Box
  const regX = 60;
  const regY = 275;
  const regW = width - 120;
  const regH = 125;
  ctx.fillStyle = '#FFFBEB'; // amber-50
  drawRoundRect(regX, regY, regW, regH, 20);
  ctx.fill();
  ctx.strokeStyle = '#FCD34D'; // amber-300
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#78350F'; // amber-900
  ctx.font = '900 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('REGISTRATION NUMBER', width / 2, regY + 30);

  ctx.fillStyle = '#451A03'; // amber-950
  ctx.font = '900 48px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(data.inquiryId, width / 2, regY + 82);

  ctx.fillStyle = '#92400E';
  ctx.font = '600 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('Please present this number or QR code at entry', width / 2, regY + 108);

  // 5. Couple Details Row
  const coupleBoxY = 420;
  const coupleBoxH = 95;
  ctx.fillStyle = '#FAFAF9'; // stone-50
  drawRoundRect(regX, coupleBoxY, regW, coupleBoxH, 18);
  ctx.fill();
  ctx.strokeStyle = '#E7E5E4';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Try loading couple photo safely without tainting canvas
  let coupleImgLoaded = false;
  if (allowPhoto && data.couplePhoto) {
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
          ctx.strokeStyle = theme.canvas.photoRing;
          ctx.lineWidth = 1.5;
          drawRoundRect(photoX, photoY, photoSize, photoSize, 14);
          ctx.stroke();
          coupleImgLoaded = true;
          res();
        };
        cImg.onerror = () => res();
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
    ctx.fillStyle = '#FFE4E6';
    drawRoundRect(photoX, photoY, photoSize, photoSize, 14);
    ctx.fill();
    ctx.fillStyle = theme.canvas.accent;
    ctx.font = 'bold 20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('EDKL', photoX + photoSize / 2, photoY + 44);
  }

  // Couple Name
  ctx.textAlign = 'left';
  ctx.fillStyle = theme.canvas.accent;
  ctx.font = '900 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('ADMIT COUPLE', regX + 105, coupleBoxY + 38);

  ctx.fillStyle = '#1C1917';
  ctx.font = 'bold 22px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  const coupleText =
    data.coupleName.length > 28 ? data.coupleName.substring(0, 27) + '…' : data.coupleName;
  ctx.fillText(coupleText, regX + 105, coupleBoxY + 70);

  // 6. Seminar Details Box
  const evBoxY = 535;
  const evBoxH = 135;
  ctx.fillStyle = '#FAFAF9';
  drawRoundRect(regX, evBoxY, regW, evBoxH, 18);
  ctx.fill();
  ctx.strokeStyle = '#E7E5E4';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#1C1917';
  ctx.font = 'bold 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  const progText =
    data.programName.length > 38 ? data.programName.substring(0, 37) + '…' : data.programName;
  ctx.fillText(progText, regX + 22, evBoxY + 36);

  ctx.fillStyle = '#44403C';
  ctx.font = '600 15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(
    `${formatToDDMMYYYY(data.programDate)}   •   ${data.programTime}`,
    regX + 22,
    evBoxY + 74
  );

  ctx.fillStyle = '#57534E';
  ctx.font = '500 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  const venueText = data.venue.length > 44 ? data.venue.substring(0, 43) + '…' : data.venue;
  ctx.fillText(`${venueText}`, regX + 22, evBoxY + 110);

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

  ctx.fillStyle = '#78716C';
  ctx.font = '800 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SCAN AT GATE ENTRANCE', width / 2, qrBoxY + 340);

  // 8. Security & Info Footer
  ctx.fillStyle = '#78716C';
  ctx.font = '600 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(`Pass Security ID: ${data.passId}`, width / 2, 1085);

  ctx.fillStyle = '#A8A29E';
  ctx.font = '500 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(
    'Valid for admission of registered couple only • Please keep screen brightness high',
    width / 2,
    1112
  );

  ctx.fillStyle = '#D6D3D1';
  ctx.font = 'bold 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('© 2026 Ek Duje Ke Liye • All Rights Reserved', width / 2, 1138);

  return canvas;
}
