import { PassData } from '../types';
import { formatToDDMMYYYY } from '@/utils/dateFormat';
import { API_BASE_URL } from '../../../config';
import { resolveTierTheme } from './tierTheme';
import { loadCorsSafeImageForCanvas } from '../../../utils/canvasMediaDownload';

function resolvePassMediaUrl(rawPath?: string): string | null {
  if (!rawPath) return null;
  if (rawPath.startsWith('data:') || rawPath.startsWith('blob:') || rawPath.startsWith('http')) {
    return rawPath;
  }
  return `${API_BASE_URL}${rawPath.startsWith('/') ? rawPath : `/${rawPath}`}`;
}

async function loadAndDrawRoundedCouplePhoto(
  ctx: CanvasRenderingContext2D,
  drawRoundRect: (x: number, y: number, w: number, h: number, r: number) => void,
  data: PassData,
  photoX: number,
  photoY: number,
  photoSize: number,
  cornerRadius: number,
  ringColor: string,
  ringWidth: number
): Promise<boolean> {
  const candidates = [
    resolvePassMediaUrl(data.couplePhoto),
    resolvePassMediaUrl(data.photoThumbnailUrl)
  ].filter((url, idx, arr): url is string => Boolean(url) && arr.indexOf(url) === idx);

  for (const src of candidates) {
    let loaded: Awaited<ReturnType<typeof loadCorsSafeImageForCanvas>> | null = null;
    try {
      loaded = await loadCorsSafeImageForCanvas(src);
      const img = loaded.img;
      const naturalW = img.naturalWidth || img.width || photoSize;
      const naturalH = img.naturalHeight || img.height || photoSize;
      const scale = Math.max(photoSize / naturalW, photoSize / naturalH);
      const renderW = naturalW * scale;
      const renderH = naturalH * scale;
      const renderX = photoX + (photoSize - renderW) / 2;
      const renderY = photoY + (photoSize - renderH) / 2;

      ctx.save();
      drawRoundRect(photoX, photoY, photoSize, photoSize, cornerRadius);
      ctx.clip();
      ctx.drawImage(img, renderX, renderY, renderW, renderH);
      ctx.restore();

      ctx.strokeStyle = ringColor;
      ctx.lineWidth = ringWidth;
      drawRoundRect(photoX, photoY, photoSize, photoSize, cornerRadius);
      ctx.stroke();
      return true;
    } catch {
      // Try next photo candidate before falling back to initials badge
    } finally {
      loaded?.cleanup();
    }
  }

  return false;
}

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
      ? await generateMegaEventTicketCanvas({ ...data, couplePhoto: undefined, photoThumbnailUrl: undefined }, qrSrc, false)
      : await generateClassicPassCanvas({ ...data, couplePhoto: undefined, photoThumbnailUrl: undefined }, qrSrc, false);
  }
};

const SANS_FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const MONO_FONT = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace';

interface CanvasSecurityStatus {
  isRecentScan: boolean;
  isExpiredOrDuplicate: boolean;
  admittedTimeShort: string | null;
}

function resolveCanvasSecurityStatus(pass: PassData): CanvasSecurityStatus {
  const isScanned = Boolean(
    pass.isScanned ||
    pass.attendance === 'present' ||
    pass.scannedAt ||
    pass.firstScannedAt
  );
  if (!isScanned) {
    return { isRecentScan: false, isExpiredOrDuplicate: false, admittedTimeShort: null };
  }
  const rawTs = pass.firstScannedAt || pass.scannedAt || pass.lastScannedAt;
  let tsMs = 0;
  if (rawTs) {
    const parsed = new Date(rawTs).getTime();
    if (!Number.isNaN(parsed)) tsMs = parsed;
  }
  const scanCount = Number(pass.scanCount || 1);
  const elapsedMs = tsMs > 0 ? Math.max(0, Date.now() - tsMs) : 0;
  const fiveMinMs = 5 * 60 * 1000;
  const isRecentScan = scanCount <= 1 && tsMs > 0 && elapsedMs <= fiveMinMs;
  const isExpiredOrDuplicate = scanCount > 1 || (tsMs > 0 && elapsedMs > fiveMinMs);
  const admittedTimeShort = tsMs
    ? new Date(tsMs).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
    : null;
  return { isRecentScan, isExpiredOrDuplicate, admittedTimeShort };
}

function createDrawRoundRect(ctx: CanvasRenderingContext2D) {
  return (x: number, y: number, w: number, h: number, r: number) => {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  };
}

/**
 * Traces the outer physical ticket contour including inward circular notches along both vertical edges.
 */
function traceTicketSilhouette(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  notchY: number,
  notchR: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, notchY - notchR);
  ctx.arc(x + w, notchY, notchR, -Math.PI / 2, Math.PI / 2, true);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, notchY + notchR);
  ctx.arc(x, notchY, notchR, Math.PI / 2, (3 * Math.PI) / 2, true);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number = 2
): string[] {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        let tail = [current, ...words.slice(i + 1)].join(' ');
        while (tail.length > 3 && ctx.measureText(tail).width > maxWidth) {
          tail = `${tail.slice(0, -4).trimEnd()}…`;
        }
        lines.push(tail);
        return lines;
      }
    }
  }
  lines.push(current);
  return lines;
}

