import { BookOrder } from '../../../types/book';
import { OFFICIAL_HELPLINE } from '@/constants/helpline';
import { PrintLayoutMode } from './bookOrderShared';

/**
 * Clean SVG Barcode string for high-precision print
 */
export function buildBarcodeSvgString(code: string): string {
  const bars = [
    3, 1, 2, 1, 3, 2, 1, 1, 2, 3, 1, 2, 2, 1, 3, 1, 1, 3, 2, 1, 2, 2, 1, 3,
    1, 2, 3, 1, 2, 1, 3, 2, 1, 1, 2, 3, 1, 2, 2, 1, 3, 1, 1, 3, 2, 1, 2, 2
  ];
  let curX = 4;
  const rects = bars.map((w) => {
    const x = curX;
    curX += w + 1.2;
    return `<rect x="${x}" y="2" width="${w}" height="20" fill="#000000" />`;
  }).join('');

  return `
    <div style="display:flex; flex-direction:column; align-items:center;">
      <svg style="height:20px; width:120px; display:block;" viewBox="0 0 160 24">
        <rect x="0" y="0" width="160" height="24" fill="#ffffff" />
        ${rects}
      </svg>
      <span style="font-family:monospace; font-size:8px; font-weight:900; letter-spacing:1px; color:#000000; margin-top:1px;">
        ${code}
      </span>
    </div>
  `;
}

function escapePrintHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Standard 4 x 6 inch (101.6 x 152.4 mm) Shipping Label HTML
 */
