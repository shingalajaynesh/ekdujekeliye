import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { numberToWordsINR } from './invoice.policy.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS_DIR = path.resolve(__dirname, '../../../assets');
const FONT_LATIN = path.join(ASSETS_DIR, 'fonts', 'NotoSans-Regular.ttf');
const LOGO_PATH = path.join(ASSETS_DIR, 'brand', 'ekdl-logo.png');

function formatMoney(val) {
  return Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function formatDateDisplay(isoDate) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(isoDate || ''))) return isoDate || '';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return {
    dateText: dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }),
    weekday: dt.toLocaleDateString('en-IN', { weekday: 'long', timeZone: 'UTC' })
  };
}

export async function renderInvoicePdfBuffer(invoice) {
  const isGst = invoice.invoiceType === 'GST';
  const doc = new PDFDocument({ size: 'A4', margin: 28, autoFirstPage: true });
  const chunks = [];
  doc.on('data', c => chunks.push(c));

  const donePromise = new Promise((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  if (fs.existsSync(FONT_LATIN)) {
    doc.registerFont('Noto', FONT_LATIN);
    doc.font('Noto');
  }

  const left = 28;
  const pageWidth = 595.28 - 56; // 539.28
  const right = left + pageWidth;
  let y = 28;

  // Outer A4 Box
  doc.lineWidth(1.2).rect(left, y, pageWidth, 785).stroke('#111827');

  // Header Band
  if (fs.existsSync(LOGO_PATH)) {
    try {
      doc.image(LOGO_PATH, left + 12, y + 10, { height: 42 });
    } catch { /* ignore */ }
  }

  doc.fontSize(17).fillColor('#881337').text(
    isGst ? 'TAX INVOICE' : 'INVOICE',
    left,
    y + 12,
    { width: pageWidth - 14, align: 'right' }
  );
  doc.fontSize(8.5).fillColor('#374151').text(
    isGst ? 'ORIGINAL FOR RECIPIENT (Issued u/s 31 of CGST Act, 2017)' : 'PROGRAM & SERVICE BILL (NON-GST)',
    left,
    y + 33,
    { width: pageWidth - 14, align: 'right' }
  );

  y += 62;
  doc.moveTo(left, y).lineTo(right, y).lineWidth(0.8).stroke('#111827');

  // Parties Section (Seller | Buyer)
  const midX = left + pageWidth / 2;
  const partiesTop = y;

  // Seller
  let sy = partiesTop + 8;
  doc.fontSize(8).fillColor('#6b7280').text('BILLED BY (ISSUER)', left + 10, sy);
  sy += 12;
  doc.fontSize(11).fillColor('#111827').text(invoice.issuer.legalName || invoice.issuer.displayName, left + 10, sy, { width: pageWidth / 2 - 20 });
  sy = doc.y + 3;
  doc.fontSize(8.5).fillColor('#374151');
  if (isGst && invoice.issuer.gstin) {
    doc.text(`GSTIN: ${invoice.issuer.gstin}`, left + 10, sy);
    sy = doc.y + 2;
  }
  if (invoice.issuer.panNumber) {
    doc.text(`PAN No.: ${invoice.issuer.panNumber}`, left + 10, sy);
    sy = doc.y + 2;
  }
  doc.text(`State: ${invoice.issuer.stateName || 'Gujarat'} (${invoice.issuer.stateCode || '24'})`, left + 10, sy);
  sy = doc.y + 2;
  if (invoice.issuer.phone) {
    doc.text(`Phone: ${invoice.issuer.phone}`, left + 10, sy);
    sy = doc.y + 2;
  }
  if (invoice.issuer.email) {
    doc.text(`Email: ${invoice.issuer.email}`, left + 10, sy);
    sy = doc.y + 2;
  }
  if (invoice.issuer.address) {
    doc.text(invoice.issuer.address, left + 10, sy, { width: pageWidth / 2 - 20 });
    sy = doc.y + 2;
  }

  // Buyer
  let by = partiesTop + 8;
  doc.fontSize(8).fillColor('#6b7280').text('INVOICE TO (RECEIVER)', midX + 10, by);
  by += 12;
  doc.fontSize(11).fillColor('#111827').text(invoice.buyer.name, midX + 10, by, { width: pageWidth / 2 - 20 });
  by = doc.y + 3;
  doc.fontSize(8.5).fillColor('#374151');
  if (invoice.buyer.contactPerson && invoice.buyer.contactPerson !== invoice.buyer.name) {
    doc.text(`Attn: ${invoice.buyer.contactPerson}`, midX + 10, by);
    by = doc.y + 2;
  }
  if (invoice.buyer.gstin) {
    doc.text(`Buyer GSTIN: ${invoice.buyer.gstin}`, midX + 10, by);
    by = doc.y + 2;
  }
  if (invoice.buyer.panNumber) {
    doc.text(`PAN No.: ${invoice.buyer.panNumber}`, midX + 10, by);
    by = doc.y + 2;
  }
  if (invoice.buyer.phone) {
    doc.text(`Mobile: ${invoice.buyer.phone}`, midX + 10, by);
    by = doc.y + 2;
  }
  if (invoice.buyer.address) {
    doc.text(`Address: ${invoice.buyer.address}`, midX + 10, by, { width: pageWidth / 2 - 20 });
    by = doc.y + 2;
  }
  doc.text(`Place of Supply: ${invoice.buyer.stateName || 'Gujarat'} (${invoice.buyer.stateCode || '24'})`, midX + 10, by);
  by = doc.y + 2;

  y = Math.max(sy, by) + 8;
  doc.moveTo(midX, partiesTop).lineTo(midX, y).lineWidth(0.6).stroke('#9ca3af');
  doc.moveTo(left, y).lineTo(right, y).lineWidth(0.8).stroke('#111827');

  // Metadata Strip
  const dateInfo = formatDateDisplay(invoice.invoiceDate);
  const metaY = y;
  doc.rect(left, metaY, pageWidth, 34).fill('#f9fafb');
  doc.fillColor('#6b7280').fontSize(7.5);
  doc.text('INVOICE NO.', left + 10, metaY + 5);
  doc.text('INVOICE DATE', left + 145, metaY + 5);
  doc.text('DAY', left + 260, metaY + 5);
  doc.text('REF / BOOKING', left + 350, metaY + 5);
  doc.text(isGst ? 'HSN / SAC' : 'STATUS', left + 455, metaY + 5);

  doc.fillColor('#111827').fontSize(9.5);
  doc.text(invoice.invoiceNumber, left + 10, metaY + 17);
  doc.text(dateInfo.dateText || invoice.invoiceDate, left + 145, metaY + 17);
  doc.text(dateInfo.weekday || '-', left + 260, metaY + 17);
  doc.text(invoice.bookingCode || 'Direct Bill', left + 350, metaY + 17);
  doc.text(isGst ? (invoice.gstConfig?.sacCode || '999691') : invoice.status, left + 455, metaY + 17);

  y = metaY + 34;
  doc.moveTo(left, y).lineTo(right, y).lineWidth(0.8).stroke('#111827');

  // Line Items Header
  doc.rect(left, y, pageWidth, 22).fill('#f3f4f6');
  doc.fillColor('#111827').fontSize(8.5);
  doc.text('Sr.', left + 8, y + 7, { width: 24, align: 'center' });
  doc.text('Description of Service / Program', left + 38, y + 7, { width: 255 });
  doc.text('Qty', left + 298, y + 7, { width: 45, align: 'center' });
  doc.text('Rate (₹)', left + 348, y + 7, { width: 85, align: 'right' });
  doc.text('Amount (₹)', left + 440, y + 7, { width: 90, align: 'right' });

  y += 22;
  doc.moveTo(left, y).lineTo(right, y).lineWidth(0.7).stroke('#111827');

  // Line Items Rows
  const itemsStartY = y;
  (invoice.lineItems || []).forEach((item, idx) => {
    const rowY = y + 7;
    doc.fillColor('#111827').fontSize(9);
    doc.text(String(idx + 1), left + 8, rowY, { width: 24, align: 'center' });
    doc.text(item.description, left + 38, rowY, { width: 255 });
    const descBottom = doc.y;
    doc.text(`${item.qty} ${item.unitLabel || ''}`.trim(), left + 298, rowY, { width: 45, align: 'center' });
    doc.text(formatMoney(item.rate), left + 348, rowY, { width: 85, align: 'right' });
    doc.text(formatMoney(item.amount), left + 440, rowY, { width: 90, align: 'right' });
    y = Math.max(descBottom + 6, rowY + 18);
    doc.moveTo(left, y).lineTo(right, y).lineWidth(0.4).stroke('#e5e7eb');
  });

  // Pad minimum table space
  const minTableEndY = Math.max(y + 12, itemsStartY + 145);
  y = minTableEndY;
  doc.moveTo(left, y).lineTo(right, y).lineWidth(0.8).stroke('#111827');

  // Totals Split Section
  const totalsTop = y;
  const calcLeft = left + 305;

  // Left: Amount in words + QR
  doc.fontSize(8).fillColor('#6b7280').text('GRAND TOTAL IN WORDS', left + 10, totalsTop + 8);
  doc.fontSize(9.5).fillColor('#111827').text(numberToWordsINR(invoice.grandTotal), left + 10, totalsTop + 20, { width: 285 });

  try {
    const qrText = `INV:${invoice.invoiceNumber}|DATE:${invoice.invoiceDate}|AMT:${invoice.grandTotal}|ISSUER:${invoice.issuer.displayName}`;
    const qrDataUrl = await QRCode.toDataURL(qrText, { margin: 1, width: 90 });
    const qrBase64 = qrDataUrl.split(',')[1];
    doc.image(Buffer.from(qrBase64, 'base64'), left + 10, totalsTop + 56, { width: 52, height: 52 });
    doc.fontSize(7.5).fillColor('#4b5563').text(
      `Verification Ref: ${invoice.invoiceNumber}\n${isGst ? `Tax Mode: ${invoice.gstConfig.mode} (${invoice.gstConfig.taxType})` : 'Non-GST Invoice Record'}`,
      left + 70,
      totalsTop + 64,
      { width: 220 }
    );
  } catch { /* ignore */ }

  // Right: Calculation lines
  let cy = totalsTop + 6;
  const drawCalcRow = (label, val, bold = false, bg = null) => {
    if (bg) {
      doc.rect(calcLeft, cy - 2, right - calcLeft, 19).fill(bg);
    }
    doc.fillColor('#374151').fontSize(bold ? 9.5 : 8.5).text(label, calcLeft + 8, cy, { width: 130 });
    doc.fillColor('#111827').fontSize(bold ? 9.5 : 8.5).text(val, calcLeft + 135, cy, { width: right - calcLeft - 145, align: 'right' });
    cy += 18;
  };

  drawCalcRow('Sub-Total:', `₹${formatMoney(invoice.subtotal)}`);
  if (invoice.discountAmount > 0) {
    drawCalcRow('Discount (-):', `- ₹${formatMoney(invoice.discountAmount)}`);
  }
  if (isGst) {
    drawCalcRow('Taxable Value:', `₹${formatMoney(invoice.taxableAmount)}`);
    if (invoice.gstConfig?.taxType === 'IGST') {
      drawCalcRow(`IGST (${invoice.gstConfig.ratePercent || 18}%):`, `₹${formatMoney(invoice.igstAmount)}`);
    } else {
      const half = (invoice.gstConfig?.ratePercent || 18) / 2;
      drawCalcRow(`CGST (${half}%):`, `₹${formatMoney(invoice.cgstAmount)}`);
      drawCalcRow(`SGST (${half}%):`, `₹${formatMoney(invoice.sgstAmount)}`);
    }
  }
  drawCalcRow('Grand Total:', `₹${formatMoney(invoice.grandTotal)}`, true, '#f3f4f6');
  if (invoice.advanceAdjusted > 0) {
    drawCalcRow('Advance / Received:', `₹${formatMoney(invoice.advanceAdjusted)}`);
    drawCalcRow('Balance Due:', `₹${formatMoney(invoice.balanceDue)}`, true);
  }

  y = Math.max(totalsTop + 122, cy + 6);
  doc.moveTo(calcLeft, totalsTop).lineTo(calcLeft, y).lineWidth(0.7).stroke('#111827');
  doc.moveTo(left, y).lineTo(right, y).lineWidth(0.8).stroke('#111827');

  // Payment Mode & Bank Details Section
  const bankTop = y;
  const bank = invoice.issuer.bankAccount || {};
  doc.fontSize(8.5).fillColor('#881337').text('PAYMENT MODES', left + 10, bankTop + 8);
  const ticks = invoice.paymentModeTicks || {};
  const modes = [
    ['Cash', ticks.cash],
    ['Cheque', ticks.cheque],
    ['Net Banking / UPI', ticks.netBanking],
    ['Angadiya', ticks.angadiya]
  ];
  let my = bankTop + 23;
  doc.fontSize(8.5).fillColor('#111827');
  for (const [mLabel, checked] of modes) {
    doc.text(`[ ${checked ? '✓' : ' '} ]  ${mLabel}`, left + 10, my);
    my += 15;
  }

  // Bank details right side
  doc.fontSize(8.5).fillColor('#881337').text('BANK DETAILS FOR PAYMENT', midX + 10, bankTop + 8);
  let bky = bankTop + 23;
  doc.fontSize(8.5).fillColor('#111827');
  if (bank.bankName) {
    doc.text(`Bank: ${bank.bankName}${bank.branchName ? ` (${bank.branchName})` : ''}`, midX + 10, bky, { width: 250 });
    bky = doc.y + 2;
    doc.text(`A/c Holder: ${bank.accountHolderName || ''}`, midX + 10, bky, { width: 250 });
    bky = doc.y + 2;
    doc.text(`Account No.: ${bank.accountNumber || ''}`, midX + 10, bky, { width: 250 });
    bky = doc.y + 2;
    doc.text(`IFSC: ${bank.ifscCode || ''}${bank.upiId ? `  |  UPI: ${bank.upiId}` : ''}`, midX + 10, bky, { width: 250 });
  } else {
    doc.text('Refer official office desk for bank transfer coordinates.', midX + 10, bky);
  }

  y = Math.max(my, doc.y + 10) + 6;
  doc.moveTo(midX, bankTop).lineTo(midX, y).lineWidth(0.6).stroke('#9ca3af');
  doc.moveTo(left, y).lineTo(right, y).lineWidth(0.8).stroke('#111827');

  // Footer & Notes + Stamp Seal
  if (invoice.notes) {
    doc.fontSize(8).fillColor('#4b5563').text(`Notes: ${invoice.notes}`, left + 10, y + 8, { width: 340 });
  }

  // Draw Official Seal Circle bottom-right
  const sealX = right - 72;
  const sealY = 742;
  doc.circle(sealX, sealY, 32).lineWidth(1.5).stroke('#0f4c81');
  doc.circle(sealX, sealY, 27).lineWidth(0.7).stroke('#0f4c81');
  doc.fontSize(6.5).fillColor('#0f4c81').text(invoice.issuer.displayName.toUpperCase(), sealX - 28, sealY - 12, { width: 56, align: 'center' });
  doc.fontSize(6).text(isGst ? 'GST REGD.' : 'AUTHORIZED', sealX - 24, sealY - 1, { width: 48, align: 'center' });
  doc.text('SIGNATORY', sealX - 24, sealY + 8, { width: 48, align: 'center' });

  doc.fontSize(8).fillColor('#6b7280').text(
    `This is a computer-generated invoice issued by ${invoice.issuer.legalName || invoice.issuer.displayName}.`,
    left + 10,
    792,
    { width: pageWidth - 20, align: 'center' }
  );

  doc.end();
  return donePromise;
}