function fitSingleLineText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  weight: string,
  sizes: number[],
  family: string = SANS_FONT
): { font: string; text: string } {
  const clean = String(text || '').trim();
  for (const sz of sizes) {
    ctx.font = `${weight} ${sz}px ${family}`;
    if (ctx.measureText(clean).width <= maxWidth) {
      return { font: ctx.font, text: clean };
    }
  }
  const smallest = sizes[sizes.length - 1];
  ctx.font = `${weight} ${smallest}px ${family}`;
  let out = clean;
  while (out.length > 3 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return { font: ctx.font, text: out.length < clean.length ? `${out.trimEnd()}…` : clean };
}

function drawVectorShieldIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, color: string, size = 14) {
  const s = size / 24;
  ctx.save();
  ctx.translate(cx - 12 * s, cy - 12 * s);
  ctx.scale(s, s);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(12, 22);
  ctx.bezierCurveTo(12, 22, 20, 18, 20, 12);
  ctx.lineTo(20, 5);
  ctx.lineTo(12, 2);
  ctx.lineTo(4, 5);
  ctx.lineTo(4, 12);
  ctx.bezierCurveTo(4, 18, 12, 22, 12, 22);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(9, 12);
  ctx.lineTo(11, 14);
  ctx.lineTo(15, 10);
  ctx.stroke();
  ctx.restore();
}

function drawVectorCheckCircle(ctx: CanvasRenderingContext2D, cx: number, cy: number, color: string, size = 14) {
  const r = size / 2;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.45, cy + r * 0.05);
  ctx.lineTo(cx - r * 0.1, cy + r * 0.4);
  ctx.lineTo(cx + r * 0.5, cy - r * 0.35);
  ctx.stroke();
  ctx.restore();
}

function drawVectorCalendar(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, size = 14) {
  const s = size / 24;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeRect(3, 4, 18, 18);
  ctx.beginPath();
  ctx.moveTo(16, 2);
  ctx.lineTo(16, 6);
  ctx.moveTo(8, 2);
  ctx.lineTo(8, 6);
  ctx.moveTo(3, 10);
  ctx.lineTo(21, 10);
  ctx.stroke();
  ctx.restore();
}

function drawVectorClock(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, size = 14) {
  const r = size / 2;
  const cx = x + r;
  const cy = y + r;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.45);
  ctx.lineTo(cx, cy);
  ctx.lineTo(cx + r * 0.4, cy + r * 0.25);
  ctx.stroke();
  ctx.restore();
}

