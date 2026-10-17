import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import mongoose from 'mongoose';
import QRCode from '../../../frontend/node_modules/qrcode/lib/index.js';

// Amount to words converter in Indian currency format
function numberToWordsINR(num) {
  const a = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'
  ];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function inWords(n) {
    if (n < 20) return a[n];
    const digit = n % 10;
    return b[Math.floor(n / 10)] + (digit ? ' ' + a[digit] : '');
  }

  const integerPart = Math.floor(num);
  const paisaPart = Math.round((num - integerPart) * 100);

  if (integerPart === 0 && paisaPart === 0) return 'Zero Rupees Only';

  let str = '';
  const crore = Math.floor(integerPart / 10000000);
  const lakh = Math.floor((integerPart % 10000000) / 100000);
  const thousand = Math.floor((integerPart % 100000) / 1000);
  const hundred = Math.floor((integerPart % 1000) / 100);
  const rest = integerPart % 100;

  if (crore) str += inWords(crore) + ' Crore ';
  if (lakh) str += inWords(lakh) + ' Lakh ';
  if (thousand) str += inWords(thousand) + ' Thousand ';
  if (hundred) str += inWords(hundred) + ' Hundred ';
  if (rest) str += (str ? 'and ' : '') + inWords(rest) + ' ';

  str = 'Rupees ' + str.trim();
  if (paisaPart > 0) {
    str += ' and ' + inWords(paisaPart) + ' Paise';
  }
  return str + ' Only';
}

function calculateGstInclusive(totalGross) {
  const gross = Number(totalGross);
  const taxable = Math.round((gross / 1.18) * 100) / 100;
  const totalTax = Math.round((gross - taxable) * 100) / 100;
  const cgst = Math.round((totalTax / 2) * 100) / 100;
  const sgst = Math.round((totalTax - cgst) * 100) / 100;

  return {
    gross: gross.toFixed(2),
    taxable: taxable.toFixed(2),
    cgst: cgst.toFixed(2),
    sgst: sgst.toFixed(2),
    totalTax: totalTax.toFixed(2),
    cgstRate: '9%',
    sgstRate: '9%',
    totalGstRate: '18%'
  };
}

