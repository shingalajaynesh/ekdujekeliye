/**
 * Finance audit PDF, drawn live from the same ledger the Finance page shows (financeService.getFinancialOverview).
 * "Direct" leaves out Razorpay so bank/UPI/cash collections can be checked against statements on their own.
 * Phone numbers and e-mails are left out: the audit needs amounts and references, not contact details.
 * Gujarati names and the ₹ sign are drawn with Noto Sans Gujarati; text switches font per script run.
 */
import PDFDocument from 'pdfkit';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const fontFile = (subset, weight) => require.resolve(`@fontsource/noto-sans-gujarati/files/noto-sans-gujarati-${subset}-${weight}-normal.woff`);

const FONTS = {
  latin: { regular: fontFile('latin', 400), bold: fontFile('latin', 700) },
  gujarati: { regular: fontFile('gujarati', 400), bold: fontFile('gujarati', 700) }
};

const COLORS = { text: '#1F2937', muted: '#64748B', line: '#E2E8F0', head: '#881337', band: '#FAF9F6' };
const PAGE = { margin: 36, rowHeight: 16 };

// Gujarati block, the rupee sign and zero-width joiners go to the Gujarati font; everything else to Latin.
const isGujaratiChar = (ch) => /[઀-૿₹‌‍।॥]/.test(ch);

export function splitScriptRuns(text) {
  const runs = [];
  for (const ch of String(text ?? '')) {
    const gu = isGujaratiChar(ch);
    const last = runs[runs.length - 1];
    if (last && last.gu === gu) last.text += ch;
    else runs.push({ text: ch, gu });
  }
  return runs;
}

const rupees = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;

const istStamp = (value) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true
  }).format(d);
};

/** Write one line of mixed-script text inside a fixed box, cut with an ellipsis if it does not fit. */
function writeText(doc, text, x, y, width, { bold = false, size = 8, color = COLORS.text, align = 'left' } = {}) {
  const weight = bold ? 'bold' : 'regular';
  let runs = splitScriptRuns(text);
  if (runs.length === 0) return;

  const measure = (rs) => rs.reduce((w, r) => w + doc.font(FONTS[r.gu ? 'gujarati' : 'latin'][weight]).fontSize(size).widthOfString(r.text), 0);
  if (measure(runs) > width) {
    // Trim characters from the end until it fits with an ellipsis.
    let chars = [...String(text)];
    while (chars.length > 1 && measure(splitScriptRuns(`${chars.join('')}…`)) > width) chars = chars.slice(0, -1);
    runs = splitScriptRuns(`${chars.join('')}…`);
  }
  const total = measure(runs);
  let cx = align === 'right' ? x + width - total : x;
  doc.fillColor(color);
  for (const r of runs) {
    doc.font(FONTS[r.gu ? 'gujarati' : 'latin'][weight]).fontSize(size);
    doc.text(r.text, cx, y, { lineBreak: false });
    cx += doc.widthOfString(r.text);
  }
}

/** Draw a table with a repeating header; starts new pages as needed. */
function drawTable(doc, title, columns, rows, { emptyText = 'Nothing to show.' } = {}) {
  const left = PAGE.margin;
  const width = doc.page.width - PAGE.margin * 2;
  const totalWeight = columns.reduce((s, c) => s + c.w, 0);
  const cols = columns.map((c) => ({ ...c, px: (c.w / totalWeight) * width }));
  const bottom = () => doc.page.height - PAGE.margin - 20;

  const header = () => {
    const y = doc.y;
    doc.rect(left, y, width, PAGE.rowHeight).fill(COLORS.band);
    let x = left;
    for (const c of cols) {
      writeText(doc, c.label, x + 3, y + 4, c.px - 6, { bold: true, size: 7.5, color: COLORS.muted, align: c.align });
      x += c.px;
    }
    doc.y = y + PAGE.rowHeight;
  };

  if (doc.y + 60 > bottom()) doc.addPage();
  writeText(doc, title, left, doc.y, width, { bold: true, size: 11, color: COLORS.head });
  doc.y += 18;
  header();

  if (rows.length === 0) {
    writeText(doc, emptyText, left + 3, doc.y + 4, width - 6, { size: 8, color: COLORS.muted });
    doc.y += PAGE.rowHeight + 10;
    return;
  }

  for (const row of rows) {
    if (doc.y + PAGE.rowHeight > bottom()) { doc.addPage(); header(); }
    const y = doc.y;
    let x = left;
    cols.forEach((c, i) => {
      writeText(doc, row[i], x + 3, y + 4, c.px - 6, { size: 8, align: c.align, bold: Boolean(row.bold) });
      x += c.px;
    });
    doc.moveTo(left, y + PAGE.rowHeight).lineTo(left + width, y + PAGE.rowHeight).lineWidth(0.4).strokeColor(COLORS.line).stroke();
    doc.y = y + PAGE.rowHeight;
  }
  doc.y += 14;
}

/**
 * @param {object} summary   financeService.getFinancialOverview() result
 * @param {object} options   { directOnly, scopeLabel, generatedBy }
 * @returns {Promise<Buffer>}
 */
