import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import mongoose from 'mongoose';
import QRCode from '../../../frontend/node_modules/qrcode/lib/index.js';
import { R2StorageProvider } from '../../src/integrations/r2/r2.provider.js';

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

export function buildInvoiceHtml(couple, { ekLogoBase64, manasLogoBase64, qrBase64 }) {
  const totalAmount = Math.max(Number(couple.zonePrice || 0), Number(couple.payment?.amount || 0)) || 999;
  const gst = calculateGstInclusive(totalAmount);
  const amountInWords = numberToWordsINR(totalAmount);
  const taxInWords = numberToWordsINR(Number(gst.totalTax));

  const cleanId = String(couple.inquiryId || '').replace(/[^0-9]/g, '') || '0001';
  const invoiceNo = `EDKL/2026-27/${cleanId.padStart(4, '0')}`;

  const paymentDate = couple.payment?.paidAt 
    ? new Date(couple.payment.paidAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    : '14 Oct 2026';

  const coupleName = `${couple.husbandName || ''} & ${couple.wifeName || ''} ${couple.surname && !couple.husbandName?.includes(couple.surname) ? couple.surname : ''}`.trim();
  const phone = couple.phoneNumber || couple.husband?.phone || couple.wife?.phone || 'N/A';
  const email = couple.husband?.email || couple.wife?.email || 'N/A';
  const tierName = couple.zoneName || 'Heartbeat';

  return `<!DOCTYPE html>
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

  .filler-row td {
    height: 185px;
    border-bottom: 1px solid #000000;
  }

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

  .terms-box-full {
    padding: 10px 14px;
    font-size: 9.5px;
    color: #333333;
    line-height: 1.5;
  }

  .terms-heading {
    font-weight: bold;
    text-transform: uppercase;
    color: #000000;
    margin-bottom: 6px;
    font-size: 10px;
    letter-spacing: 0.5px;
  }

  .terms-table-horizontal {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 8px;
  }

  .terms-table-horizontal td {
    padding: 3px 14px 3px 0;
    font-size: 9.5px;
    color: #333333;
    vertical-align: top;
  }

  .declaration-line {
    font-size: 8.5px;
    color: #555555;
    border-top: 1px dotted #ccc;
    padding-top: 6px;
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
        <td style="width: 22%;">
          <span class="meta-lbl">Event & Date</span>
          <span class="meta-val">Ek Duje Ke Liye (25-Oct-2026)</span>
        </td>
        <td style="width: 23%;">
          <span class="meta-lbl">Venue</span>
          <span class="meta-val" style="font-size: 9.5px; line-height: 1.25;">Pandit Dindayal Upadhyay Indoor Stadium, Athwalines, Surat</span>
        </td>
      </tr>
      <tr>
        <td>
          <span class="meta-lbl">Pass Category</span>
          <span class="meta-val">${tierName}</span>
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
    <div class="terms-box-full">
      <div class="terms-heading">Terms &amp; Conditions:</div>
      <table class="terms-table-horizontal">
        <tr>
          <td style="width: 50%;">1. All registration amounts are inclusive of 18% GST (CGST 9% + SGST 9%).</td>
          <td style="width: 50%;">3. Event venue: Pandit Dindayal Upadhyay Indoor Stadium, Athwalines, Surat.</td>
        </tr>
        <tr>
          <td>2. Admission pass is strictly non-transferable and valid for one married couple only.</td>
          <td>4. Disputes, if any, shall be subject to Surat jurisdiction.</td>
        </tr>
      </table>
      <div class="declaration-line">
        <strong>Declaration:</strong> We declare that this invoice shows the actual price of the services described and that all particulars are true and correct.
      </div>
    </div>

    <div class="footer-strip">
      This is a computer generated invoice issued by Manas Life Coach. No physical signature required.
    </div>
  </div>
</div>

</body>
</html>`;
}
