import { PassData } from '../types';
import { formatToDDMMYYYY } from '@/utils/dateFormat';
import { API_BASE_URL } from '../../../config';
import { resolveTierTheme } from './tierTheme';
import { resolvePassDisplayIdentity } from './passDisplay';
import { loadCorsSafeImageForCanvas } from '../../../utils/canvasMediaDownload';

const SANS_FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const MONO_FONT = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace';

function resolvePassMediaUrl(rawPath?: string): string | null {
  if (!rawPath) return null;
  if (rawPath.startsWith('data:') || rawPath.startsWith('blob:') || rawPath.startsWith('http')) {
    return rawPath;
  }
  return `${API_BASE_URL}${rawPath.startsWith('/') ? rawPath : `/${rawPath}`}`;
}

async function loadOptionalStaticImage(src: string): Promise<HTMLImageElement | null> {
  if (typeof window === 'undefined' || !src) return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src.startsWith('http') ? src : `${window.location.origin}${src.startsWith('/') ? '' : '/'}${src}`;
  });
}

async function loadAndDrawCircularCouplePhoto(
  ctx: CanvasRenderingContext2D,
  data: PassData,
  cx: number,
  cy: number,
  radius: number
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
      const naturalW = img.naturalWidth || img.width || radius * 2;
      const naturalH = img.naturalHeight || img.height || radius * 2;
      const size = radius * 2;
      const scale = Math.max(size / naturalW, size / naturalH);
      const renderW = naturalW * scale;
      const renderH = naturalH * scale;
      const renderX = cx - renderW / 2;
      const renderY = cy - renderH / 2;

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(img, renderX, renderY, renderW, renderH);
      ctx.restore();
      return true;
    } catch {
      // Fallback cleanly to initials emblem
    } finally {
      loaded?.cleanup();
    }
  }

  return false;
}

/**
 * Universal Digital Pass Canvas Generator
 * Mirrors the Aurelia Porcelain × Celestial Obsidian Pass UI 1:1 with razor-sharp QR.
 */
export const generatePassCanvas = async (
  data: PassData,
  qrSrc: string
): Promise<HTMLCanvasElement> => {
  try {
    const canvas = await generateAtelierPassCanvas(data, qrSrc, true);
    canvas.toDataURL('image/png');
    return canvas;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn('[CanvasGenerator] Tainted image fallback triggered:', msg);
    return await generateAtelierPassCanvas(
      { ...data, couplePhoto: undefined, photoThumbnailUrl: undefined },
      qrSrc,
      false
    );
  }
};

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
  const tenMinMs = 10 * 60 * 1000;
  const isRecentScan = scanCount <= 1 && tsMs > 0 && elapsedMs <= tenMinMs;
  const isExpiredOrDuplicate = scanCount > 1 || (tsMs > 0 && elapsedMs > tenMinMs);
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

function drawVectorHeart(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, color: string) {
  const s = size / 24;
  ctx.save();
  ctx.translate(cx - 12 * s, cy - 11 * s);
  ctx.scale(s, s);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(12, 21.6);
  ctx.lineTo(10.3, 20);
  ctx.bezierCurveTo(4.2, 14.5, 0, 10.7, 0, 6.1);
  ctx.bezierCurveTo(0, 2.6, 2.7, 0, 6.1, 0);
  ctx.bezierCurveTo(8.1, 0, 10, 0.9, 12, 2.6);
  ctx.bezierCurveTo(14, 0.9, 15.9, 0, 17.9, 0);
  ctx.bezierCurveTo(21.3, 0, 24, 2.6, 24, 6.1);
  ctx.bezierCurveTo(24, 10.7, 19.8, 14.5, 13.7, 20);
  ctx.closePath();
  ctx.fill();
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
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(qrImg, x, y, size, size);
      ctx.restore();
      resolve();
    };
    qrImg.onerror = () => resolve();
    qrImg.src = qrSrc;
  });
}