function buildShippingLabel4x6Html(order: BookOrder, origin: string): string {
  const addr = order.shippingAddress || ({} as any);
  const qty = order.pricing?.quantity || 1;
  const isMultiBook = qty > 1;
  const approxWeightGrams = qty * 300;
  const createdDate = order.createdAt
    ? new Date(order.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : '';
  const altPhoneHtml = order.alternatePhone
    ? `<div style="font-size:10px; font-weight:800; color:#222;">ALT: +91 ${escapePrintHtml(order.alternatePhone)}</div>`
    : '';
  const qtyHeaderBadge = isMultiBook
    ? `<div style="display:inline-block; background-color:#000; color:#fff; padding:2px 6px; font-size:10px; font-weight:900; letter-spacing:0.6px; border:1.5px solid #000; border-radius:2px; margin-top:3px;">&#9733; MULTI-BOOK: ${qty} BOOKS</div>`
    : `<div style="display:inline-block; background-color:#fff; color:#000; padding:1px 5px; font-size:8.5px; font-weight:800; border:1px solid #000; border-radius:2px; margin-top:3px;">QTY: 1 BOOK</div>`;
  const courierInfo = order.fulfillment?.courierName
    ? `
      <div style="font-size:9px; font-weight:800; color:#000; margin-top:3px; border-top:1px dashed #666; padding-top:3px; display:flex; justify-content:space-between; gap:6px;">
        <span>Courier: ${escapePrintHtml(order.fulfillment.courierName)}</span>
        ${order.fulfillment.trackingNumber ? `<span style="font-family:monospace; font-weight:900;">AWB: ${escapePrintHtml(order.fulfillment.trackingNumber)}</span>` : ''}
      </div>
    `
    : '';

  return `
    <div class="label-page">
      <div class="label-box">
        <!-- Header -->
        <div style="display:flex; align-items:flex-start; justify-content:space-between; border-bottom:2px solid #000; padding-bottom:5px; gap:6px;">
          <div style="display:flex; align-items:center; gap:7px;">
            <img src="${origin}/logo.png" alt="Ek Duje Ke Liye" style="height:28px; width:auto; max-height:28px; object-fit:contain; display:block;" onerror="this.style.display='none'" />
            <div>
              <div style="font-size:12px; font-weight:900; text-transform:uppercase; letter-spacing:0.5px; color:#000; line-height:1.1;">
                EK DUJE KE LIYE
              </div>
              <div style="font-size:8px; font-weight:700; color:#333; letter-spacing:0.25px; margin-top:1px;">
                BOOK PUBLICATION &bull; PRIORITY PARCEL
              </div>
            </div>
          </div>
          <div style="text-align:right; flex-shrink:0;">
            <div style="display:inline-block; background-color:#000; color:#fff; padding:2px 7px; font-size:10px; font-weight:900; letter-spacing:0.9px; text-transform:uppercase; border-radius:2px;">
              PREPAID
            </div>
            <div style="font-size:7.5px; font-weight:800; color:#222; margin-top:2px;">
              NO COD REQUIRED
            </div>
          </div>
        </div>

        <!-- Order ID & Barcode -->
        <div style="display:flex; align-items:center; justify-content:space-between; border-bottom:2px solid #000; padding:5px 0; gap:6px;">
          <div>
            <div style="font-size:8px; font-weight:900; text-transform:uppercase; color:#444;">ORDER ID:</div>
            <div style="font-size:14px; font-weight:900; font-family:monospace; letter-spacing:0.8px; color:#000; line-height:1.15;">
              ${escapePrintHtml(order.orderId)}
            </div>
            <div style="font-size:8px; font-weight:700; color:#444; margin-top:1px;">
              Date: ${escapePrintHtml(createdDate)}
            </div>
            ${qtyHeaderBadge}
          </div>
          <div>
            ${buildBarcodeSvgString(escapePrintHtml(order.orderId))}
          </div>
        </div>

        <!-- DELIVER TO (RECIPIENT) -->
        <div style="border-bottom:2px solid #000; padding:6px 0; text-align:left; flex:1; display:flex; flex-direction:column; justify-content:space-between; min-height:0;">
          <div>
            <div style="display:inline-block; font-size:8.5px; font-weight:900; text-transform:uppercase; letter-spacing:0.6px; background-color:#000; color:#fff; padding:1.5px 6px; border-radius:2px; margin-bottom:4px;">
              DELIVER TO (RECIPIENT):
            </div>
            <div style="font-size:15px; font-weight:900; text-transform:uppercase; letter-spacing:0.35px; color:#000; line-height:1.2; margin-bottom:3px; word-break:break-word;">
              ${escapePrintHtml(order.customerName)}
            </div>
            <div style="font-size:11px; font-weight:700; line-height:1.38; color:#000; word-break:break-word;">
              <div>${escapePrintHtml(addr.addressLine1 || '')}</div>
              ${addr.addressLine2 ? `<div>${escapePrintHtml(addr.addressLine2)}</div>` : ''}
              ${addr.landmark ? `<div style="font-size:9.5px; font-weight:600; color:#222; margin-top:1px;">Landmark: ${escapePrintHtml(addr.landmark)}</div>` : ''}
            </div>
          </div>

          <div style="margin-top:5px;">
            <div style="display:flex; align-items:center; justify-content:space-between; padding-top:5px; border-top:1px dashed #666; gap:6px;">
              <div style="font-size:11.5px; font-weight:900; text-transform:uppercase; color:#000;">
                ${escapePrintHtml(addr.city || '')}, ${escapePrintHtml(addr.state || 'Gujarat')}
              </div>
              <div style="border:2px solid #000; padding:1.5px 7px; background-color:#f8f8f8; border-radius:3px; white-space:nowrap;">
                <span style="font-size:8.5px; font-weight:900; color:#222; margin-right:3px;">PIN:</span>
                <span style="font-size:14.5px; font-weight:900; letter-spacing:1px; text-decoration:underline; color:#000; font-family:monospace;">
                  ${escapePrintHtml(addr.pincode || '')}
                </span>
              </div>
            </div>

            <div style="margin-top:5px; padding:3.5px 7px; background-color:#f3f4f6; border:1.5px solid #000; border-radius:3px; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:4px;">
              <div style="font-size:11.5px; font-weight:900; color:#000; display:flex; align-items:center; gap:4px;">
                <span style="font-size:9.5px; font-weight:800; color:#333;">TEL:</span>
                <span style="font-family:monospace; font-size:12.5px; font-weight:900; letter-spacing:0.5px;">
                  +91 ${escapePrintHtml(order.phone)}
                </span>
              </div>
              ${altPhoneHtml}
            </div>
          </div>
        </div>

        <!-- SENDER (FROM) -->
        <div style="border-bottom:2px solid #000; padding:5px 0; font-size:9.5px; color:#000; text-align:left;">
          <div style="font-size:7.5px; font-weight:900; text-transform:uppercase; letter-spacing:0.5px; color:#444; margin-bottom:1.5px;">
            RETURN TO (SENDER):
          </div>
          <div style="font-size:10.5px; font-weight:900; color:#000; line-height:1.15;">
            MANAS (Life Coach Manish Vaghasiya)
          </div>
          <div style="font-size:9px; font-weight:700; color:#111; margin-top:1px;">
            Ek Duje Ke Liye Book Publication &bull; Surat - 395009
          </div>
          <div style="font-size:8.5px; font-weight:900; color:#000; margin-top:1px;">
            Helpline: <span style="font-family:monospace;">${escapePrintHtml(OFFICIAL_HELPLINE.display)}</span>
          </div>
        </div>

        <!-- Package Footer -->
        <div style="padding-top:4px;">
          <div style="display:flex; align-items:center; justify-content:space-between; font-size:${isMultiBook ? '9.5px' : '8.5px'}; ${isMultiBook ? 'background:#000; color:#fff; padding:2.5px 6px; border-radius:2px; font-weight:900;' : 'color:#222; font-weight:700;'}">
            <span>${isMultiBook ? `PACK ${qty} BOOKS ('Ek Duje Ke Liye')` : `1x Book ('Ek Duje Ke Liye')`}</span>
            <span>Weight: ~${approxWeightGrams}g</span>
          </div>
          ${courierInfo}
        </div>
      </div>
    </div>
  `;
}

/**
 * Builds Full 4 x 6 inch (101.6 x 152.4 mm) Shipping Label Print Document (1 label per page)
 */
export function buildSlipsPrintDocument(orders: BookOrder[], _layout: PrintLayoutMode, origin: string): string {
  const pagesHtml = orders.map((order) => buildShippingLabel4x6Html(order, origin)).join('');

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <title>EkDujeKeLiye_Shipping_Labels_4x6</title>
        <meta charset="utf-8" />
        <base href="${origin}/" />
        <style>
          @page {
            size: 4in 6in;
            margin: 0;
          }
          @media print {
            html, body {
              width: 4in;
              margin: 0;
              padding: 0;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            .label-page {
              page-break-after: always;
              break-after: page;
            }
            .label-page:last-child {
              page-break-after: auto;
              break-after: auto;
            }
          }
          * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
          }
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
            background: #ffffff;
            color: #000000;
          }
          /* Standard Amazon 4 x 6 inch (101.6 x 152.4 mm) label */
          .label-page {
            width: 4in;
            height: 5.96in;
            max-height: 5.96in;
            padding: 3.5mm;
            overflow: hidden;
            display: flex;
          }
          .label-box {
            width: 100%;
            height: 100%;
            border: 1.8px solid #000000;
            border-radius: 3px;
            padding: 3.5mm;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            background: #ffffff;
            overflow: hidden;
          }
        </style>
      </head>
      <body>
        ${pagesHtml}
        <script>
          let hasPrinted = false;
          function triggerPrint() {
            if (hasPrinted) return;
            hasPrinted = true;
            window.focus();
            window.print();
            setTimeout(function() {
              try {
                window.frameElement?.parentNode?.removeChild(window.frameElement);
              } catch(e) {}
            }, 1500);
          }

          const imgs = Array.from(document.querySelectorAll('img'));
          let loaded = 0;
          if (imgs.length === 0) {
            setTimeout(triggerPrint, 150);
          } else {
            imgs.forEach(img => {
              if (img.complete) {
                loaded++;
                if (loaded === imgs.length) setTimeout(triggerPrint, 120);
              } else {
                img.onload = img.onerror = function() {
                  loaded++;
                  if (loaded === imgs.length) setTimeout(triggerPrint, 120);
                };
              }
            });
            setTimeout(triggerPrint, 500);
          }
        </script>
      </body>
    </html>
  `;
}