async function main() {
  console.log('[1/5] Loading environment & database...');
  const envContent = fs.readFileSync('.env', 'utf-8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      process.env[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
    }
  }

  const uri = process.env.PROD_MONGO_URI || process.env.MONGO_URI;
  await mongoose.connect(uri);

  const octDb = mongoose.connection.useDb('ekdujekeliye_oct25');
  
  // Pick sample couple Kaushal Vaghani (EKDL-HB-0721)
  let couple = await octDb.collection('submission').findOne({ inquiryId: 'EKDL-HB-0721' });
  if (!couple) {
    couple = await octDb.collection('submission').findOne({ status: 'approved', 'payment.status': 'captured' });
  }

  if (!couple) {
    throw new Error('No approved couple found in database!');
  }

  console.log(`[2/5] Selected couple: ${couple.husbandName} & ${couple.wifeName} (${couple.inquiryId})`);

  // Load logos as base64
  const ekLogoPath = path.resolve('../frontend/public/logo.png');
  const manasLogoPath = 'C:/Users/jayne/Downloads/MANAS NEW LOGO.png';

  const ekLogoBase64 = fs.existsSync(ekLogoPath) ? fs.readFileSync(ekLogoPath).toString('base64') : '';
  const manasLogoBase64 = fs.existsSync(manasLogoPath) ? fs.readFileSync(manasLogoPath).toString('base64') : '';

  // Generate QR code for verification
  const qrData = `https://ekdujekeliye.com/p/${couple.customerToken || couple.inquiryId}`;
  const qrBase64 = await QRCode.toDataURL(qrData, { margin: 1, width: 110, color: { dark: '#000000', light: '#ffffff' } });

  // Format dates
  const paymentDate = couple.payment?.paidAt 
    ? new Date(couple.payment.paidAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    : '14-Oct-2026';

  const totalAmount = couple.payment?.amount || couple.zonePrice || 999;
  const gst = calculateGstInclusive(totalAmount);
  const amountInWords = numberToWordsINR(totalAmount);
  const taxInWords = numberToWordsINR(Number(gst.totalTax));

  // Clean Invoice Number
  const cleanId = couple.inquiryId.replace(/[^0-9]/g, '') || '0721';
  const invoiceNo = `EDKL/2026-27/${cleanId.padStart(4, '0')}`;

  // Recipient details (No address per instructions)
  const coupleName = `${couple.husbandName || ''} & ${couple.wifeName || ''} ${couple.surname && !couple.husbandName?.includes(couple.surname) ? couple.surname : ''}`.trim();
  const phone = couple.phoneNumber || couple.husband?.phone || couple.wife?.phone || 'N/A';
  const email = couple.husband?.email || couple.wife?.email || 'N/A';
  const tierName = couple.zoneName || 'Heartbeat';

  console.log('[3/5] Generating Clean Corporate Tax Invoice HTML (Zero AI fluff, Zero gradients, Zero emojis)...');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>TAX INVOICE - ${invoiceNo}</title>
<style>
  @page {
    size: A4 portrait;
    margin: 0;
  }

  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }

  body {
    font-family: Arial, Helvetica, "Segoe UI", sans-serif;
    color: #000000;
    background: #ffffff;
    width: 210mm;
    height: 297mm;
    margin: 0 auto;
    padding: 10mm 12mm;
    font-size: 11px;
    line-height: 1.35;
  }

  /* Formal Indian Accounting Grid Box */
  .invoice-box {
    border: 1.5px solid #000000;
    width: 100%;
    height: 277mm;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    background: #ffffff;
  }

  .section-border-bottom {
    border-bottom: 1px solid #000000;
  }

  /* Header */
  .top-header {
    display: table;
    width: 100%;
    padding: 8px 12px;
  }

  .header-left {
    display: table-cell;
    width: 50%;
    vertical-align: middle;
  }

  .header-left-inner {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .brand-logo-img {
    height: 48px;
    object-fit: contain;
  }

  .manas-logo-header {
    height: 40px;
    width: 40px;
    object-fit: contain;
    border: 1px solid #cccccc;
    border-radius: 50%;
  }

  .header-right {
    display: table-cell;
    width: 50%;
    vertical-align: middle;
    text-align: right;
  }

  .invoice-title {
    font-size: 20px;
    font-weight: bold;
    letter-spacing: 1px;
    text-transform: uppercase;
    color: #000000;
  }

  .invoice-subtitle {
    font-size: 10px;
    font-weight: bold;
    color: #333333;
    margin-top: 1px;
  }

  .invoice-rule {
    font-size: 8.5px;
    color: #555555;
    margin-top: 2px;
  }

  /* Supplier and Buyer Block (2 columns) */
  .parties-table {
    width: 100%;
    border-collapse: collapse;
  }

  .parties-table td {
    padding: 8px 12px;
    vertical-align: top;
    font-size: 10.5px;
    line-height: 1.4;
  }

  .parties-table td.col-seller {
    width: 50%;
    border-right: 1px solid #000000;
  }

  .parties-table td.col-buyer {
    width: 50%;
  }

  .party-header {
    font-size: 10px;
    font-weight: bold;
    text-transform: uppercase;
    color: #555555;
    letter-spacing: 0.5px;
    margin-bottom: 4px;
    border-bottom: 1px solid #e0e0e0;
    padding-bottom: 2px;
  }

  .party-name {
    font-size: 13px;
    font-weight: bold;
    color: #000000;
    margin-bottom: 2px;
  }

  .meta-grid-table {
    width: 100%;
    border-collapse: collapse;
    background: #fafafa;
  }

  .meta-grid-table td {
    border-right: 1px solid #000000;
    padding: 5px 8px;
    font-size: 10px;
    vertical-align: top;
  }

  .meta-grid-table td:last-child {
    border-right: none;
  }

  .meta-lbl {
    font-size: 9px;
    color: #555555;
    text-transform: uppercase;
    display: block;
    margin-bottom: 1px;
  }

  .meta-val {
    font-size: 10.5px;
    font-weight: bold;
    color: #000000;
  }

  /* Items Table */
  .items-table {
    width: 100%;
    border-collapse: collapse;
  }

  .items-table th {
    background: #f0f0f0;
    color: #000000;
    font-size: 9.5px;
    font-weight: bold;
    text-transform: uppercase;
    padding: 6px 6px;
    border-bottom: 1px solid #000000;
    border-right: 1px solid #000000;
    text-align: center;
  }

  .items-table th:last-child {
    border-right: none;
  }

  .items-table td {
    padding: 8px 6px;
    font-size: 10.5px;
    border-right: 1px solid #000000;
    vertical-align: top;
  }

  .items-table td:last-child {
    border-right: none;
  }

  .item-title {
    font-weight: bold;
    color: #000000;
    font-size: 11px;
  }

  .item-desc {
    font-size: 9.5px;
    color: #444444;
    margin-top: 3px;
    line-height: 1.35;
  }

  /* Empty filler row to give standard accounting height */
  .filler-row td {
    height: 120px;
    border-bottom: 1px solid #000000;
  }

  /* Totals Section */
  .totals-row-table {
    width: 100%;
    border-collapse: collapse;
  }

  .totals-row-table td {
    vertical-align: top;
  }

  .words-col {
    width: 58%;
    padding: 8px 12px;
    border-right: 1px solid #000000;
    font-size: 10px;
  }

  .calculation-col {
    width: 42%;
    padding: 0;
  }

  .calc-table {
    width: 100%;
    border-collapse: collapse;
  }

  .calc-table td {
    padding: 4px 10px;
    font-size: 10.5px;
    border-bottom: 1px solid #e0e0e0;
  }

  .calc-table tr:last-child td {
    border-bottom: none;
  }

  .calc-lbl {
    color: #333333;
  }

  .calc-val {
    text-align: right;
    font-weight: bold;
    color: #000000;
  }

  .calc-grand-total {
    background: #f0f0f0;
    border-top: 1px solid #000000 !important;
  }

  .calc-grand-total td {
    padding: 6px 10px;
    font-size: 12px;
    font-weight: bold;
  }

  /* Tax Summary Table (Standard Indian GST Layout) */
  .tax-summary-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 9.5px;
  }

  .tax-summary-table th {
    background: #f9f9f9;
    padding: 4px 6px;
    border-bottom: 1px solid #000000;
    border-right: 1px solid #e0e0e0;
    text-align: center;
    font-weight: bold;
  }

  .tax-summary-table th:last-child {
    border-right: none;
  }

  .tax-summary-table td {
    padding: 4px 6px;
    border-right: 1px solid #e0e0e0;
    border-bottom: 1px solid #000000;
    text-align: right;
  }

  .tax-summary-table td:first-child {
    text-align: center;
  }

  .tax-summary-table td:last-child {
    border-right: none;
  }

  /* Bottom Sign-off Section */
  .bottom-table {
    width: 100%;
    border-collapse: collapse;
  }

  .bottom-table td {
    padding: 8px 12px;
    vertical-align: bottom;
  }

  .terms-box {
    width: 50%;
    border-right: 1px solid #000000;
    font-size: 9px;
    color: #444444;
    line-height: 1.4;
  }

  .terms-heading {
    font-weight: bold;
    text-transform: uppercase;
    color: #000000;
    margin-bottom: 3px;
  }

  .sign-box {
    width: 50%;
    text-align: right;
    padding-right: 8px;
  }

  .sign-company-title {
    font-size: 11px;
    font-weight: bold;
    color: #000000;
    text-transform: uppercase;
    margin-bottom: 4px;
  }

  .stamp-svg-container {
    display: inline-block;
    width: 310px;
  }

  .footer-strip {
    background: #f5f5f5;
    border-top: 1px solid #000000;
    text-align: center;
    padding: 3px 0;
    font-size: 8.5px;
    color: #555555;
  }