function drawVectorMapPin(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, size = 14) {
  const s = size / 24;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(20, 10);
  ctx.bezierCurveTo(20, 16, 12, 22, 12, 22);
  ctx.bezierCurveTo(12, 22, 4, 16, 4, 10);
  ctx.arc(12, 10, 8, Math.PI, 0, false);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(12, 10, 3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

async function drawQrImageInBox(
  ctx: CanvasRenderingContext2D,
  qrSrc: string,
  x: number,
  y: number,
  size: number
): Promise<void> {
  if (!qrSrc) return;
  const qrImg = new Image();
  await new Promise<void>((resolve) => {
    qrImg.onload = () => {
      ctx.drawImage(qrImg, x, y, size, size);
      resolve();
    };
    qrImg.onerror = () => resolve();
    qrImg.src = qrSrc;
  });
}

/**
 * 1. MEGA EVENT TICKET STUB CANVAS (Exact 1:1 visual parity with LuxuryEventTicketStub in PassCard.tsx)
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
  const status = resolveCanvasSecurityStatus(data);
  const width = 720;
  const cardX = 20;
  const cardY = 20;
  const cardW = width - 40;
  const cardRadius = 28;
  const drawRoundRect = createDrawRoundRect(ctx);

  const innerCardX = cardX + 22;
  const innerCardW = cardW - 44;
  ctx.font = `500 13px ${SANS_FONT}`;
  const venueLines = wrapTextLines(ctx, data.venue || '', innerCardW - 56, 2);
  const eventCardH = venueLines.length > 1 ? 116 : 98;

  const headerH = 192;
  const trimH = 6;
  const darkBlockH = 148;
  const notchStripH = 38;
  const coupleH = 110;
  const qrBoxH = 376;
  const guideH = 104;

  const headerTopY = cardY;
  const trimY = headerTopY + headerH;
  const darkBlockY = trimY + trimH;
  const notchY = darkBlockY + darkBlockH + notchStripH / 2;
  const coupleY = notchY + notchStripH / 2 + 8;
  const eventY = coupleY + coupleH + 16;
  const qrBoxY = eventY + eventCardH + 16;
  const guideY = qrBoxY + qrBoxH + 16;
  const cardH = guideY + guideH + 22 - cardY;
  const height = cardY + cardH + 20;

  canvas.width = width;
  canvas.height = height;

  // 1. Page Canvas Surround (#FAF8F5)
  ctx.fillStyle = '#FAF8F5';
  ctx.fillRect(0, 0, width, height);

  // Drop shadow behind outer ticket stub
  ctx.save();
  ctx.shadowColor = 'rgba(28, 25, 23, 0.14)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = '#FAF9F6';
  traceTicketSilhouette(ctx, cardX, cardY, cardW, cardH, cardRadius, notchY, 15);
  ctx.fill();
  ctx.restore();

  // Clip all interior ticket layers neatly inside the notched silhouette
  ctx.save();
  traceTicketSilhouette(ctx, cardX, cardY, cardW, cardH, cardRadius, notchY, 15);
  ctx.clip();

  // Ticket body fill (#FAF9F6 matching bg-[#FAF9F6])
  ctx.fillStyle = '#FAF9F6';
  ctx.fillRect(cardX, cardY, cardW, cardH);

  // 2. Royal Header with Exact 3-Stop Tier Gradient
  const headerGrad = ctx.createLinearGradient(cardX, headerTopY, cardX + cardW, headerTopY + headerH);
  headerGrad.addColorStop(0, theme.canvas.headerBgStart);
  headerGrad.addColorStop(0.5, theme.canvas.headerBgMid);
  headerGrad.addColorStop(1, theme.canvas.headerBgEnd);
  ctx.fillStyle = headerGrad;
  ctx.fillRect(cardX, headerTopY, cardW, headerH);

  // Subtle corner radial highlight
  const glowGrad = ctx.createRadialGradient(cardX + cardW - 30, headerTopY + 20, 4, cardX + cardW - 30, headerTopY + 20, 160);
  glowGrad.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
  glowGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glowGrad;
  ctx.fillRect(cardX, headerTopY, cardW, headerH);

  const rawGate = String(data.gate || '').trim();
  const hasGate = Boolean(rawGate);
  const gateText = rawGate.toUpperCase();

  // Micro-header row (Left: Shield + Official Gate Pass; Right: Surat 2026 / Ek Duje Ke Liye)
  drawVectorShieldIcon(ctx, cardX + 35, headerTopY + 34, '#FBBF24', 15);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.font = `700 11px ${SANS_FONT}`;
  ctx.fillText(hasGate ? 'OFFICIAL GATE PASS' : 'OFFICIAL ENTRY PASS', cardX + 49, headerTopY + 38);

  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.font = `700 11px ${SANS_FONT}`;
  ctx.fillText(data.isMegaEvent ? 'SURAT 2026' : 'EK DUJE KE LIYE', cardX + cardW - 28, headerTopY + 38);

  // Main Title (Font-Sans Black matching UI)
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 34px ${SANS_FONT}`;
  ctx.fillText('EK DUJE KE LIYE', width / 2, headerTopY + 84);

  // Subtitle
  ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
  ctx.font = `500 14px ${SANS_FONT}`;
  const subtitleRaw =
    data.isRecordAttempt || data.isMegaEvent
      ? 'World Record Couple Seminar  •  Mr. Manish Vaghasiya'
      : `${data.programName || 'A Special Program for Couples'}  •  Mr. Manish Vaghasiya`;
  const fittedSub = fitSingleLineText(ctx, subtitleRaw, cardW - 64, '500', [14, 12.5]);
  ctx.font = fittedSub.font;
  ctx.fillText(fittedSub.text, width / 2, headerTopY + 112);

  // Dynamic Status Pill (Matches LuxuryPassStatusPill)
  let pillLabel = 'OFFICIAL ADMISSION CONFIRMED';
  let pillBg = '#059669';
  let pillBorder = 'rgba(52, 211, 153, 0.5)';
  let pillTextColor = '#FFFFFF';
  if (status.isExpiredOrDuplicate) {
    pillLabel = `PASS ALREADY USED  •  ${(status.admittedTimeShort || 'SCANNED').toUpperCase()}`;
    pillBg = '#DC2626';
    pillBorder = 'rgba(248, 113, 113, 0.85)';
    pillTextColor = '#FFFFFF';
  } else if (status.isRecentScan) {
    pillLabel = `GATE ADMITTED  •  ${(status.admittedTimeShort || 'RECENT').toUpperCase()}`;
    pillBg = '#FBBF24';
    pillBorder = '#FDE68A';
    pillTextColor = '#0C0A09';
  }
  ctx.font = `900 11.5px ${SANS_FONT}`;
  const pillW = Math.min(cardW - 60, ctx.measureText(pillLabel).width + 48);
  const pillH = 30;
  const pillX = (width - pillW) / 2;
  const pillY = headerTopY + 134;
  ctx.fillStyle = pillBg;
  drawRoundRect(pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fill();
  ctx.strokeStyle = pillBorder;
  ctx.lineWidth = 1.25;
  ctx.stroke();

  drawVectorCheckCircle(ctx, pillX + 20, pillY + pillH / 2, pillTextColor, 13);
  ctx.textAlign = 'center';
  ctx.fillStyle = pillTextColor;
  ctx.font = `900 11.5px ${SANS_FONT}`;
  ctx.fillText(pillLabel, width / 2 + 8, pillY + 19);

  // 3. Glossy 3-Stop Metallic Foil Trim Bar
  const trimGrad = ctx.createLinearGradient(cardX, trimY, cardX + cardW, trimY);
  trimGrad.addColorStop(0, theme.canvas.trimColor);
  trimGrad.addColorStop(0.5, theme.canvas.trimMidColor);
  trimGrad.addColorStop(1, theme.canvas.trimColor);
  ctx.fillStyle = trimGrad;
  ctx.fillRect(cardX, trimY, cardW, trimH);

  // 4. High-Contrast Gate & Pass Number Banner (bg-stone-900 #1C1917)
  ctx.fillStyle = '#1C1917';
  ctx.fillRect(cardX, darkBlockY, cardW, darkBlockH);

  if (hasGate) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#A8A29E';
    ctx.font = `800 11px ${SANS_FONT}`;
    ctx.fillText('DESIGNATED ENTRANCE', cardX + 28, darkBlockY + 32);

    ctx.fillStyle = theme.canvas.gateColor;
    const fittedGate = fitSingleLineText(ctx, gateText, cardW / 2 - 48, '900', [25, 21, 18, 15]);
    ctx.font = fittedGate.font;
    ctx.fillText(fittedGate.text, cardX + 28, darkBlockY + 67);

    // Vertical divider
    ctx.fillStyle = '#292524';
    ctx.fillRect(width / 2, darkBlockY + 16, 1.5, 68);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#A8A29E';
    ctx.font = `800 11px ${SANS_FONT}`;
    ctx.fillText('PASS NUMBER', width / 2 + 24, darkBlockY + 32);

    ctx.fillStyle = '#FFFFFF';
    const fittedId = fitSingleLineText(ctx, data.inquiryId, cardW / 2 - 48, '900', [24, 21, 18], MONO_FONT);
    ctx.font = fittedId.font;
    ctx.fillText(fittedId.text, width / 2 + 24, darkBlockY + 67);
  } else {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#A8A29E';
    ctx.font = `800 11px ${SANS_FONT}`;
    ctx.fillText('OFFICIAL PASS NUMBER', cardX + 28, darkBlockY + 32);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 26px ${MONO_FONT}`;
    ctx.fillText(data.inquiryId, cardX + 28, darkBlockY + 67);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#A8A29E';
    ctx.font = `800 11px ${SANS_FONT}`;
    ctx.fillText('ADMITS', cardX + cardW - 28, darkBlockY + 32);

    ctx.fillStyle = theme.canvas.gateColor;
    ctx.font = `900 17px ${SANS_FONT}`;
    ctx.fillText('1 COUPLE (2 ADULTS)', cardX + cardW - 28, darkBlockY + 66);
    ctx.textAlign = 'left';
  }

  // Tier Sub-row separator
  const tierStripY = darkBlockY + 94;
  ctx.fillStyle = '#292524';
  ctx.fillRect(cardX + 24, tierStripY, cardW - 48, 1);

  const tierName = (data.zoneName || theme.name).toUpperCase();
  const badgeText = (data.zoneBadge || theme.badge).toUpperCase();
  const priceText = data.zonePrice ? `₹${data.zonePrice.toLocaleString('en-IN')} Couple` : '';

  // Measure right-side price first so category + badge NEVER collide with price
  let priceWidth = 0;
  if (priceText) {
    ctx.font = `900 13px ${SANS_FONT}`;
    priceWidth = ctx.measureText(priceText).width + 18;
    ctx.textAlign = 'right';
    ctx.fillStyle = theme.canvas.trimColor;
    ctx.fillText(priceText, cardX + cardW - 28, tierStripY + 33);
  }

  const maxLeftWidth = cardW - 56 - priceWidth;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#A8A29E';
  ctx.font = `700 11px ${SANS_FONT}`;
  const catLabel = 'CATEGORY:';
  ctx.fillText(catLabel, cardX + 28, tierStripY + 32);
  const catLabelW = ctx.measureText(catLabel).width + 8;

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 13px ${SANS_FONT}`;
  const tierValW = ctx.measureText(tierName).width;
  const badgeAvailW = maxLeftWidth - catLabelW - tierValW - 12;

  ctx.fillText(tierName, cardX + 28 + catLabelW, tierStripY + 32);

  if (badgeText && badgeAvailW > 46) {
    const fittedBadge = fitSingleLineText(ctx, badgeText, badgeAvailW - 16, '900', [10.5, 9.5]);
    ctx.font = fittedBadge.font;
    const bw = ctx.measureText(fittedBadge.text).width + 18;
    const bx = cardX + 28 + catLabelW + tierValW + 10;
    const by = tierStripY + 16;
    ctx.fillStyle = theme.canvas.badgeBg;
    drawRoundRect(bx, by, bw, 22, 6);
    ctx.fill();
    ctx.fillStyle = theme.canvas.badgeText;
    ctx.fillText(fittedBadge.text, bx + 9, by + 15);
  }

  // 5. Perforation Divider Strip (bg-[#FAF8F5])
  const stripTop = darkBlockY + darkBlockH;
  ctx.fillStyle = '#FAF8F5';
  ctx.fillRect(cardX, stripTop, cardW, notchStripH);

  ctx.save();
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = '#D6D3D1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cardX + 24, notchY);
  ctx.lineTo(cardX + cardW - 24, notchY);
  ctx.stroke();
  ctx.restore();

  // 6. Couple Profile White Card
  ctx.fillStyle = '#FFFFFF';
  drawRoundRect(innerCardX, coupleY, innerCardW, coupleH, 18);
  ctx.fill();
  ctx.strokeStyle = '#E7E5E4';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const photoSize = 78;
  const photoX = innerCardX + 16;
  const photoY = coupleY + (coupleH - photoSize) / 2;

  let imgLoaded = false;
  if (allowPhoto && (data.couplePhoto || data.photoThumbnailUrl)) {
    imgLoaded = await loadAndDrawRoundedCouplePhoto(
      ctx,
      drawRoundRect,
      data,
      photoX,
      photoY,
      photoSize,
      14,
      theme.canvas.photoRing,
      2.5
    );
  }

  if (!imgLoaded) {
    const fallbackGrad = ctx.createLinearGradient(photoX, photoY, photoX + photoSize, photoY + photoSize);
    fallbackGrad.addColorStop(0, theme.canvas.headerBgStart);
    fallbackGrad.addColorStop(1, theme.canvas.headerBgEnd);
    ctx.fillStyle = fallbackGrad;
    drawRoundRect(photoX, photoY, photoSize, photoSize, 14);
    ctx.fill();
    ctx.strokeStyle = theme.canvas.photoRing;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 19px ${SANS_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('EDKL', photoX + photoSize / 2, photoY + 46);
  }

  const textColX = photoX + photoSize + 18;
  const textColMaxW = innerCardX + innerCardW - textColX - 18;
  ctx.textAlign = 'left';
  ctx.fillStyle = theme.canvas.accent;
  ctx.font = `900 11px ${SANS_FONT}`;
  ctx.fillText('ADMIT ONE COUPLE (2 ATTENDEES)', textColX, coupleY + 34);

  ctx.fillStyle = '#1C1917';
  const fittedName = fitSingleLineText(ctx, data.coupleName || 'Respected Couple', textColMaxW, '800', [22, 19, 17]);
  ctx.font = fittedName.font;
  ctx.fillText(fittedName.text, textColX, coupleY + 63);

  ctx.fillStyle = '#78716C';
  ctx.font = `600 12px ${SANS_FONT}`;
  ctx.fillText(
    data.isRecordAttempt || data.isMegaEvent ? 'World Record Registered Participant' : 'Official Registered Participant',
    textColX,
    coupleY + 87
  );

  // 7. Seminar Date, Time & Venue White Card
  ctx.fillStyle = '#FFFFFF';
  drawRoundRect(innerCardX, eventY, innerCardW, eventCardH, 18);
  ctx.fill();
  ctx.strokeStyle = '#E7E5E4';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const evInnerX = innerCardX + 20;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#1C1917';
  const fittedProg = fitSingleLineText(ctx, data.programName || 'Ek Duje Ke Liye', innerCardW - 40, '700', [16, 14]);
  ctx.font = fittedProg.font;
  ctx.fillText(fittedProg.text, evInnerX, eventY + 30);

  const dateStr = formatToDDMMYYYY(data.programDate);
  drawVectorCalendar(ctx, evInnerX, eventY + 45, '#78716C', 14);
  ctx.fillStyle = '#44403C';
  ctx.font = `600 13px ${SANS_FONT}`;
  ctx.fillText(dateStr, evInnerX + 20, eventY + 57);
  const dateW = ctx.measureText(dateStr).width;

  const dotX = evInnerX + 20 + dateW + 12;
  ctx.fillStyle = '#D6D3D1';
  ctx.fillText('•', dotX, eventY + 57);

  const clockX = dotX + 14;
  drawVectorClock(ctx, clockX, eventY + 45, '#78716C', 14);
  ctx.fillStyle = '#44403C';
  ctx.fillText(data.programTime || '', clockX + 20, eventY + 57);

  drawVectorMapPin(ctx, evInnerX, eventY + 71, '#78716C', 14);
  ctx.fillStyle = '#57534E';
  ctx.font = `500 12.5px ${SANS_FONT}`;
  venueLines.forEach((line, idx) => {
    ctx.fillText(line, evInnerX + 20, eventY + 83 + idx * 18);
  });

  // 8. Scannable Gate Check-in QR Code White Card
  ctx.fillStyle = '#FFFFFF';
  drawRoundRect(innerCardX, qrBoxY, innerCardW, qrBoxH, 20);
  ctx.fill();
  ctx.strokeStyle = '#E7E5E4';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Security Watermark Strip inside QR Box
  const wmW = 240;
  const wmH = 24;
  const wmX = (width - wmW) / 2;
  const wmY = qrBoxY + 14;
  ctx.fillStyle = status.isExpiredOrDuplicate ? '#FEF2F2' : status.isRecentScan ? '#FFFBEB' : '#ECFDF5';
  drawRoundRect(wmX, wmY, wmW, wmH, 12);
  ctx.fill();
  ctx.strokeStyle = status.isExpiredOrDuplicate ? '#FCA5A5' : status.isRecentScan ? '#FDE68A' : '#A7F3D0';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = status.isExpiredOrDuplicate ? '#B91C1C' : status.isRecentScan ? '#92400E' : '#047857';
  ctx.font = `900 10px ${SANS_FONT}`;
  ctx.fillText(
    status.isExpiredOrDuplicate
      ? 'ALREADY SCANNED • DUPLICATE BLOCKED'
      : status.isRecentScan
        ? 'LIVE SCAN RECORDED • ADMITTED'
        : 'LIVE VERIFIED PASS • READY FOR ENTRY',
    width / 2,
    wmY + 15.5
  );

  // Framed Inner QR Container
  const qrFrameSize = 240;
  const qrFrameX = (width - qrFrameSize) / 2;
  const qrFrameY = qrBoxY + 46;
  ctx.fillStyle = '#FFFFFF';
  drawRoundRect(qrFrameX, qrFrameY, qrFrameSize, qrFrameSize, 18);
  ctx.fill();
  ctx.strokeStyle = '#E7E5E4';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  await drawQrImageInBox(ctx, qrSrc, qrFrameX + 10, qrFrameY + 10, qrFrameSize - 20);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#1C1917';
  ctx.font = `900 13px ${SANS_FONT}`;
  const checkinText = hasGate ? `PRESENT FOR CHECK-IN AT ${gateText}` : 'PRESENT QR FOR CHECK-IN AT ENTRANCE';
  const fittedCheckin = fitSingleLineText(ctx, checkinText, innerCardW - 36, '900', [13, 11.5]);
  ctx.font = fittedCheckin.font;
  ctx.fillText(fittedCheckin.text, width / 2, qrFrameY + qrFrameSize + 24);

  ctx.fillStyle = '#A8A29E';
  ctx.font = `700 10.5px ${MONO_FONT}`;
  ctx.fillText(`SECURITY TOKEN: ${data.passId}`, width / 2, qrFrameY + qrFrameSize + 44);

  const encW = 350;
  const encH = 24;
  const encX = (width - encW) / 2;
  const encY = qrFrameY + qrFrameSize + 54;
  ctx.fillStyle = '#F5F5F4';
  drawRoundRect(encX, encY, encW, encH, 12);
  ctx.fill();
  ctx.strokeStyle = '#E7E5E4';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#78716C';
  ctx.font = `800 10px ${SANS_FONT}`;
  ctx.fillText('ENCRYPTED ASYMMETRIC PASS  •  NON-TRANSFERABLE', width / 2, encY + 15.5);

  // 9. Guidelines Card matching PassCard (bg-stone-50 border-stone-200)
  ctx.fillStyle = '#F5F5F4';
  drawRoundRect(innerCardX, guideY, innerCardW, guideH, 14);
  ctx.fill();
  ctx.strokeStyle = '#E7E5E4';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#292524';
  ctx.font = `800 10.5px ${SANS_FONT}`;
  ctx.fillText(
    hasGate ? 'IMPORTANT GATE ENTRY GUIDELINES:' : 'IMPORTANT ENTRY GUIDELINES:',
    innerCardX + 16,
    guideY + 23
  );

  ctx.fillStyle = '#57534E';
  ctx.font = `500 11.5px ${SANS_FONT}`;
  ctx.fillText('•  Please keep mobile screen brightness at 100% when presenting this QR.', innerCardX + 16, guideY + 44);
  const gateRule = hasGate
    ? `•  Admitted couple must enter together at designated ${rawGate}.`
    : '•  Admitted couple must enter together at the venue entrance.';
  const fittedRule = fitSingleLineText(ctx, gateRule, innerCardW - 32, '500', [11.5, 10.5]);
  ctx.font = fittedRule.font;
  ctx.fillText(fittedRule.text, innerCardX + 16, guideY + 64);
  ctx.font = `500 11.5px ${SANS_FONT}`;
  ctx.fillText('•  Valid government photo ID may be verified at the entrance gate.', innerCardX + 16, guideY + 84);

  ctx.restore(); // End inner clip

  // 10. Crisp Tier-Colored Outer Ticket Silhouette Border (cleanly traces notches with zero cross-cutting!)
  ctx.strokeStyle = theme.canvas.cardBorder;
  ctx.lineWidth = 2.5;
  traceTicketSilhouette(ctx, cardX, cardY, cardW, cardH, cardRadius, notchY, 15);
  ctx.stroke();

  return canvas;
}

/**
 * 2. CLASSIC PASS CANVAS (Exact 1:1 visual parity with ClassicPassCard in PassCard.tsx)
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
  const status = resolveCanvasSecurityStatus(data);
  const width = 720;
  const drawRoundRect = createDrawRoundRect(ctx);

  const cardX = 24;
  const cardY = 24;
  const cardW = width - 48;
  const cardRadius = 32;
  const innerX = cardX + 28;
  const innerW = cardW - 56;

  ctx.font = `500 13px ${SANS_FONT}`;
  const venueLines = wrapTextLines(ctx, data.venue || '', innerW - 54, 2);

  const headerH = 200;
  const regY = cardY + headerH + 20;
  const regH = 122;
  const coupleY = regY + regH + 16;
  const coupleH = 92;
  const eventY = coupleY + coupleH + 16;
  const eventH = venueLines.length > 1 ? 114 : 96;
  const qrBoxY = eventY + eventH + 16;
  const qrBoxH = 344;
  const staffBoxY = qrBoxY + qrBoxH + 16;
  const staffBoxH = 68;
  const noticeY = staffBoxY + staffBoxH + 22;
  const cardH = noticeY + 42 - cardY;
  const height = cardY + cardH + 24;

  canvas.width = width;
  canvas.height = height;

  // 1. Background (#FAF9F6)
  ctx.fillStyle = '#FAF9F6';
  ctx.fillRect(0, 0, width, height);

  // Soft outer shadow
  ctx.save();
  ctx.shadowColor = 'rgba(28, 25, 23, 0.12)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = '#FFFFFF';
  drawRoundRect(cardX, cardY, cardW, cardH, cardRadius);
  ctx.fill();
  ctx.restore();

  // Outer clip
  ctx.save();
  drawRoundRect(cardX, cardY, cardW, cardH, cardRadius);
  ctx.clip();

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(cardX, cardY, cardW, cardH);

  // 2. Classic Header Gradient
  const headerGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + headerH);
  headerGrad.addColorStop(0, theme.canvas.headerBgStart);
  headerGrad.addColorStop(0.5, theme.canvas.headerBgMid);
  headerGrad.addColorStop(1, theme.canvas.headerBgEnd);
  ctx.fillStyle = headerGrad;
  ctx.fillRect(cardX, cardY, cardW, headerH);

  drawVectorShieldIcon(ctx, width / 2 - 96, cardY + 34, '#FECDD3', 14);
  ctx.fillStyle = '#FECDD3';
  ctx.font = `800 11.5px ${SANS_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('OFFICIAL GATE ENTRY PASS', width / 2 + 8, cardY + 38);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 32px ${SANS_FONT}`;
  ctx.fillText('EK DUJE KE LIYE', width / 2, cardY + 82);

  ctx.fillStyle = '#FFE4E6';
  ctx.font = `500 14.5px ${SANS_FONT}`;
  ctx.fillText('A Special Program for Couples', width / 2, cardY + 110);

  // Status Pill
  let pillLabel = 'ENTRY APPROVED';
  let pillBg = '#10B981';
  let pillTextColor = '#FFFFFF';
  if (status.isExpiredOrDuplicate) {
    pillLabel = `PASS ALREADY USED  •  ${(status.admittedTimeShort || 'SCANNED').toUpperCase()}`;
    pillBg = '#DC2626';
    pillTextColor = '#FFFFFF';
  } else if (status.isRecentScan) {
    pillLabel = `GATE ADMITTED  •  ${(status.admittedTimeShort || 'RECENT').toUpperCase()}`;
    pillBg = '#FBBF24';
    pillTextColor = '#0C0A09';
  }
  ctx.font = `900 12px ${SANS_FONT}`;
  const pillW = Math.min(cardW - 60, ctx.measureText(pillLabel).width + 50);
  const pillH = 32;
  const pillX = (width - pillW) / 2;
  const pillY = cardY + 136;
  ctx.fillStyle = pillBg;
  drawRoundRect(pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fill();

  drawVectorCheckCircle(ctx, pillX + 20, pillY + pillH / 2, pillTextColor, 14);
  ctx.fillStyle = pillTextColor;
  ctx.textAlign = 'center';
  ctx.fillText(pillLabel, width / 2 + 8, pillY + 21);

  // 3. Hero Registration Number Box (bg-amber-50 border-amber-300)
  ctx.fillStyle = '#FFFBEB';
  drawRoundRect(innerX, regY, innerW, regH, 20);
  ctx.fill();
  ctx.strokeStyle = '#FCD34D';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#78350F';
  ctx.font = `900 12px ${SANS_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('REGISTRATION NUMBER', width / 2, regY + 28);

  ctx.fillStyle = '#451A03';
  const fittedRegId = fitSingleLineText(ctx, data.inquiryId, innerW - 36, '900', [42, 34, 28]);
  ctx.font = fittedRegId.font;
  ctx.fillText(fittedRegId.text, width / 2, regY + 76);

  ctx.fillStyle = '#92400E';
  ctx.font = `600 12px ${SANS_FONT}`;
  ctx.fillText('Please present this number or QR code at entry', width / 2, regY + 104);

  // 4. Couple Details Box
  ctx.fillStyle = '#FAFAF9';
  drawRoundRect(innerX, coupleY, innerW, coupleH, 18);
  ctx.fill();
  ctx.strokeStyle = '#E7E5E4';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const photoSize = 68;
  const photoX = innerX + 14;
  const photoY = coupleY + (coupleH - photoSize) / 2;

  let coupleImgLoaded = false;
  if (allowPhoto && (data.couplePhoto || data.photoThumbnailUrl)) {
    coupleImgLoaded = await loadAndDrawRoundedCouplePhoto(
      ctx,
      drawRoundRect,
      data,
      photoX,
      photoY,
      photoSize,
      14,
      theme.canvas.photoRing,
      1.5
    );
  }

  if (!coupleImgLoaded) {
    ctx.fillStyle = '#FFE4E6';
    drawRoundRect(photoX, photoY, photoSize, photoSize, 14);
    ctx.fill();
    ctx.fillStyle = theme.canvas.accent;
    ctx.font = `900 18px ${SANS_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('EDKL', photoX + photoSize / 2, photoY + 41);
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = '#BE123C';
  ctx.font = `800 11px ${SANS_FONT}`;
  ctx.fillText('ADMIT COUPLE', photoX + photoSize + 16, coupleY + 34);

  ctx.fillStyle = '#1C1917';
  const classicName = fitSingleLineText(ctx, data.coupleName || 'Respected Couple', innerW - photoSize - 46, '800', [20, 17, 15]);
  ctx.font = classicName.font;
  ctx.fillText(classicName.text, photoX + photoSize + 16, coupleY + 62);

  // 5. Event Details Box
  ctx.fillStyle = '#FAFAF9';
  drawRoundRect(innerX, eventY, innerW, eventH, 18);
  ctx.fill();
  ctx.strokeStyle = '#E7E5E4';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const evX = innerX + 18;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#1C1917';
  const cProg = fitSingleLineText(ctx, data.programName || 'Ek Duje Ke Liye', innerW - 36, '700', [15.5, 13.5]);
  ctx.font = cProg.font;
  ctx.fillText(cProg.text, evX, eventY + 29);

  const cDateStr = formatToDDMMYYYY(data.programDate);
  drawVectorCalendar(ctx, evX, eventY + 43, '#E11D48', 14);
  ctx.fillStyle = '#57534E';
  ctx.font = `600 12.5px ${SANS_FONT}`;
  ctx.fillText(cDateStr, evX + 20, eventY + 55);
  const cDateW = ctx.measureText(cDateStr).width;

  const cDotX = evX + 20 + cDateW + 10;
  ctx.fillStyle = '#D6D3D1';
  ctx.fillText('•', cDotX, eventY + 55);

  const cClockX = cDotX + 14;
  drawVectorClock(ctx, cClockX, eventY + 43, '#E11D48', 14);
  ctx.fillStyle = '#57534E';
  ctx.fillText(data.programTime || '', cClockX + 20, eventY + 55);

  drawVectorMapPin(ctx, evX, eventY + 69, '#E11D48', 14);
  ctx.fillStyle = '#57534E';
  ctx.font = `500 12.5px ${SANS_FONT}`;
  venueLines.forEach((line, idx) => {
    ctx.fillText(line, evX + 20, eventY + 81 + idx * 17);
  });

  // 6. Gate QR Code Box
  ctx.fillStyle = '#FFFFFF';
  drawRoundRect(innerX, qrBoxY, innerW, qrBoxH, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.1)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Inner QR frame matching ClassicPassCard button border
  const cQrFrame = 250;
  const cQrX = (width - cQrFrame) / 2;
  const cQrY = qrBoxY + 24;
  ctx.fillStyle = '#FFFFFF';
  drawRoundRect(cQrX, cQrY, cQrFrame, cQrFrame, 18);
  ctx.fill();
  ctx.strokeStyle = '#E7E5E4';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  await drawQrImageInBox(ctx, qrSrc, cQrX + 12, cQrY + 12, cQrFrame - 24);

  ctx.fillStyle = '#78716C';
  ctx.font = `800 12px ${SANS_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('SCAN AT GATE ENTRANCE', width / 2, qrBoxY + 314);

  // 7. Discreet Staff Manual Fallback Box (matching ClassicPassCard lines 753-761)
  ctx.fillStyle = '#F5F5F4';
  drawRoundRect(innerX, staffBoxY, innerW, staffBoxH, 14);
  ctx.fill();
  ctx.strokeStyle = '#E7E5E4';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#78716C';
  ctx.font = `500 12px ${SANS_FONT}`;
  ctx.fillText('Pass Security ID:', innerX + 16, staffBoxY + 27);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#292524';
  ctx.font = `800 12px ${MONO_FONT}`;
  ctx.fillText(data.passId, innerX + innerW - 16, staffBoxY + 27);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#A8A29E';
  ctx.font = `500 10.5px ${SANS_FONT}`;
  ctx.fillText('(For gate coordinator use only if camera scanner fails)', width / 2, staffBoxY + 51);

  // 8. Security Notice
  ctx.textAlign = 'center';
  ctx.fillStyle = '#78716C';
  ctx.font = `500 11px ${SANS_FONT}`;
  ctx.fillText('Please keep your screen brightness high when presenting this pass at the gate.', width / 2, noticeY + 8);
  ctx.fillText('Valid for admission of registered couple only.', width / 2, noticeY + 26);

  ctx.restore(); // End outer clip

  // Card border (border-stone-200)
  ctx.strokeStyle = '#E7E5E4';
  ctx.lineWidth = 2;
  drawRoundRect(cardX, cardY, cardW, cardH, cardRadius);
  ctx.stroke();

  return canvas;
}