function drawViewfinderBrackets(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  len: number,
  radius: number,
  color: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.moveTo(x, y + len);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.lineTo(x + len, y);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x + size - len, y);
  ctx.lineTo(x + size - radius, y);
  ctx.arcTo(x + size, y, x + size, y + radius, radius);
  ctx.lineTo(x + size, y + len);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x, y + size - len);
  ctx.lineTo(x, y + size - radius);
  ctx.arcTo(x, y + size, x + radius, y + size, radius);
  ctx.lineTo(x + len, y + size);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x + size - len, y + size);
  ctx.lineTo(x + size - radius, y + size);
  ctx.arcTo(x + size, y + size, x + size, y + size - radius, radius);
  ctx.lineTo(x + size, y + size - len);
  ctx.stroke();

  ctx.restore();
}

async function generateAtelierPassCanvas(
  data: PassData,
  qrSrc: string,
  allowPhoto: boolean = true
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context not available');

  const theme = resolveTierTheme(data);
  const status = resolveCanvasSecurityStatus(data);
  const identity = resolvePassDisplayIdentity(data);
  const isZoned = Boolean(data.isMegaEvent || data.zoneName || data.zoneId);

  const width = 720;
  const cardX = 20;
  const cardY = 20;
  const cardW = width - 40;
  const cardRadius = 32;
  const innerX = cardX + 24;
  const innerW = cardW - 48;
  const drawRoundRect = createDrawRoundRect(ctx);

  ctx.font = `500 13px ${SANS_FONT}`;
  const venueLines = wrapTextLines(ctx, data.venue || '', innerW - 56, 2);

  const crownTopH = 98;
  const trimH = 4;
  const tierBarH = 60;
  const crownH = crownTopH + trimH + tierBarH;
  const telemetryH = 74;
  const qrAreaH = 342;
  const notchStripH = 36;
  const coupleH = 104;
  const eventH = venueLines.length > 1 ? 124 : 106;
  const footerH = identity.inquiryReference ? 104 : 84;

  const crownY = cardY;
  const telemetryY = crownY + crownH;
  const qrAreaY = telemetryY + telemetryH;
  const notchY = qrAreaY + qrAreaH + notchStripH / 2;
  const stubTopY = notchY + notchStripH / 2;
  const coupleY = stubTopY + 12;
  const eventY = coupleY + coupleH + 14;
  const footerY = eventY + eventH + 14;
  const cardH = footerY + footerH + 22 - cardY;
  const height = cardY + cardH + 20;

  canvas.width = width;
  canvas.height = height;

  // Warm Studio Alabaster Page Surround
  ctx.fillStyle = '#EFEBE3';
  ctx.fillRect(0, 0, width, height);

  // Drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(9, 13, 22, 0.25)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = '#FFFEFA';
  traceTicketSilhouette(ctx, cardX, cardY, cardW, cardH, cardRadius, notchY, 15);
  ctx.fill();
  ctx.restore();

  // Clip interior
  ctx.save();
  traceTicketSilhouette(ctx, cardX, cardY, cardW, cardH, cardRadius, notchY, 15);
  ctx.clip();

  // Porcelain Upper Surface + Warm Cream Lower Stub
  ctx.fillStyle = '#FFFEFA';
  ctx.fillRect(cardX, cardY, cardW, notchY - cardY);
  ctx.fillStyle = '#F7F2E8';
  ctx.fillRect(cardX, notchY, cardW, cardY + cardH - notchY);

  // =========================================================================
  // 1. CELESTIAL OBSIDIAN CROWN (Header + Highlighted Main Category Band)
  // =========================================================================
  const crownGrad = ctx.createLinearGradient(cardX, crownY, cardX + cardW, crownY + crownH);
  crownGrad.addColorStop(0, theme.canvas.headerBgStart);
  crownGrad.addColorStop(0.55, theme.canvas.headerBgMid);
  crownGrad.addColorStop(1, theme.canvas.headerBgEnd);
  ctx.fillStyle = crownGrad;
  ctx.fillRect(cardX, crownY, cardW, crownH);

  // Soft Celestial Astrolabe Arcs & Ambient Halo
  ctx.save();
  ctx.strokeStyle = theme.canvas.trimMidColor;
  ctx.globalAlpha = 0.14;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cardX + cardW - 70, crownY + 28, 86, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cardX + cardW - 70, crownY + 28, 56, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Ivory Logo Cartouche
  const cartX = cardX + 24;
  const cartY = crownY + 18;
  const cartW = 136;
  const cartH = 62;
  ctx.fillStyle = '#FFFEFA';
  drawRoundRect(cartX, cartY, cartW, cartH, 14);
  ctx.fill();
  ctx.strokeStyle = theme.canvas.trimColor;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const logoImg = await loadOptionalStaticImage('/images/pass/ekdl-title.webp');
  if (logoImg) {
    const padX = 10;
    const padY = 6;
    const ratio = Math.min((cartW - padX * 2) / logoImg.width, (cartH - padY * 2) / logoImg.height);
    const dw = logoImg.width * ratio;
    const dh = logoImg.height * ratio;
    ctx.drawImage(logoImg, cartX + (cartW - dw) / 2, cartY + (cartH - dh) / 2, dw, dh);
  } else {
    ctx.fillStyle = '#9F1239';
    ctx.textAlign = 'center';
    ctx.font = `900 13.5px ${SANS_FONT}`;
    ctx.fillText('EK DUJE KE LIYE', cartX + cartW / 2, cartY + 35);
  }

  const rawGate = String(data.gate || '').trim();
  const hasGate = Boolean(rawGate);
  const gateText = rawGate.toUpperCase();

  // Live Status LED Top-Right
  let pillLabel = 'VALID PASS';
  let pillBg = 'rgba(255, 255, 255, 0.1)';
  let pillBorder = theme.canvas.trimColor;
  let pillDot = '#34D399';
  let pillText = '#F8E7BA';
  if (status.isExpiredOrDuplicate) {
    pillLabel = 'USED';
    pillBg = '#DC2626';
    pillBorder = '#FECACA';
    pillDot = '#FFFFFF';
    pillText = '#FFFFFF';
  } else if (status.isRecentScan) {
    pillLabel = 'ADMITTED';
    pillBg = '#FDE047';
    pillBorder = '#FEF08A';
    pillDot = '#090D16';
    pillText = '#090D16';
  }
  ctx.font = `900 10.5px ${SANS_FONT}`;
  const pillW = ctx.measureText(pillLabel).width + 34;
  const pillH = 26;
  const pillX = cardX + cardW - 24 - pillW;
  const pillY = crownY + 24;
  ctx.fillStyle = pillBg;
  drawRoundRect(pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fill();
  ctx.strokeStyle = pillBorder;
  ctx.lineWidth = 1.25;
  ctx.stroke();

  ctx.fillStyle = pillDot;
  ctx.beginPath();
  ctx.arc(pillX + 14, pillY + pillH / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = pillText;
  ctx.fillText(pillLabel, pillX + 24, pillY + 17);

  // Crown Metadata
  const metaX = cartX + cartW + 16;
  const metaMaxW = pillX - metaX - 12;
  ctx.fillStyle = theme.canvas.subColor;
  ctx.font = `800 10px ${SANS_FONT}`;
  ctx.fillText(hasGate ? `GATE PASS  •  ${gateText}` : 'OFFICIAL ENTRY PASS', metaX, crownY + 35);

  const dateShort = formatToDDMMYYYY(data.programDate);
  const fitHdr = fitSingleLineText(ctx, `${dateShort}  •  ${data.programTime || 'TBA'}`, metaMaxW, '700', [15, 13]);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = fitHdr.font;
  ctx.fillText(fitHdr.text, metaX, crownY + 59);

  // Metallic Foil Horizon Divider
  const trimGrad = ctx.createLinearGradient(cardX, crownY + crownTopH, cardX + cardW, crownY + crownTopH);
  trimGrad.addColorStop(0, theme.canvas.trimColor);
  trimGrad.addColorStop(0.5, theme.canvas.trimMidColor);
  trimGrad.addColorStop(1, theme.canvas.trimColor);
  ctx.fillStyle = trimGrad;
  ctx.fillRect(cardX, crownY + crownTopH, cardW, trimH);

  // Highlighted Main Category Band inside Obsidian Crown
  const tierBarY = crownY + crownTopH + trimH;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.fillRect(cardX, tierBarY, cardW, tierBarH);

  const badgeStr = (data.zoneBadge || (isZoned ? theme.badge : '1 COUPLE')).toUpperCase();
  ctx.font = `900 10.5px ${SANS_FONT}`;
  const fitBadge = fitSingleLineText(ctx, badgeStr, 175, '900', [10.5, 9.5]);
  ctx.font = fitBadge.font;
  const cbW = ctx.measureText(fitBadge.text).width + 20;
  const cbX = cardX + cardW - 24 - cbW;
  const cbY = tierBarY + 17;
  ctx.fillStyle = theme.canvas.badgeBg;
  drawRoundRect(cbX, cbY, cbW, 26, 7);
  ctx.fill();
  ctx.fillStyle = theme.canvas.badgeText;
  ctx.textAlign = 'center';
  ctx.fillText(fitBadge.text, cbX + cbW / 2, cbY + 17);

  ctx.textAlign = 'left';
  let catNameStartX = cardX + 24;
  if (identity.categoryCode) {
    ctx.font = `900 13px ${MONO_FONT}`;
    const cW = Math.max(40, ctx.measureText(identity.categoryCode).width + 18);
    ctx.fillStyle = '#F6C453';
    drawRoundRect(catNameStartX, tierBarY + 16, cW, 28, 7);
    ctx.fill();
    ctx.fillStyle = '#090D16';
    ctx.textAlign = 'center';
    ctx.fillText(identity.categoryCode, catNameStartX + cW / 2, tierBarY + 35);
    catNameStartX += cW + 12;
  } else {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    drawRoundRect(catNameStartX, tierBarY + 18, 68, 24, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.font = `800 9.5px ${SANS_FONT}`;
    ctx.fillText('PASS TIER', catNameStartX + 9, tierBarY + 34);
    catNameStartX += 78;
  }

  ctx.textAlign = 'left';
  const catName = (data.zoneName || (isZoned ? theme.name : 'Official Couple Entry')).toUpperCase();
  const fitCat = fitSingleLineText(ctx, catName, cbX - catNameStartX - 12, '900', [22, 18, 16]);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = fitCat.font;
  ctx.fillText(fitCat.text, catNameStartX, tierBarY + 38);

  // =========================================================================
  // 2. SWISS BOARDING TELEMETRY STRIP (`CODE` | `FINAL REG NO`)
  // =========================================================================
  const telGrad = ctx.createLinearGradient(cardX, telemetryY, cardX + cardW, telemetryY);
  telGrad.addColorStop(0, '#F9F2E2');
  telGrad.addColorStop(0.5, '#FFFEFA');
  telGrad.addColorStop(1, '#F9F2E2');
  ctx.fillStyle = telGrad;
  ctx.fillRect(cardX, telemetryY, cardW, telemetryH);
  ctx.fillStyle = 'rgba(212, 168, 83, 0.45)';
  ctx.fillRect(cardX, telemetryY + telemetryH - 1, cardW, 1);

  let curX = cardX + 24;
  ctx.textAlign = 'left';

  if (identity.compactCode) {
    ctx.fillStyle = '#78716C';
    ctx.font = `800 9.5px ${SANS_FONT}`;
    ctx.fillText('CODE', curX, telemetryY + 23);
    ctx.fillStyle = '#7C4E12';
    ctx.font = `900 22px ${MONO_FONT}`;
    ctx.fillText(identity.compactCode, curX, telemetryY + 54);

    const wCode = ctx.measureText(identity.compactCode).width + 12;
    ctx.fillStyle = 'rgba(212, 168, 83, 0.45)';
    ctx.fillRect(curX + wCode + 14, telemetryY + 16, 1, telemetryH - 32);
    curX += wCode + 32;
  }

  ctx.fillStyle = '#78716C';
  ctx.font = `800 9.5px ${SANS_FONT}`;
  ctx.fillText('FINAL REGISTRATION NO.', curX, telemetryY + 23);

  const regMaxW = cardX + cardW - 24 - curX;
  if (identity.numberSegment) {
    ctx.font = `900 22px ${MONO_FONT}`;
    const pStr = `${identity.codePrefix}-`;
    const pW = ctx.measureText(pStr).width;
    ctx.font = `900 30px ${MONO_FONT}`;
    const sW = ctx.measureText(identity.numberSegment).width;
    if (pW + sW <= regMaxW) {
      ctx.fillStyle = '#57534E';
      ctx.font = `900 22px ${MONO_FONT}`;
      ctx.fillText(pStr, curX, telemetryY + 55);
      ctx.fillStyle = '#090D16';
      ctx.font = `900 30px ${MONO_FONT}`;
      ctx.fillText(identity.numberSegment, curX + pW, telemetryY + 55);
    } else {
      const f = fitSingleLineText(ctx, identity.finalNumber, regMaxW, '900', [26, 20], MONO_FONT);
      ctx.fillStyle = '#090D16';
      ctx.font = f.font;
      ctx.fillText(f.text, curX, telemetryY + 55);
    }
  } else {
    const f = fitSingleLineText(ctx, identity.finalNumber, regMaxW, '900', [28, 22], MONO_FONT);
    ctx.fillStyle = '#090D16';
    ctx.font = f.font;
    ctx.fillText(f.text, curX, telemetryY + 55);
  }

  // =========================================================================
  // 3. ALABASTER PORCELAIN QR SANCTUARY
  // =========================================================================
  const wmW = 280;
  const wmH = 26;
  const wmX = (width - wmW) / 2;
  const wmY = qrAreaY + 18;
  ctx.fillStyle = status.isExpiredOrDuplicate ? '#DC2626' : status.isRecentScan ? '#FDE047' : '#F3EFE6';
  drawRoundRect(wmX, wmY, wmW, wmH, 13);
  ctx.fill();
  ctx.strokeStyle = status.isExpiredOrDuplicate ? '#FECACA' : status.isRecentScan ? '#F59E0B' : 'rgba(212, 168, 83, 0.45)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = status.isExpiredOrDuplicate ? '#FFFFFF' : status.isRecentScan ? '#090D16' : '#065F46';
  ctx.font = `900 10px ${SANS_FONT}`;
  ctx.fillText(
    status.isExpiredOrDuplicate
      ? 'ALREADY SCANNED • DUPLICATE BLOCKED'
      : status.isRecentScan
        ? 'GATE ENTRY RECORDED • ADMITTED'
        : 'VERIFIED LIVE PASS • READY TO SCAN',
    width / 2,
    wmY + 16.5
  );

  const qrOuterSize = 248;
  const qrOuterX = (width - qrOuterSize) / 2;
  const qrOuterY = wmY + wmH + 16;
  drawViewfinderBrackets(ctx, qrOuterX - 8, qrOuterY - 8, qrOuterSize + 16, 22, 12, theme.canvas.trimColor);

  ctx.fillStyle = '#FFFFFF';
  drawRoundRect(qrOuterX, qrOuterY, qrOuterSize, qrOuterSize, 16);
  ctx.fill();
  ctx.strokeStyle = '#E7E5E4';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  await drawQrImageInBox(ctx, qrSrc, qrOuterX + 10, qrOuterY + 10, qrOuterSize - 20);

  ctx.fillStyle = '#44403C';
  ctx.textAlign = 'center';
  const scanCaption = hasGate ? `GATE CHECK-IN: ${gateText}` : 'PRESENT QR CODE AT ENTRANCE';
  const fitScanCaption = fitSingleLineText(ctx, scanCaption, innerW - 36, '900', [12, 10.5]);
  ctx.font = fitScanCaption.font;
  ctx.fillText(fitScanCaption.text, width / 2, qrOuterY + qrOuterSize + 24);

  // =========================================================================
  // 4. DIE-CUT CONCIERGE TEAR SEAM + HEART SEAL
  // =========================================================================
  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = 'rgba(199, 160, 82, 0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cardX + 28, notchY);
  ctx.lineTo(width / 2 - 40, notchY);
  ctx.moveTo(width / 2 + 40, notchY);
  ctx.lineTo(cardX + cardW - 28, notchY);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#FFFEFA';
  drawRoundRect(width / 2 - 34, notchY - 11, 68, 22, 11);
  ctx.fill();
  ctx.strokeStyle = 'rgba(212, 168, 83, 0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();

  drawVectorHeart(ctx, width / 2 - 14, notchY, 11, '#92621A');
  ctx.fillStyle = '#92621A';
  ctx.textAlign = 'left';
  ctx.font = `900 9px ${MONO_FONT}`;
  ctx.fillText('EDKL', width / 2 - 2, notchY + 3.5);

  // =========================================================================
  // 5. COUPLE MEDALLION CARD
  // =========================================================================
  ctx.fillStyle = '#FFFEFA';
  drawRoundRect(innerX, coupleY, innerW, coupleH, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(212, 168, 83, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const medRadius = 34;
  const medCx = innerX + 20 + medRadius;
  const medCy = coupleY + coupleH / 2;

  const haloGrad = ctx.createLinearGradient(medCx - medRadius, medCy - medRadius, medCx + medRadius, medCy + medRadius);
  haloGrad.addColorStop(0, '#B78428');
  haloGrad.addColorStop(0.5, '#FCE6A6');
  haloGrad.addColorStop(1, '#D4A853');
  ctx.fillStyle = haloGrad;
  ctx.beginPath();
  ctx.arc(medCx, medCy, medRadius + 3.5, 0, Math.PI * 2);
  ctx.fill();

  const drewPhoto = allowPhoto && (data.couplePhoto || data.photoThumbnailUrl)
    ? await loadAndDrawCircularCouplePhoto(ctx, data, medCx, medCy, medRadius)
    : false;

  if (!drewPhoto) {
    ctx.fillStyle = '#090D16';
    ctx.beginPath();
    ctx.arc(medCx, medCy, medRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F8DF9D';
    ctx.textAlign = 'center';
    ctx.font = `900 16px ${SANS_FONT}`;
    ctx.fillText('EDKL', medCx, medCy + 6);
  }

  ctx.fillStyle = '#090D16';
  ctx.beginPath();
  ctx.arc(medCx + medRadius * 0.72, medCy + medRadius * 0.72, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFEFA';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  drawVectorHeart(ctx, medCx + medRadius * 0.72, medCy + medRadius * 0.72, 10, '#F6C453');

  const cTextX = medCx + medRadius + 18;
  const priceLabel = data.zonePrice ? `₹${data.zonePrice.toLocaleString('en-IN')}` : '';
  const cMaxW = innerX + innerW - cTextX - (priceLabel ? 98 : 18);

  if (priceLabel) {
    ctx.font = `900 12.5px ${SANS_FONT}`;
    const pw = ctx.measureText(priceLabel).width + 20;
    const px = innerX + innerW - 16 - pw;
    const py = coupleY + 18;
    ctx.fillStyle = '#F4EFE6';
    drawRoundRect(px, py, pw, 24, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(212, 168, 83, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#1C1917';
    ctx.textAlign = 'center';
    ctx.fillText(priceLabel, px + pw / 2, py + 16);
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = '#8B5E16';
  ctx.font = `800 10px ${SANS_FONT}`;
  ctx.fillText('ADMIT 1 COUPLE  •  2 GUESTS', cTextX, coupleY + 33);

  const fitCouple = fitSingleLineText(ctx, data.coupleName || 'Respected Couple', cMaxW, '800', [21, 18, 15]);
  ctx.fillStyle = '#090D16';
  ctx.font = fitCouple.font;
  ctx.fillText(fitCouple.text, cTextX, coupleY + 60);

  ctx.fillStyle = '#78716C';
  ctx.font = `500 11.5px ${SANS_FONT}`;
  ctx.fillText(
    data.isRecordAttempt || data.isMegaEvent ? 'World Record Registered Couple' : 'Official Registered Guest',
    cTextX,
    coupleY + 81
  );

  // =========================================================================
  // 6. VENUE & SCHEDULE BLUEPRINT CARD
  // =========================================================================
  ctx.fillStyle = '#FFFEFA';
  drawRoundRect(innerX, eventY, innerW, eventH, 20);
  ctx.fill();
  ctx.strokeStyle = '#E7E5E4';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const evInX = innerX + 18;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#090D16';
  const fitProg = fitSingleLineText(ctx, data.programName || 'Ek Duje Ke Liye', innerW - 36, '800', [15.5, 13.5]);
  ctx.font = fitProg.font;
  ctx.fillText(fitProg.text, evInX, eventY + 29);

  const dateFull = formatToDDMMYYYY(data.programDate);
  drawVectorCalendar(ctx, evInX, eventY + 45, '#92621A', 14);
  ctx.fillStyle = '#1C1917';
  ctx.font = `700 13px ${SANS_FONT}`;
  ctx.fillText(dateFull, evInX + 20, eventY + 57);
  const dw = ctx.measureText(dateFull).width;

  const dotX = evInX + 20 + dw + 14;
  ctx.fillStyle = '#D6D3D1';
  ctx.fillText('•', dotX, eventY + 57);

  drawVectorClock(ctx, dotX + 14, eventY + 45, '#92621A', 14);
  ctx.fillStyle = '#1C1917';
  ctx.fillText(data.programTime || 'TBA', dotX + 34, eventY + 57);

  if (venueLines.length) {
    drawVectorMapPin(ctx, evInX, eventY + 73, '#92621A', 14);
    ctx.fillStyle = '#57534E';
    ctx.font = `500 12.5px ${SANS_FONT}`;
    venueLines.forEach((line, idx) => {
      ctx.fillText(line, evInX + 20, eventY + 85 + idx * 18);
    });
  }

  // =========================================================================
  // 7. AUDIT CREDENTIAL FOOTER
  // =========================================================================
  ctx.fillStyle = '#EFE9DC';
  drawRoundRect(innerX, footerY, innerW, footerH, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(212, 168, 83, 0.38)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#78716C';
  ctx.font = `600 11px ${SANS_FONT}`;
  ctx.fillText('Security Token:', innerX + 16, footerY + 24);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#1C1917';
  ctx.font = `800 11px ${MONO_FONT}`;
  ctx.fillText(data.passId, innerX + innerW - 16, footerY + 24);

  let noteY = footerY + 48;
  if (identity.inquiryReference) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#78716C';
    ctx.font = `600 11px ${SANS_FONT}`;
    ctx.fillText('Original Inquiry Ref:', innerX + 16, footerY + 45);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#292524';
    ctx.font = `800 11px ${MONO_FONT}`;
    ctx.fillText(identity.inquiryReference, innerX + innerW - 16, footerY + 45);
    noteY = footerY + 69;
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = '#7C4E12';
  ctx.font = `700 11px ${SANS_FONT}`;
  ctx.fillText('આપનું હાર્દિક સ્વાગત છે.', innerX + 16, noteY);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#57534E';
  ctx.font = `500 10.5px ${SANS_FONT}`;
  const guideTxt = `Max brightness  •  ${hasGate ? rawGate : 'Enter together'}  •  Valid Photo ID`;
  const fitGuide = fitSingleLineText(ctx, guideTxt, innerW - 180, '500', [10.5, 9.5]);
  ctx.font = fitGuide.font;
  ctx.fillText(fitGuide.text, innerX + innerW - 16, noteY);

  ctx.restore(); // end clip

  // Outer hairline metallic frame
  ctx.strokeStyle = theme.canvas.cardBorder;
  ctx.lineWidth = 2;
  traceTicketSilhouette(ctx, cardX, cardY, cardW, cardH, cardRadius, notchY, 15);
  ctx.stroke();

  return canvas;
}