</style>
</head>
<body>

<div class="invoice-box">
  <div>
    <!-- Header Row -->
    <div class="top-header section-border-bottom">
      <div class="header-left">
        <div class="header-left-inner">
          ${ekLogoBase64 ? `<img src="data:image/png;base64,${ekLogoBase64}" class="brand-logo-img" alt="Ek Duje Ke Liye">` : `<div style="font-size:20px; font-weight:bold;">EK DUJE KE LIYE</div>`}
          ${manasLogoBase64 ? `<img src="data:image/png;base64,${manasLogoBase64}" class="manas-logo-header" alt="Manas Logo">` : ''}
        </div>
      </div>
      <div class="header-right">
        <div class="invoice-title">TAX INVOICE</div>
        <div class="invoice-subtitle">ORIGINAL FOR RECIPIENT</div>
        <div class="invoice-rule">(Issued under Section 31 of CGST Act, 2017)</div>
      </div>
    </div>

    <!-- Parties: Supplier (Seller) & Attendee (Buyer) -->
    <table class="parties-table section-border-bottom">
      <tr>
        <td class="col-seller">
          <div class="party-header">Details of Supplier (Billed By)</div>
          <div class="party-name">MANAS LIFE COACH</div>
          <div style="margin-top: 3px;"><strong>GSTIN:</strong> 24AYRPV0463D1Z9</div>
          <div><strong>State Name:</strong> Gujarat, Code: 24</div>
          <div><strong>Email:</strong> manaslifecoach@gmail.com</div>
        </td>
        <td class="col-buyer">
          <div class="party-header">Details of Receiver / Attendee (Billed To)</div>
          <div class="party-name" style="font-size: 14px;">${coupleName}</div>
          <div><strong>Husband Name:</strong> ${couple.husbandName || 'N/A'}</div>
          <div><strong>Wife Name:</strong> ${couple.wifeName || 'N/A'}</div>
          <div style="margin-top: 3px;"><strong>Contact Mobile:</strong> +91 ${phone}</div>
          <div><strong>Email Address:</strong> ${email}</div>
          <div><strong>Place of Supply:</strong> Gujarat (24)</div>
        </td>
      </tr>
    </table>

    <!-- Metadata Grid: Invoice No, Dates, Registration Details -->
    <table class="meta-grid-table section-border-bottom">
      <tr>
        <td style="width: 20%;">
          <span class="meta-lbl">Invoice Number</span>
          <span class="meta-val">${invoiceNo}</span>
        </td>
        <td style="width: 15%;">
          <span class="meta-lbl">Invoice Date</span>
          <span class="meta-val">${paymentDate}</span>
        </td>
        <td style="width: 20%;">
          <span class="meta-lbl">Registration ID</span>
          <span class="meta-val">${couple.inquiryId}</span>
        </td>
        <td style="width: 25%;">
          <span class="meta-lbl">Event & Date</span>
          <span class="meta-val">Ek Duje Ke Liye (25-Oct-2026)</span>
        </td>
        <td style="width: 20%;">
          <span class="meta-lbl">Venue</span>
          <span class="meta-val" style="font-size: 9.5px; line-height: 1.25;">Pandit Dindayal Upadhyay Indoor Stadium, Athwalines, Surat</span>
        </td>
      </tr>
      <tr>
        <td>
          <span class="meta-lbl">Pass Category</span>
          <span class="meta-val">${tierName} Tier</span>
        </td>
        <td>
          <span class="meta-lbl">Reverse Charge</span>
          <span class="meta-val">No</span>
        </td>
        <td>
          <span class="meta-lbl">Payment Mode</span>
          <span class="meta-val">Online (Razorpay)</span>
        </td>
        <td colspan="2">
          <span class="meta-lbl">Payment Transaction ID / UTR</span>
          <span class="meta-val" style="font-family: monospace; font-size: 10px;">${couple.payment?.paymentId || 'pay_captured'} ${couple.payment?.utr ? ' / UTR: ' + couple.payment.utr : ''}</span>
        </td>
      </tr>
    </table>

    <!-- Accounting Items Table -->
    <table class="items-table section-border-bottom">
      <thead>
        <tr>
          <th style="width: 32px;">Sr.</th>
          <th style="text-align: left; padding-left: 8px;">Description of Services</th>
          <th style="width: 70px;">HSN/SAC</th>
          <th style="width: 50px;">Qty</th>
          <th style="width: 80px; text-align: right; padding-right: 8px;">Rate (₹)</th>
          <th style="width: 90px; text-align: right; padding-right: 8px;">Taxable (₹)</th>
          <th style="width: 80px; text-align: right; padding-right: 8px;">CGST 9%</th>
          <th style="width: 80px; text-align: right; padding-right: 8px;">SGST 9%</th>
          <th style="width: 90px; text-align: right; padding-right: 8px;">Total (₹)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="text-align: center; font-weight: bold;">1</td>
          <td style="padding-left: 8px;">
            <div class="item-title">Seminar Admission Fee — ${tierName} Pass</div>
            <div class="item-desc">
              Admission for one couple to Ek Duje Ke Liye seminar.<br>
              Date: 25 October 2026 | Venue: Pandit Dindayal Upadhyay Indoor Stadium, Athwalines, Surat.
            </div>
          </td>
          <td style="text-align: center; font-weight: bold;">999691</td>
          <td style="text-align: center;">1 Couple</td>
          <td style="text-align: right; padding-right: 8px;">${gst.gross}</td>
          <td style="text-align: right; padding-right: 8px; font-weight: bold;">${gst.taxable}</td>
          <td style="text-align: right; padding-right: 8px;">${gst.cgst}</td>
          <td style="text-align: right; padding-right: 8px;">${gst.sgst}</td>
          <td style="text-align: right; padding-right: 8px; font-weight: bold;">${gst.gross}</td>
        </tr>
        <tr class="filler-row">
          <td></td>
          <td></td>
          <td></td>
          <td></td>
          <td></td>
          <td></td>
          <td></td>
          <td></td>
          <td></td>
        </tr>
      </tbody>
    </table>

    <!-- Totals and Words -->
    <table class="totals-row-table section-border-bottom">
      <tr>
        <td class="words-col">
          <div style="margin-bottom: 6px;">
            <span style="color: #555555; font-size: 9px; text-transform: uppercase; font-weight: bold;">Invoice Amount in Words:</span><br>
            <strong style="font-size: 11px; color: #000000;">${amountInWords}</strong>
          </div>
          <div style="margin-bottom: 10px;">
            <span style="color: #555555; font-size: 9px; text-transform: uppercase; font-weight: bold;">Tax Amount in Words:</span><br>
            <span style="font-size: 10px; color: #333333;">${taxInWords}</span>
          </div>

          <div style="display: flex; align-items: center; gap: 10px; border: 1px solid #e0e0e0; padding: 6px 8px; background: #fafafa; border-radius: 4px;">
            <img src="${qrBase64}" style="width: 50px; height: 50px;" alt="QR Code">
            <div style="font-size: 9px; color: #444444; line-height: 1.35;">
              <strong>Digital Verification QR</strong><br>
              Scan to verify registration and pass admission status online on the official platform portal.
            </div>
          </div>
        </td>
        <td class="calculation-col">
          <table class="calc-table">
            <tr>
              <td class="calc-lbl">Taxable Amount:</td>
              <td class="calc-val">₹${gst.taxable}</td>
            </tr>
            <tr>
              <td class="calc-lbl">Central Tax (CGST 9%):</td>
              <td class="calc-val">₹${gst.cgst}</td>
            </tr>
            <tr>
              <td class="calc-lbl">State Tax (SGST 9%):</td>
              <td class="calc-val">₹${gst.sgst}</td>
            </tr>
            <tr>
              <td class="calc-lbl">Total Tax Amount (18%):</td>
              <td class="calc-val">₹${gst.totalTax}</td>
            </tr>
            <tr class="calc-grand-total">
              <td>Total Amount (INR):</td>
              <td class="calc-val" style="font-size: 13px;">₹${gst.gross}</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>

    <!-- Formal Indian GST Tax Summary Table -->
    <table class="tax-summary-table section-border-bottom">
      <thead>
        <tr>
          <th rowspan="2" style="width: 80px;">HSN / SAC</th>
          <th rowspan="2" style="width: 120px;">Taxable Value (₹)</th>
          <th colspan="2">Central Tax (CGST)</th>
          <th colspan="2">State Tax (SGST)</th>
          <th rowspan="2" style="width: 110px;">Total Tax (₹)</th>
        </tr>
        <tr>
          <th style="width: 55px;">Rate</th>
          <th style="width: 75px;">Amount (₹)</th>
          <th style="width: 55px;">Rate</th>
          <th style="width: 75px;">Amount (₹)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>999691</td>
          <td>${gst.taxable}</td>
          <td style="text-align: center;">9%</td>
          <td>${gst.cgst}</td>
          <td style="text-align: center;">9%</td>
          <td>${gst.sgst}</td>
          <td style="font-weight: bold;">${gst.totalTax}</td>
        </tr>
      </tbody>
    </table>
  </div>

  <div>
    <!-- Bottom: Declarations and Official Rubber Stamp & Signature -->
    <table class="bottom-table">
      <tr>
        <td class="terms-box">
          <div class="terms-heading">Terms & Conditions:</div>
          <ol style="padding-left: 14px; margin-bottom: 8px;">
            <li>All registration amounts are inclusive of 18% GST (CGST 9% + SGST 9%).</li>
            <li>Admission pass is strictly non-transferable and valid for one married couple only.</li>
            <li>Event venue: Pandit Dindayal Upadhyay Indoor Stadium, Athwalines, Surat.</li>
            <li>Subject to Surat jurisdiction.</li>
          </ol>
          <div style="font-size: 8.5px; color: #666666; border-top: 1px dotted #ccc; padding-top: 4px;">
            <strong>Declaration:</strong> We declare that this invoice shows the actual price of the services described and that all particulars are true and correct.
          </div>
        </td>
        <td class="sign-box">
          <div class="sign-company-title">For, MANAS LIFE COACH</div>
          
          <!-- Authentic Rubber Stamp & Signature Component -->
          <div class="stamp-svg-container">
            <svg viewBox="0 0 520 215" xmlns="http://www.w3.org/2000/svg" style="width: 100%; height: auto;">
              <defs>
                <filter id="ink-bleed" x="-10%" y="-10%" width="120%" height="120%">
                  <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="3" result="noise"/>
                  <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.4" xChannelSelector="R" yChannelSelector="G"/>
                </filter>
                <path id="stampRoundTop" d="M 35,100 A 65,65 0 0,1 165,100" fill="none"/>
                <path id="stampRoundBottom" d="M 35,100 A 65,65 0 0,0 165,100" fill="none"/>
              </defs>

              <g transform="rotate(-2 260 107)">
                <!-- Rectangular Landscape Rubber Stamp -->
                <g filter="url(#ink-bleed)">
                  <rect x="145" y="24" width="355" height="165" rx="6" ry="6" 
                        fill="none" stroke="#0c3b7a" stroke-width="3" opacity="0.92"/>
                  <rect x="150" y="29" width="345" height="155" rx="4" ry="4" 
                        fill="none" stroke="#0c3b7a" stroke-width="1.2" opacity="0.75"/>
                  
                  <text x="322" y="56" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="bold" font-size="16" fill="#0c3b7a" letter-spacing="1">FOR, MANAS LIFE COACH</text>
                  <text x="322" y="72" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="600" font-size="9" fill="#0c3b7a" letter-spacing="0.8">GSTIN: 24AYRPV0463D1Z9</text>
                </g>

                <!-- Signature of Manish Vaghasiya -->
                <g transform="translate(190, 70)">
                  <path d="M 15,44 Q 35,5 50,38 Q 62,8 78,35 T 105,30 Q 125,10 145,33 Q 165,20 200,26 Q 225,30 245,24" 
                        fill="none" stroke="#0a2a58" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" opacity="0.95"/>
                  <path d="M 30,50 Q 120,42 240,36" 
                        fill="none" stroke="#0a2a58" stroke-width="1.8" stroke-linecap="round" opacity="0.9"/>
                  <text x="130" y="38" text-anchor="middle" font-family="'Brush Script MT', 'Lucida Handwriting', 'Segoe Script', cursive" font-size="36" font-weight="bold" fill="#0a2a58" opacity="0.96" transform="rotate(-5 130 38)">Manish Vaghasiya</text>
                </g>

                <g filter="url(#ink-bleed)">
                  <line x1="175" y1="150" x2="470" y2="150" stroke="#0c3b7a" stroke-width="1" stroke-dasharray="4,2" opacity="0.6"/>
                  <text x="322" y="172" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="bold" font-size="13" fill="#0c3b7a" letter-spacing="1.5">PROPRIETOR</text>
                </g>

                <!-- Circular Official Rubber Stamp -->
                <g transform="translate(15, 8)" filter="url(#ink-bleed)">
                  <circle cx="100" cy="100" r="80" fill="none" stroke="#0c3b7a" stroke-width="3" opacity="0.92"/>
                  <circle cx="100" cy="100" r="73" fill="none" stroke="#0c3b7a" stroke-width="1.2" opacity="0.88"/>
                  <circle cx="100" cy="100" r="48" fill="none" stroke="#0c3b7a" stroke-width="1.5" stroke-dasharray="3,2" opacity="0.85"/>

                  <text font-family="Arial, Helvetica, sans-serif" font-weight="bold" font-size="11" fill="#0c3b7a" letter-spacing="2">
                    <textPath href="#stampRoundTop" startOffset="50%" text-anchor="middle">MANAS LIFE COACH</textPath>
                  </text>
                  <text font-family="Arial, Helvetica, sans-serif" font-weight="bold" font-size="9.5" fill="#0c3b7a" letter-spacing="1.5">
                    <textPath href="#stampRoundBottom" startOffset="50%" text-anchor="middle">• SURAT (GUJARAT) •</textPath>
                  </text>

                  <text x="100" y="90" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="bold" font-size="9" fill="#0c3b7a" letter-spacing="0.8">GST REGD.</text>
                  <line x1="74" y1="95" x2="126" y2="95" stroke="#0c3b7a" stroke-width="1.2"/>
                  <text x="100" y="109" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="bold" font-size="12" fill="#0c3b7a" letter-spacing="1">OFFICIAL</text>
                  <text x="100" y="122" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="bold" font-size="8.5" fill="#0c3b7a" letter-spacing="0.5">SEAL</text>
                </g>
              </g>
            </svg>
          </div>
          <div style="font-size: 9.5px; font-weight: bold; color: #333333; margin-top: 2px;">Authorised Signatory / Proprietor</div>
        </td>
      </tr>
    </table>

    <div class="footer-strip">
      This is a computer generated invoice issued by Manas Life Coach. No physical signature required beyond registered rubber stamp.
    </div>
  </div>