export function buildFinanceAuditPdf(summary, { directOnly = false, scopeLabel = 'All events', generatedBy = '' } = {}) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: PAGE.margin, bufferPages: true, info: { Title: 'Ek Duje Ke Liye — Financial Audit Report' } });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const width = doc.page.width - PAGE.margin * 2;
    const keepMethod = (key) => !directOnly || key !== 'razorpay';
    const verified = (summary.verifiedTransactions || []).filter((t) => keepMethod(t.methodKey));
    const paidAmount = verified.reduce((s, t) => s + (Number(t.amount) || 0), 0);

    // Heading
    writeText(doc, 'Ek Duje Ke Liye — Financial Audit Report', PAGE.margin, PAGE.margin, width, { bold: true, size: 16, color: COLORS.head });
    writeText(doc, directOnly ? 'Direct collections only (bank, UPI, cash — Razorpay left out)' : 'All collections', PAGE.margin, PAGE.margin + 24, width, { size: 9, color: COLORS.muted });
    writeText(doc, `Scope: ${scopeLabel}`, PAGE.margin, PAGE.margin + 38, width, { size: 9 });
    writeText(doc, `Generated: ${istStamp(new Date())} IST${generatedBy ? ` · by ${generatedBy}` : ''}`, PAGE.margin, PAGE.margin + 51, width, { size: 9, color: COLORS.muted });
    doc.y = PAGE.margin + 74;

    // Key figures (direct view counts only the methods it lists)
    const figures = [
      ['Paid couples', String(verified.length)],
      ['Collected', rupees(paidAmount)],
      ['Pending couples', `${summary.pendingCouples || 0} · ${rupees(summary.pendingAmount)}`],
      ['Rejected / refunded', String(summary.rejectedCount || 0)]
    ];
    const boxW = width / figures.length;
    const boxTop = doc.y; // writing text moves doc.y, so every box uses this fixed top
    figures.forEach(([label, value], i) => {
      const x = PAGE.margin + i * boxW;
      doc.rect(x + 2, boxTop, boxW - 4, 40).lineWidth(0.6).strokeColor(COLORS.line).stroke();
      writeText(doc, label, x + 8, boxTop + 7, boxW - 16, { size: 7.5, color: COLORS.muted });
      writeText(doc, value, x + 8, boxTop + 20, boxW - 16, { bold: true, size: 11 });
    });
    doc.y = boxTop + 56;

    const methods = Object.entries(summary.methods || {}).filter(([key, m]) => keepMethod(key) && m.count > 0);
    drawTable(doc, 'By payment method',
      [{ label: 'Method', w: 6 }, { label: 'Couples', w: 1.4, align: 'right' }, { label: 'Amount', w: 2, align: 'right' }],
      methods.map(([, m]) => [m.label, String(m.count), rupees(m.amount)]),
      { emptyText: 'No collections for this scope.' });

    if (!directOnly) {
      drawTable(doc, 'By tier',
        [{ label: 'Tier', w: 4 }, { label: 'Paid', w: 1.2, align: 'right' }, { label: 'Collected', w: 2, align: 'right' }, { label: 'Pending', w: 1.2, align: 'right' }, { label: 'Pending value', w: 2, align: 'right' }],
        (summary.tiers || []).map((t) => [t.name, String(t.approvedCount), rupees(t.approvedAmount), String(t.pendingCount), rupees(t.pendingAmount)]));
    }

    const events = (summary.eventBreakdown || []).filter((e) => e.paidRegistrations > 0 || e.pendingRegistrations > 0);
    if (!directOnly && events.length > 1) {
      drawTable(doc, 'By event',
        [{ label: 'Event', w: 5 }, { label: 'Date', w: 1.8 }, { label: 'Paid', w: 1.1, align: 'right' }, { label: 'Collected', w: 2, align: 'right' }, { label: 'Pending', w: 1.1, align: 'right' }],
        events.map((e) => [e.name, e.date || '', String(e.paidRegistrations), rupees(e.grossRevenue), String(e.pendingRegistrations || 0)]));
    }

    drawTable(doc, `Paid couples (${verified.length})`,
      [{ label: '#', w: 0.7, align: 'right' }, { label: 'Pass ID', w: 2.4 }, { label: 'Couple', w: 4 }, { label: 'Tier', w: 2.2 }, { label: 'Method', w: 3 }, { label: 'UTR / reference', w: 3 }, { label: 'Amount', w: 1.6, align: 'right' }, { label: 'Paid on', w: 2.6 }],
      verified.map((t, i) => [String(i + 1), t.inquiryId, t.coupleName, t.tier, t.method, t.utr, rupees(t.amount), istStamp(t.paidAt)]));

    const unmatched = summary.unmatchedStatementCredits || [];
    if (unmatched.length > 0) {
      drawTable(doc, `Bank credits not matched to a couple (${unmatched.length})`,
        [{ label: 'Bank', w: 3 }, { label: 'Date', w: 2 }, { label: 'UTR', w: 3 }, { label: 'Payer', w: 3.5 }, { label: 'Amount', w: 1.6, align: 'right' }],
        unmatched.map((u) => [u.bank, u.date, u.utr, u.payer, rupees(u.amount)]));
    }

    // Page numbers
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      doc.page.margins.bottom = 0; // footer sits inside the bottom margin; stop pdfkit adding a page for it
      writeText(doc, `Page ${i + 1} of ${range.count}`, PAGE.margin, doc.page.height - PAGE.margin + 6, width, { size: 7.5, color: COLORS.muted, align: 'right' });
    }
    doc.end();
  });
}