</div>

</body>
</html>`;

  const scratchDir = 'C:/Users/jayne/.gemini/antigravity-ide/brain/42c442f6-686d-4fdb-8729-22c48497efc0/scratch';
  fs.mkdirSync(scratchDir, { recursive: true });

  const htmlPath = path.join(scratchDir, 'sample_invoice.html');
  fs.writeFileSync(htmlPath, html, 'utf-8');
  console.log(`[4/5] Wrote Clean Corporate HTML to ${htmlPath}`);

  // Destination PDF paths
  const downloadPdfPath = 'C:/Users/jayne/Downloads/EkDujeKeLiye_GST_Invoice_Sample.pdf';
  const artifactPdfPath = 'C:/Users/jayne/.gemini/antigravity-ide/brain/42c442f6-686d-4fdb-8729-22c48497efc0/EkDujeKeLiye_GST_Invoice_Sample.pdf';

  const edge = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const cmd = `"${edge}" --headless --disable-gpu --run-all-compositor-stages-before-draw --print-to-pdf="${downloadPdfPath}" --no-margins --print-to-pdf-no-header "${htmlPath}"`;
  
  console.log('[5/5] Compiling PDF via Headless Edge...');
  execSync(cmd, { stdio: 'inherit' });

  fs.copyFileSync(downloadPdfPath, artifactPdfPath);
  console.log('Successfully generated Corporate GST Tax Invoice PDF at:');
  console.log(' ->', downloadPdfPath);
  console.log(' ->', artifactPdfPath);

  await mongoose.disconnect();
}

main().catch(err => {
  console.error('Fatal error generating sample invoice:', err);
  process.exit(1);
});
