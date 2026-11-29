'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import toast from 'react-hot-toast';
import { useAdmin } from '../context/AdminContext';
import { bookOrdersAdminApi, AdminBookOrdersResponse } from '../../../services/admin/bookOrdersAdminApi';
import { auditApi } from '../../../services/admin/auditApi';
import { BookOrder } from '../../../types/book';
import { LuxuryDateRangePicker } from '../../../components/LuxuryDateRangePicker';
import { BookOrderMobileCardList } from './components/BookOrderMobileCardList';
import { BulkDtdcDispatchModal } from './components/BulkDtdcDispatchModal';
import {
  BookOpenIcon,
  SearchIcon,
  TruckIcon,
  PackageCheckIcon,
  PhoneIcon,
  WhatsappIcon,
  CopyIcon,
  ExternalLinkIcon,
  DownloadIcon,
  PrinterIcon,
  XIcon,
  StarIcon,
  CheckCircleIcon,
  RefreshCwIcon,
  InfoIcon,
  AlertTriangleIcon,
  ChevronLeftIcon,
  ChevronRightIcon
} from '../../../components/Icons';

const COURIER_PARTNERS = [
  { name: 'DTDC', trackingBaseUrl: 'https://www.dtdc.com/track-your-shipment/', appendNumber: false },
  { name: 'Shree Maruti Courier', trackingBaseUrl: 'https://www.shreemaruticourier.com/track-shipment/?tracking_no=', appendNumber: true },
  { name: 'Tirupati Courier', trackingBaseUrl: 'https://shreetirupaticourier.net/Frm_DocTrack.aspx?docno=', appendNumber: true },
  { name: 'India Post Speed Post', trackingBaseUrl: 'https://www.indiapost.gov.in/_layouts/15/dpt.cept.tracking/trackconsignment.aspx', appendNumber: false },
  { name: 'Delhivery', trackingBaseUrl: 'https://www.delhivery.com/track/package/', appendNumber: true },
  { name: 'Blue Dart', trackingBaseUrl: 'https://www.bluedart.com/tracking', appendNumber: false },
  { name: 'Other', trackingBaseUrl: '', appendNumber: false }
];

const DTDC_PORTAL_URL = 'https://www.dtdc.com/track-your-shipment/';

export type BookWhatsAppMessageType = 'PAYMENT_PENDING' | 'ORDER_CONFIRMED' | 'ORDER_DISPATCHED' | 'ORDER_DELIVERED';
export type PrintLayoutMode = '4' | '2' | '1';

export function buildBookWhatsAppText(type: BookWhatsAppMessageType, order: Partial<BookOrder>): string {
  const customerName = order.customerName || 'સાથી';
  const orderId = order.orderId || '';
  const totalAmount = order.pricing?.totalAmount || 249;
  const quantity = order.pricing?.quantity || 1;
  const city = order.shippingAddress?.city || 'તમારું શહેર';
  const state = order.shippingAddress?.state || 'Gujarat';
  const pincode = order.shippingAddress?.pincode || '';
  const courierName = order.fulfillment?.courierName || 'DTDC';
  const trackingNumber = order.fulfillment?.trackingNumber || '';
  const portalUrl =
    order.fulfillment?.trackingUrl ||
    (courierName.toUpperCase() === 'DTDC' ? DTDC_PORTAL_URL : `https://ekdujekeliye.in/book/track/${orderId}`);
  const trackingUrl = `https://ekdujekeliye.in/book/track/${orderId}`;
  const feedbackUrl = `https://ekdujekeliye.in/book/feedback?orderId=${orderId}`;

  switch (type) {
    case 'PAYMENT_PENDING':
      return [
        `નમસ્તે ${customerName}!`,
        ``,
        `'એક દૂજે કે લિયે' પુસ્તક ખરીદવા માટે તમારી વિગતો પ્રાપ્ત થઈ છે, પરંતુ ઓર્ડર પેમેન્ટ હજુ બાકી છે.`,
        `(We received your details for 'Ek Duje Ke Liye' book, but your payment of ₹${totalAmount} is currently pending.)`,
        ``,
        `ઓર્ડર વિગતો (Order Details):`,
        `• Order ID: ${orderId}`,
        `• પુસ્તક: એક દૂજે કે લિયે (${quantity} નકલ)`,
        `• કુલ ચૂકવવાપાત્ર: ₹${totalAmount}`,
        ``,
        `તમારો ઓર્ડર કન્ફર્મ કરવા અને સુરક્ષિત હોમ ડિલિવરી મેળવવા માટે નીચેની લિંક પર ક્લિક કરીને ચૂકવણી પૂર્ણ કરો:`,
        `(To confirm your order and receive doorstep delivery, please complete your payment via the link below):`,
        `https://ekdujekeliye.in/book/track/${orderId}`,
        ``,
        `સહાય હેલ્પલાઇન: +91 88666 32835`,
        `એક દૂજે કે લિયે (Ek Duje Ke Liye)`
      ].join('\n');

    case 'ORDER_CONFIRMED':
      return [
        `નમસ્તે ${customerName}!`,
        ``,
        `અભિનંદન! 'એક દૂજે કે લિયે' પુસ્તકનો તમારો ઓર્ડર સફળતાપૂર્વક સ્વીકારાઈ ગયો છે.`,
        `(Congratulations! Your order for 'Ek Duje Ke Liye' book has been successfully confirmed.)`,
        ``,
        `ઓર્ડર વિગતો (Order Summary):`,
        `• Order ID: ${orderId}`,
        `• કુલ ચૂકવેલ રકમ: ₹${totalAmount} (Prepaid via Razorpay)`,
        `• ડિલિવરી સરનામું: ${city}, ${state} - ${pincode}`,
        ``,
        `તમારું પુસ્તક વોટરપ્રૂફ પેકિંગ સાથે આગામી 24 કલાકમાં કુરિયર દ્વારા રવાના કરવામાં આવશે.`,
        `(Your book is being securely packed and will be dispatched via courier within 24 hours.)`,
        ``,
        `લાઈવ ઓર્ડર ટ્રેકિંગ:`,
        `https://ekdujekeliye.in/book/track/${orderId}`,
        ``,
        `આભાર,`,
        `એક દૂજે કે લિયે (Ek Duje Ke Liye)`
      ].join('\n');

    case 'ORDER_DISPATCHED':
      return [
        `નમસ્તે ${customerName}!`,
        ``,
        `તમારા 'એક દૂજે કે લિયે' પુસ્તકનો ઓર્ડર કુરિયર દ્વારા રવાના (Shipped) કરી દેવામાં આવ્યો છે.`,
        `(Great news! Your book order #${orderId} has been dispatched and is on its way to you.)`,
        ``,
        `શિપિંગ વિગતો (Shipping Details):`,
        `• Order ID: ${orderId}`,
        `• કુરિયર પાર્ટનર: ${courierName}`,
        `• ટ્રેકિંગ નંબર (AWB No): ${trackingNumber || 'જનરેટ થઈ રહ્યો છે'}`,
        `• અંદાજિત સમય: 2-3 દિવસ`,
        ``,
        `ઓર્ડર પેજ & 1-ક્લિક AWB ટ્રેકિંગ:`,
        `${trackingUrl}`,
        `કુરિયર પોર્ટલ: ${portalUrl}`,
        ``,
        `કુરિયર એક્ઝિક્યુટિવ તમારા આપેલા મોબાઈલ નંબર પર સંપર્ક કરશે.`,
        `એક દૂજે કે લિયે (Ek Duje Ke Liye)`
      ].join('\n');

    case 'ORDER_DELIVERED':
      return [
        `નમસ્તે ${customerName}!`,
        ``,
        `તમારા સરનામે 'એક દૂજે કે લિયે' પુસ્તક સફળતાપૂર્વક ડિલિવર થઈ ગયું છે.`,
        `(Your 'Ek Duje Ke Liye' book has been successfully delivered to your doorstep.)`,
        ``,
        `તમારો કિંમતી પ્રતિભાવ (Share Your Feedback):`,
        `પુસ્તક વિશે તમારો રિવ્યુ અમારા માટે અત્યંત મૂલ્યવાન છે:`,
        `${feedbackUrl}`,
        ``,
        `શુભેચ્છાઓ સહિત,`,
        `મનીષ વઘાસિયા (માનસ) & ટીમ એક દૂજે કે લિયે`
      ].join('\n');

    default:
      return '';
  }
}

export function buildBookWhatsAppUrl(type: BookWhatsAppMessageType, order: Partial<BookOrder>): string {
  const digits = (order.phone || '').replace(/\D/g, '').slice(-10);
  if (!digits || digits.length < 10) return '#';
  const text = buildBookWhatsAppText(type, order);
  return `https://wa.me/91${digits}?text=${encodeURIComponent(text)}`;
}

/**
 * Clean SVG Barcode string for high-precision print
 */
function buildBarcodeSvgString(code: string): string {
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

/**
 * 4-in-1 Quadrant Slip HTML (~A6 size, 2x2 grid)
 */
function buildQuadrantSlipHtml(order: BookOrder, origin: string): string {
  const addr = order.shippingAddress || ({} as any);
  const createdDate = order.createdAt ? new Date(order.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const altPhoneHtml = order.alternatePhone ? `<div style="font-size:9px; font-weight:800; color:#333;">ALT: +91 ${order.alternatePhone}</div>` : '';
  const courierInfo = order.fulfillment?.courierName ? `
    <div style="font-size:8.5px; font-weight:800; color:#111; margin-top:2px; border-top:1px dashed #888; padding-top:2px; display:flex; justify-content:space-between;">
      <span>Courier: ${order.fulfillment.courierName}</span>
      ${order.fulfillment.trackingNumber ? `<span style="font-family:monospace; font-weight:900;">AWB: ${order.fulfillment.trackingNumber}</span>` : ''}
    </div>
  ` : '';

  return `
    <div class="slip-box quadrant">
      <!-- Header -->
      <div style="display:flex; align-items:flex-start; justify-content:space-between; border-bottom:1.5px solid #000; padding-bottom:3px; gap:4px;">
        <div style="display:flex; align-items:center; gap:5px;">
          <img src="${origin}/logo.png" alt="Ek Duje Ke Liye" style="height:24px; width:auto; max-height:24px; object-fit:contain; display:block;" onerror="this.style.display='none'" />
          <div>
            <div style="font-size:10.5px; font-weight:900; text-transform:uppercase; letter-spacing:0.5px; color:#000; line-height:1.1;">
              EK DUJE KE LIYE
            </div>
            <div style="font-size:7.5px; font-weight:700; color:#444; letter-spacing:0.2px;">
              BOOK PUBLICATION &bull; PRIORITY PARCEL
            </div>
          </div>
        </div>
        <div style="text-align:right; flex-shrink:0;">
          <div style="display:inline-block; background-color:#000; color:#fff; padding:1.5px 5px; font-size:9px; font-weight:900; letter-spacing:0.8px; text-transform:uppercase; border-radius:2px;">
            PREPAID
          </div>
          <div style="font-size:7px; font-weight:800; color:#222; margin-top:1px;">
            NO COD REQUIRED
          </div>
        </div>
      </div>

      <!-- Order ID & Barcode -->
      <div style="display:flex; align-items:center; justify-content:space-between; border-bottom:1.5px solid #000; padding:3px 0; gap:4px;">
        <div>
          <div style="font-size:7.5px; font-weight:900; text-transform:uppercase; color:#555;">ORDER ID:</div>
          <div style="font-size:12.5px; font-weight:900; font-family:monospace; letter-spacing:0.8px; color:#000; line-height:1.1;">
            ${order.orderId}
          </div>
          <div style="font-size:7.5px; font-weight:600; color:#666; margin-top:1px;">
            Date: ${createdDate}
          </div>
        </div>
        <div>
          ${buildBarcodeSvgString(order.orderId)}
        </div>
      </div>

      <!-- DELIVER TO (RECIPIENT) -->
      <div style="border-bottom:1.5px solid #000; padding:4px 0; text-align:left; flex:1; display:flex; flex-direction:column; justify-content:space-between;">
        <div>
          <div style="display:inline-block; font-size:7.5px; font-weight:900; text-transform:uppercase; letter-spacing:0.6px; background-color:#f0f0f0; border:1px solid #000; padding:1px 4px; border-radius:2px; margin-bottom:2px; color:#000;">
            DELIVER TO (RECIPIENT):
          </div>
          <div style="font-size:13.5px; font-weight:900; text-transform:uppercase; letter-spacing:0.4px; color:#000; line-height:1.2; margin-bottom:2px;">
            ${order.customerName}
          </div>
          <div style="font-size:10px; font-weight:700; line-height:1.35; color:#000;">
            <div>${addr.addressLine1 || ''}</div>
            ${addr.addressLine2 ? `<div>${addr.addressLine2}</div>` : ''}
            ${addr.landmark ? `<div style="font-size:9px; font-weight:600; color:#333;">Landmark: ${addr.landmark}</div>` : ''}
          </div>
        </div>

        <div>
          <div style="display:flex; align-items:center; justify-content:space-between; margin-top:3px; padding-top:3px; border-top:1px dashed #777; gap:6px;">
            <div style="font-size:10.5px; font-weight:900; text-transform:uppercase; color:#000;">
              ${addr.city || ''}, ${addr.state || 'Gujarat'}
            </div>
            <div style="border:1.5px solid #000; padding:1px 5px; background-color:#f8f8f8; border-radius:3px; white-space:nowrap;">
              <span style="font-size:8px; font-weight:900; color:#333; margin-right:3px;">PIN:</span>
              <span style="font-size:13px; font-weight:900; letter-spacing:1px; text-decoration:underline; color:#000; font-family:monospace;">
                ${addr.pincode || ''}
              </span>
            </div>
          </div>

          <div style="margin-top:3px; padding:2px 5px; background-color:#f3f4f6; border:1.5px solid #000; border-radius:3px; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:3px;">
            <div style="font-size:10.5px; font-weight:900; color:#000; display:flex; align-items:center; gap:4px;">
              <span style="font-size:9px; font-weight:800; color:#444;">TEL:</span>
              <span style="font-family:monospace; font-size:12px; font-weight:900; letter-spacing:0.5px;">
                +91 ${order.phone}
              </span>
            </div>
            ${altPhoneHtml}
          </div>
        </div>
      </div>

      <!-- SENDER (FROM) -->
      <div style="border-bottom:1.5px solid #000; padding:3px 0; font-size:9px; color:#000; text-align:left;">
        <div style="font-size:7px; font-weight:900; text-transform:uppercase; letter-spacing:0.5px; color:#555; margin-bottom:1px;">
          RETURN TO (SENDER):
        </div>
        <div style="font-size:10px; font-weight:900; color:#000; line-height:1.1;">
          MANAS (Life Coach Manish Vaghasiya)
        </div>
        <div style="font-size:8.5px; font-weight:700; color:#111;">
          Ek Duje Ke Liye Book Publication &bull; Surat - 395009
        </div>
        <div style="font-size:8px; font-weight:900; color:#000; margin-top:1px;">
          Helpline: <span style="font-family:monospace;">+91 88666 32835</span> / <span style="font-family:monospace;">+91 92135 32835</span>
        </div>
      </div>

      <!-- Package Footer -->
      <div style="padding-top:2px;">
        <div style="display:flex; align-items:center; justify-content:space-between; font-size:8px; color:#444; font-weight:600;">
          <span>1x Book ('Ek Duje Ke Liye')</span>
          <span>Weight: ~300g</span>
        </div>
        ${courierInfo}
      </div>
    </div>
  `;
}

/**
 * 2-in-1 Half Page Slip HTML (~A5 size, 2 per A4 portrait)
 */
function buildHalfPageSlipHtml(order: BookOrder, origin: string): string {
  const addr = order.shippingAddress || ({} as any);
  const createdDate = order.createdAt ? new Date(order.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const altPhoneHtml = order.alternatePhone ? `<div style="font-size:10px; font-weight:800; color:#333;">ALT: +91 ${order.alternatePhone}</div>` : '';
  const courierInfo = order.fulfillment?.courierName ? `
    <div style="font-size:9.5px; font-weight:800; color:#111; margin-top:3px; border-top:1px dashed #888; padding-top:3px; display:flex; justify-content:space-between;">
      <span>Courier Partner: ${order.fulfillment.courierName}</span>
      ${order.fulfillment.trackingNumber ? `<span style="font-family:monospace; font-weight:900;">AWB: ${order.fulfillment.trackingNumber}</span>` : ''}
    </div>
  ` : '';

  return `
    <div class="slip-box half-page">
      <!-- Top Bar -->
      <div style="display:flex; align-items:center; justify-content:space-between; border-bottom:2px solid #000; padding-bottom:4px; gap:8px;">
        <div style="display:flex; align-items:center; gap:8px;">
          <img src="${origin}/logo.png" alt="Ek Duje Ke Liye" style="height:30px; width:auto; max-height:30px; object-fit:contain; display:block;" onerror="this.style.display='none'" />
          <div>
            <div style="font-size:12.5px; font-weight:900; text-transform:uppercase; letter-spacing:0.5px; color:#000; line-height:1.1;">
              EK DUJE KE LIYE
            </div>
            <div style="font-size:8.5px; font-weight:700; color:#444; letter-spacing:0.3px;">
              BOOK PUBLICATION &bull; PRIORITY PARCEL &bull; HALF-PAGE SLIP
            </div>
          </div>
        </div>
        <div style="text-align:right;">
          <span style="display:inline-block; background:#000; color:#fff; padding:2.5px 7px; font-size:10px; font-weight:900; letter-spacing:1px; text-transform:uppercase; border-radius:3px;">
            PREPAID
          </span>
          <div style="font-size:7.5px; font-weight:800; color:#333; margin-top:1px;">NO COD REQUIRED</div>
        </div>
      </div>

      <!-- 2-Column Content Body -->
      <div style="display:grid; grid-template-columns: 1.25fr 0.85fr; gap:10px; padding:6px 0; flex:1;">
        <!-- Left: Recipient -->
        <div style="border-right:1.5px solid #000; padding-right:10px; display:flex; flex-direction:column; justify-content:space-between;">
          <div>
            <div style="display:inline-block; font-size:8.5px; font-weight:900; text-transform:uppercase; letter-spacing:0.6px; background:#f0f0f0; border:1px solid #000; padding:1px 5px; border-radius:2px; margin-bottom:3px;">
              DELIVER TO (RECIPIENT):
            </div>
            <div style="font-size:15px; font-weight:900; text-transform:uppercase; color:#000; line-height:1.2; margin-bottom:3px;">
              ${order.customerName}
            </div>
            <div style="font-size:11px; font-weight:700; line-height:1.35; color:#000;">
              <div>${addr.addressLine1 || ''}</div>
              ${addr.addressLine2 ? `<div>${addr.addressLine2}</div>` : ''}
              ${addr.landmark ? `<div style="font-size:9.5px; font-weight:600; color:#444;">Landmark: ${addr.landmark}</div>` : ''}
            </div>
          </div>

          <div>
            <div style="display:flex; align-items:center; justify-content:space-between; margin-top:4px; padding-top:4px; border-top:1px dashed #777;">
              <div style="font-size:11.5px; font-weight:900; text-transform:uppercase; color:#000;">
                ${addr.city || ''}, ${addr.state || 'Gujarat'}
              </div>
              <div style="border:2px solid #000; padding:2px 7px; background:#f8f8f8; border-radius:3px; white-space:nowrap;">
                <span style="font-size:8.5px; font-weight:900; color:#333; margin-right:3px;">PIN:</span>
                <span style="font-size:15px; font-weight:900; letter-spacing:1px; text-decoration:underline; font-family:monospace;">
                  ${addr.pincode || ''}
                </span>
              </div>
            </div>

            <div style="margin-top:4px; padding:3px 7px; background:#f3f4f6; border:1.5px solid #000; border-radius:3px; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:4px;">
              <div style="font-size:11px; font-weight:900; color:#000; display:flex; align-items:center; gap:4px;">
                <span style="font-size:9px; font-weight:800; color:#444;">TEL:</span>
                <span style="font-family:monospace; font-size:13px; font-weight:900; letter-spacing:0.5px;">+91 ${order.phone}</span>
              </div>
              ${altPhoneHtml}
            </div>
          </div>
        </div>

        <!-- Right: Barcode & Sender -->
        <div style="display:flex; flex-direction:column; justify-content:space-between;">
          <div style="display:flex; align-items:center; justify-content:space-between;">
            <div>
              <div style="font-size:8px; font-weight:900; text-transform:uppercase; color:#555;">ORDER ID:</div>
              <div style="font-size:13.5px; font-weight:900; font-family:monospace; color:#000;">${order.orderId}</div>
              <div style="font-size:8px; font-weight:600; color:#666;">Date: ${createdDate}</div>
            </div>
            <div>
              ${buildBarcodeSvgString(order.orderId)}
            </div>
          </div>

          <div style="border-top:1.5px solid #000; padding-top:4px; font-size:9px; color:#000;">
            <div style="font-size:7px; font-weight:900; text-transform:uppercase; color:#555; margin-bottom:1px;">
              RETURN TO (SENDER):
            </div>
            <div style="font-size:10.5px; font-weight:900; color:#000;">MANAS (Life Coach Manish Vaghasiya)</div>
            <div style="font-size:9px; font-weight:700; color:#222;">Ek Duje Ke Liye Book Publication &bull; Surat - 395009</div>
            <div style="font-size:8.5px; font-weight:800; color:#000; margin-top:1px;">
              Helpline: <span style="font-family:monospace;">+91 88666 32835</span> / <span style="font-family:monospace;">+91 92135 32835</span>
            </div>
          </div>

          <div style="border-top:1px dashed #888; padding-top:3px; font-size:8.5px; color:#444; font-weight:700;">
            <div>1x Book ('Ek Duje Ke Liye') &bull; Weight: ~300g</div>
            ${courierInfo}
          </div>
        </div>
      </div>
    </div>
  `;
}

/**
 * 1-in-1 Full Page Slip HTML (Whole A4 Paper / Single Slip)
 */
function buildFullPageSlipHtml(order: BookOrder, origin: string): string {
  const addr = order.shippingAddress || ({} as any);
  const createdDate = order.createdAt ? new Date(order.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const altPhoneHtml = order.alternatePhone ? `<div style="font-size:12px; font-weight:800; color:#333;">ALT PHONE: +91 ${order.alternatePhone}</div>` : '';

  return `
    <div class="slip-box full-page">
      <!-- Full Page Header -->
      <div style="display:flex; align-items:center; justify-content:space-between; border-bottom:3px solid #000; padding-bottom:8px;">
        <div style="display:flex; align-items:center; gap:12px;">
          <img src="${origin}/logo.png" alt="Ek Duje Ke Liye" style="height:44px; width:auto; max-height:44px; object-fit:contain; display:block;" onerror="this.style.display='none'" />
          <div>
            <div style="font-size:18px; font-weight:900; text-transform:uppercase; letter-spacing:0.8px; color:#000; line-height:1.1;">
              EK DUJE KE LIYE BOOK PUBLICATION
            </div>
            <div style="font-size:11px; font-weight:700; color:#444; letter-spacing:0.4px; margin-top:2px;">
              PRIORITY PARCEL DELIVERY &bull; OFFICIAL SHIPPING INVOICE
            </div>
          </div>
        </div>
        <div style="text-align:right;">
          <span style="display:inline-block; background:#000; color:#fff; padding:4px 12px; font-size:14px; font-weight:900; letter-spacing:1px; text-transform:uppercase; border-radius:4px;">
            PREPAID
          </span>
          <div style="font-size:10px; font-weight:800; color:#222; margin-top:3px;">NO COD REQUIRED</div>
        </div>
      </div>

      <!-- Order ID Barcode Strip -->
      <div style="display:flex; align-items:center; justify-content:space-between; border-bottom:2px solid #000; padding:10px 0;">
        <div>
          <div style="font-size:10px; font-weight:900; text-transform:uppercase; color:#555;">ORDER NUMBER:</div>
          <div style="font-size:20px; font-weight:900; font-family:monospace; color:#000; line-height:1.1;">${order.orderId}</div>
          <div style="font-size:11px; font-weight:700; color:#666; margin-top:2px;">Order Date: ${createdDate}</div>
        </div>
        <div>
          ${buildBarcodeSvgString(order.orderId)}
        </div>
      </div>

      <!-- Large Deliver To Box -->
      <div style="border:2px solid #000; border-radius:6px; padding:12px; background:#fafafa; margin:10px 0;">
        <div style="display:inline-block; font-size:10px; font-weight:900; text-transform:uppercase; letter-spacing:0.8px; background:#000; color:#fff; padding:2px 8px; border-radius:3px; margin-bottom:6px;">
          DELIVER TO (RECIPIENT):
        </div>
        <div style="font-size:22px; font-weight:900; text-transform:uppercase; color:#000; line-height:1.2; margin-bottom:4px;">
          ${order.customerName}
        </div>
        <div style="font-size:14px; font-weight:700; line-height:1.4; color:#111;">
          <div>${addr.addressLine1 || ''}</div>
          ${addr.addressLine2 ? `<div>${addr.addressLine2}</div>` : ''}
          ${addr.landmark ? `<div style="font-size:12px; font-weight:600; color:#444;">Landmark: ${addr.landmark}</div>` : ''}
        </div>

        <div style="display:flex; align-items:center; justify-content:space-between; margin-top:8px; padding-top:8px; border-top:1.5px dashed #777;">
          <div style="font-size:15px; font-weight:900; text-transform:uppercase; color:#000;">
            ${addr.city || ''}, ${addr.state || 'Gujarat'}
          </div>
          <div style="border:2px solid #000; padding:3px 12px; background:#fff; border-radius:4px;">
            <span style="font-size:11px; font-weight:900; color:#333; margin-right:4px;">PIN CODE:</span>
            <span style="font-size:20px; font-weight:900; letter-spacing:1px; text-decoration:underline; font-family:monospace;">
              ${addr.pincode || ''}
            </span>
          </div>
        </div>

        <div style="margin-top:8px; padding:6px 12px; background:#fff; border:2px solid #000; border-radius:4px; display:flex; align-items:center; justify-content:space-between;">
          <div style="font-size:14px; font-weight:900; color:#000; display:flex; align-items:center; gap:6px;">
            <span style="font-size:12px; font-weight:800; color:#444;">PRIMARY PHONE:</span>
            <span style="font-family:monospace; font-size:17px; font-weight:900; letter-spacing:0.8px;">+91 ${order.phone}</span>
          </div>
          ${altPhoneHtml}
        </div>
      </div>

      <!-- Item Invoice Table -->
      <div style="margin:10px 0;">
        <table style="width:100%; border-collapse:collapse; font-size:11px; text-align:left;">
          <thead>
            <tr style="background:#000; color:#fff; text-transform:uppercase;">
              <th style="padding:6px 8px;">Item Description</th>
              <th style="padding:6px 8px; text-align:center;">Qty</th>
              <th style="padding:6px 8px; text-align:right;">Price</th>
              <th style="padding:6px 8px; text-align:right;">Total</th>
            </tr>
          </thead>
          <tbody>
            <tr style="border-bottom:1px solid #ccc;">
              <td style="padding:8px; font-weight:700;">'Ek Duje Ke Liye' Book (Hardbound Gujarati Edition)</td>
              <td style="padding:8px; text-align:center; font-weight:800;">${order.pricing?.quantity || 1}</td>
              <td style="padding:8px; text-align:right;">₹${order.pricing?.unitPrice || 199}</td>
              <td style="padding:8px; text-align:right; font-weight:800;">₹${order.pricing?.bookSubtotal || 199}</td>
            </tr>
            <tr style="border-bottom:1px solid #ccc;">
              <td style="padding:8px;" colspan="3">Shipping &amp; Priority Packaging</td>
              <td style="padding:8px; text-align:right; font-weight:800;">₹${order.pricing?.shippingFee || 50}</td>
            </tr>
            <tr style="font-size:13px; font-weight:900; background:#f0f0f0;">
              <td style="padding:8px;" colspan="3">TOTAL AMOUNT PAID</td>
              <td style="padding:8px; text-align:right; font-family:monospace;">₹${order.pricing?.totalAmount || 249}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Sender Return Details -->
      <div style="border-top:2px solid #000; padding-top:8px; display:flex; justify-content:space-between; font-size:11px;">
        <div>
          <div style="font-size:9.5px; font-weight:900; text-transform:uppercase; color:#555; margin-bottom:2px;">
            IF UNDELIVERED, PLEASE RETURN TO (SENDER):
          </div>
          <div style="font-size:14px; font-weight:900; color:#000;">MANAS (Life Coach Manish Vaghasiya)</div>
          <div style="font-size:12px; font-weight:700; color:#111;">Ek Duje Ke Liye Book Publication &bull; Surat, Gujarat - 395009</div>
          <div style="font-size:11px; font-weight:900; color:#000; margin-top:2px;">
            Support Helpline: +91 88666 32835 / +91 92135 32835
          </div>
        </div>

        <div style="text-align:right;">
          <div style="font-size:9.5px; font-weight:900; text-transform:uppercase; color:#555; margin-bottom:2px;">
            COURIER &amp; TRACKING:
          </div>
          <div style="font-size:13px; font-weight:900; color:#000;">${order.fulfillment?.courierName || 'Standard Surface Courier'}</div>
          ${order.fulfillment?.trackingNumber ? `<div style="font-size:12px; font-family:monospace; font-weight:900;">AWB: ${order.fulfillment.trackingNumber}</div>` : '<div style="font-size:10px; color:#666;">AWB Assigned at Hub</div>'}
        </div>
      </div>
    </div>
  `;
}

/**
 * Builds Full Multi-Sheet A4 Print Document based on chosen layout ('4' | '2' | '1')
 */
function buildSlipsPrintDocument(orders: BookOrder[], layout: PrintLayoutMode, origin: string): string {
  const chunkSize = layout === '4' ? 4 : layout === '2' ? 2 : 1;
  const chunks: BookOrder[][] = [];
  for (let i = 0; i < orders.length; i += chunkSize) {
    chunks.push(orders.slice(i, i + chunkSize));
  }

  const pagesHtml = chunks.map((chunk) => {
    if (layout === '4') {
      const items: (BookOrder | null)[] = [...chunk];
      while (items.length < 4) items.push(null);
      const slipsHtml = items.map((order) => {
        if (!order) {
          return `
            <div class="slip-box quadrant empty-slip">
              <div style="font-size:9px; font-weight:700; color:#aaaaaa; text-align:center; text-transform:uppercase; letter-spacing:1px;">
                BLANK SLOT
              </div>
            </div>
          `;
        }
        return buildQuadrantSlipHtml(order, origin);
      }).join('');

      return `
        <div class="a4-page layout-4">
          ${slipsHtml}
          <div class="cut-guide-h"></div>
          <div class="cut-guide-v"></div>
          <div class="scissor-center">CUT HERE</div>
        </div>
      `;
    } else if (layout === '2') {
      const items: (BookOrder | null)[] = [...chunk];
      while (items.length < 2) items.push(null);
      const slipsHtml = items.map((order) => {
        if (!order) {
          return `
            <div class="slip-box half-page empty-slip">
              <div style="font-size:11px; font-weight:700; color:#aaaaaa; text-align:center; text-transform:uppercase; letter-spacing:1px;">
                BLANK HALF-PAGE SLOT
              </div>
            </div>
          `;
        }
        return buildHalfPageSlipHtml(order, origin);
      }).join('');

      return `
        <div class="a4-page layout-2">
          ${slipsHtml}
          <div class="cut-guide-h"></div>
          <div class="scissor-center">CUT HERE</div>
        </div>
      `;
    } else {
      // layout === '1' (Whole paper / Full Page)
      const order = chunk[0];
      return `
        <div class="a4-page layout-1">
          ${buildFullPageSlipHtml(order, origin)}
        </div>
      `;
    }
  }).join('');

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <title>EkDujeKeLiye_Shipping_Slips</title>
        <meta charset="utf-8" />
        <base href="${origin}/" />
        <style>
          @page {
            size: A4 portrait;
            margin: 4mm 4mm;
          }
          @media print {
            html, body {
              width: 202mm;
              margin: 0;
              padding: 0;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            .a4-page {
              page-break-after: always;
              break-after: page;
            }
            .a4-page:last-child {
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

          /* 4 per page (2x2 grid) */
          .a4-page.layout-4 {
            width: 202mm;
            height: 289mm;
            max-height: 289mm;
            display: grid;
            grid-template-columns: 1fr 1fr;
            grid-template-rows: 1fr 1fr;
            gap: 3mm;
            padding: 1.5mm;
            position: relative;
          }
          .slip-box.quadrant {
            border: 1.5px solid #000000;
            border-radius: 4px;
            padding: 3mm;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            height: 100%;
            max-height: 141mm;
            background: #ffffff;
            overflow: hidden;
          }

          /* 2 per page (half page grid) */
          .a4-page.layout-2 {
            width: 202mm;
            height: 289mm;
            max-height: 289mm;
            display: grid;
            grid-template-columns: 1fr;
            grid-template-rows: 1fr 1fr;
            gap: 4mm;
            padding: 2mm;
            position: relative;
          }
          .slip-box.half-page {
            border: 2px solid #000000;
            border-radius: 4px;
            padding: 4mm;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            height: 100%;
            max-height: 140mm;
            background: #ffffff;
            overflow: hidden;
          }

          /* 1 per page (whole paper / full A4) */
          .a4-page.layout-1 {
            width: 202mm;
            height: 289mm;
            max-height: 289mm;
            padding: 4mm;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
          }
          .slip-box.full-page {
            border: 2.5px solid #000000;
            border-radius: 6px;
            padding: 7mm;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            height: 100%;
            background: #ffffff;
          }

          .empty-slip {
            border: 1px dashed #d1d5db !important;
            background: #fafafa !important;
            display: flex;
            align-items: center;
            justify-content: center;
          }
          .cut-guide-h {
            position: absolute;
            top: 50%;
            left: 2mm;
            right: 2mm;
            border-top: 1px dashed #aaaaaa;
            pointer-events: none;
          }
          .cut-guide-v {
            position: absolute;
            left: 50%;
            top: 2mm;
            bottom: 2mm;
            border-left: 1px dashed #aaaaaa;
            pointer-events: none;
          }
          .scissor-center {
            position: absolute;
            left: 50%;
            top: 50%;
            transform: translate(-50%, -50%);
            background: #ffffff;
            padding: 2px 5px;
            font-size: 8px;
            font-weight: 700;
            color: #555555;
            border: 1px dashed #aaaaaa;
            border-radius: 2px;
            letter-spacing: 0.5px;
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

export const BookOrdersPage: React.FC = () => {
  const { role, hasFeature } = useAdmin();
  const roleLower = String(role || '').toLowerCase();
  const isSuperAdmin = roleLower === 'superadmin' || roleLower === 'super_admin';
  const canExportData = hasFeature('export_data');
  const canFulfillOrders = hasFeature('book_fulfill');

  const [loading, setLoading] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [data, setData] = useState<AdminBookOrdersResponse | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('paid');
  const [localSearch, setLocalSearch] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [sendingWaKey, setSendingWaKey] = useState<string | null>(null);

  const fetchSeqRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const hasLoadedRef = useRef(false);

  // Bulk DTDC Dispatch Modal State
  const [isBulkDtdcOpen, setIsBulkDtdcOpen] = useState(false);
  const [bulkDtdcInitialOrders, setBulkDtdcInitialOrders] = useState<BookOrder[]>([]);

  // Canonical Date Period Filter
  const [dateRange, setDateRange] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  // Selected Order IDs for Checkbox Actions
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);

  // Print & Download Hub Modal State
  const [isPrintHubOpen, setIsPrintHubOpen] = useState(false);
  const [printScope, setPrintScope] = useState<'selected' | 'unprinted' | 'current_page'>('selected');
  const [printLayout, setPrintLayout] = useState<PrintLayoutMode>('4');
  const [autoMarkPrinted, setAutoMarkPrinted] = useState(true);
  const [isPreparingPrint, setIsPreparingPrint] = useState(false);

  // WhatsApp Message Center Modal State
  const [whatsappModalOrder, setWhatsappModalOrder] = useState<BookOrder | null>(null);

  // Selected Order for Fulfillment Drawer / Modal
  const [selectedOrder, setSelectedOrder] = useState<BookOrder | null>(null);
  const [fulfillmentStatus, setFulfillmentStatus] = useState<string>('shipped');
  const [courierName, setCourierName] = useState<string>('DTDC');
  const [trackingNumber, setTrackingNumber] = useState<string>('');
  const [trackingUrl, setTrackingUrl] = useState<string>('');
  const [internalNotes, setInternalNotes] = useState<string>('');
  const [sendWhatsApp, setSendWhatsApp] = useState<boolean>(true);
  const [updating, setUpdating] = useState<boolean>(false);

  // Printable slip preview modal (single order)
  const [printOrder, setPrintOrder] = useState<BookOrder | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const showToast = (msg: string, type: 'info' | 'success' | 'error' = 'info') => {
    if (type === 'success') toast.success(msg);
    else if (type === 'error') toast.error(msg);
    else toast(msg);
  };

  const copyToClipboard = async (text: string, id: string, customToast?: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      toast.success(customToast || 'Copied to clipboard');
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast.error('Unable to copy to clipboard');
    }
  };

  const printHtmlViaIframe = (htmlContent: string) => {
    let printFrame = document.getElementById('shipping-label-iframe') as HTMLIFrameElement | null;
    if (printFrame) {
      printFrame.remove();
    }

    printFrame = document.createElement('iframe');
    printFrame.id = 'shipping-label-iframe';
    printFrame.style.position = 'fixed';
    printFrame.style.right = '0';
    printFrame.style.bottom = '0';
    printFrame.style.width = '0';
    printFrame.style.height = '0';
    printFrame.style.border = '0';
    document.body.appendChild(printFrame);

    const doc = printFrame.contentWindow?.document;
    if (!doc) {
      window.print();
      return;
    }

    doc.open();
    doc.write(htmlContent);
    doc.close();
  };

  /**
   * Execute Print / PDF Download from the Hub Modal
   */
  const handleExecutePrintHub = async () => {
    try {
      setIsPreparingPrint(true);
      showToast('પ્રિન્ટ દસ્તાવેજ તૈયાર થઈ રહ્યો છે...');

      let targetOrders: BookOrder[] = [];
      const origin = typeof window !== 'undefined' ? window.location.origin : '';

      if (printScope === 'selected') {
        targetOrders = selectedOrdersObjects.filter((o) => o.payment.status === 'captured');
      } else if (printScope === 'unprinted') {
        try {
          targetOrders = await bookOrdersAdminApi.getAllUnprintedOrders({
            dateRange: dateRange !== 'all' ? dateRange : undefined,
            startDate: startDate || undefined,
            endDate: endDate || undefined
          });
        } catch (e) {
          targetOrders = [];
        }

        // Resilient fallback: If API returned empty, use page unprinted orders
        if (!targetOrders || targetOrders.length === 0) {
          targetOrders = pagePaidUnprintedOrders;
        }
      } else {
        // current_page - ONLY paid captured orders! Never unpaid drafts!
        targetOrders = allPagePaidOrders;
      }

      if (!targetOrders || targetOrders.length === 0) {
        showToast('પ્રિન્ટ કરવા માટે કોઈ ઓર્ડર મળ્યો નથી.');
        setIsPreparingPrint(false);
        return;
      }

      const html = buildSlipsPrintDocument(targetOrders, printLayout, origin);
      printHtmlViaIframe(html);

      // Auto-mark as printed if checked
      if (autoMarkPrinted) {
        const orderIds = targetOrders.map((o) => o.orderId);
        await bookOrdersAdminApi.updatePrintStatus(orderIds, true);
        showToast(`${orderIds.length} ઓર્ડર પ્રિન્ટેડ તરીકે માર્ક થયા.`);
        setSelectedOrderIds([]);
        loadOrders();
      }

      setIsPrintHubOpen(false);
    } catch (err: any) {
      showToast(err.message || 'પ્રિન્ટ તૈયાર કરવામાં નિષ્ફળ.');
    } finally {
      setIsPreparingPrint(false);
    }
  };

  /**
   * Toggle Print Status (isPrinted = true or false)
   */
  const handleTogglePrintStatus = async (orderIds: string[], isPrinted: boolean) => {
    try {
      await bookOrdersAdminApi.updatePrintStatus(orderIds, isPrinted);
      showToast(
        isPrinted
          ? `${orderIds.length} ઓર્ડર પ્રિન્ટેડ તરીકે માર્ક થયા.`
          : `${orderIds.length} ઓર્ડર ફરી પ્રિન્ટ બાકી કતારમાં લવાયા.`
      );
      setSelectedOrderIds((prev) => prev.filter((id) => !orderIds.includes(id)));
      loadOrders();
    } catch (err: any) {
      showToast(err.message || 'પ્રિન્ટ સ્ટેટસ બદલવામાં સમસ્યા આવી.');
    }
  };

  const handleSendWhatsApp = async (orderId: string, type: BookWhatsAppMessageType) => {
    const key = `${orderId}_${type}`;
    try {
      setSendingWaKey(key);
      showToast('WhatsApp મેસેજ મોકલાઈ રહ્યો છે...');
      const res = await bookOrdersAdminApi.sendManualWhatsApp(orderId, type);
      if (res.success) {
        showToast('WhatsApp મેસેજ સફળતાપૂર્વક રવાના થયો!');
        loadOrders();
      } else {
        const errorMsg = res.message || res.error || 'WhatsApp મોકલવામાં સમસ્યા આવી.';
        showToast(errorMsg);
      }
    } catch (err: any) {
      showToast(err.message || 'WhatsApp મોકલવામાં સમસ્યા આવી.');
    } finally {
      setSendingWaKey(null);
    }
  };

  const handleDiscardDraft = async (order: BookOrder) => {
    try {
      await bookOrdersAdminApi.fulfillOrder(order.orderId, {
        status: 'cancelled',
        internalNotes: 'Discarded unpaid draft by admin',
        sendWhatsApp: false
      });
      showToast(`ડ્રાફ્ટ ${order.orderId} રદ / આર્કાઇવ થયો.`, 'success');
      loadOrders({ silent: true });
    } catch (err: any) {
      showToast(err?.message || 'ડ્રાફ્ટ રદ કરવામાં નિષ્ફળ.', 'error');
    }
  };

  // Debounce search input so typing never floods backend or races stale responses
  useEffect(() => {
    const trimmed = localSearch.trim();
    if (trimmed === searchQuery.trim()) return;
    if (trimmed.length === 1) return;

    const timer = setTimeout(() => {
      setPage(1);
      setSearchQuery(trimmed);
    }, trimmed === '' ? 50 : 380);

    return () => clearTimeout(timer);
  }, [localSearch, searchQuery]);

  const loadOrders = useCallback(async ({ silent = false }: { silent?: boolean } = {}) => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const currentSeq = ++fetchSeqRef.current;

    try {
      setFetchError(null);
      if (silent || hasLoadedRef.current) {
        setIsSearching(true);
      } else {
        setLoading(true);
      }
      const res = await bookOrdersAdminApi.getOrders({
        status: statusFilter,
        search: searchQuery,
        dateRange: dateRange !== 'all' ? dateRange : undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        page,
        limit: 25,
        signal: controller.signal
      });
      if (currentSeq !== fetchSeqRef.current) return;
      hasLoadedRef.current = true;
      setData(res);
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      if (currentSeq === fetchSeqRef.current) {
        const errMsg = err?.message || 'ઓર્ડર લોડ કરવામાં સમસ્યા આવી.';
        setFetchError(errMsg);
        toast.error(errMsg);
      }
    } finally {
      if (currentSeq === fetchSeqRef.current) {
        setLoading(false);
        setIsSearching(false);
      }
    }
  }, [statusFilter, searchQuery, dateRange, startDate, endDate, page]);

  useEffect(() => {
    loadOrders();
    return () => {
      abortControllerRef.current?.abort();
    };
  }, [loadOrders]);

  // Escape key closes open secondary modals smoothly
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (printOrder) setPrintOrder(null);
      else if (whatsappModalOrder) setWhatsappModalOrder(null);
      else if (selectedOrder) setSelectedOrder(null);
      else if (isPrintHubOpen) setIsPrintHubOpen(false);
      else if (isBulkDtdcOpen) setIsBulkDtdcOpen(false);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [printOrder, whatsappModalOrder, selectedOrder, isPrintHubOpen, isBulkDtdcOpen]);

  // Courier partner change
  const handleCourierChange = (partnerName: string) => {
    setCourierName(partnerName);
    const partner = COURIER_PARTNERS.find((p) => p.name === partnerName);
    if (!partner || !partner.trackingBaseUrl) return;
    if (partner.appendNumber && trackingNumber.trim()) {
      setTrackingUrl(`${partner.trackingBaseUrl}${trackingNumber.trim().toUpperCase()}`);
    } else if (!partner.appendNumber) {
      setTrackingUrl(partner.trackingBaseUrl);
    }
  };

  // Tracking number typing
  const handleTrackingNumberChange = (num: string) => {
    setTrackingNumber(num);
    const partner = COURIER_PARTNERS.find((p) => p.name === courierName);
    if (!partner || !partner.trackingBaseUrl) return;
    if (partner.appendNumber && num.trim()) {
      setTrackingUrl(`${partner.trackingBaseUrl}${num.trim().toUpperCase()}`);
    } else if (!partner.appendNumber && num.trim()) {
      setTrackingUrl(partner.trackingBaseUrl);
    }
  };

  // Open fulfillment modal for an order
  const openFulfillModal = (order: BookOrder) => {
    const resolvedCourier = order.fulfillment.courierName || 'DTDC';
    const existingNumber = order.fulfillment.trackingNumber || '';
    const defaultUrl =
      order.fulfillment.trackingUrl ||
      (resolvedCourier.toUpperCase() === 'DTDC' ? DTDC_PORTAL_URL : '');
    setSelectedOrder(order);
    setFulfillmentStatus(order.fulfillment.status === 'delivered' ? 'delivered' : 'shipped');
    setCourierName(resolvedCourier);
    setTrackingNumber(existingNumber);
    setTrackingUrl(defaultUrl);
    setInternalNotes(order.fulfillment.internalNotes || '');
    setSendWhatsApp(true);
  };

  // Submit fulfillment update
  const handleFulfillSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;

    try {
      setUpdating(true);
      await bookOrdersAdminApi.fulfillOrder(selectedOrder.orderId, {
        status: fulfillmentStatus,
        courierName,
        trackingNumber: trackingNumber.trim(),
        trackingUrl: trackingUrl.trim(),
        internalNotes: internalNotes.trim(),
        sendWhatsApp
      });
      showToast(`Order ${selectedOrder.orderId} updated successfully`, 'success');
      setSelectedOrder(null);
      loadOrders({ silent: true });
    } catch (err: any) {
      showToast(err.message || 'Failed to update order fulfillment', 'error');
    } finally {
      setUpdating(false);
    }
  };

  // Export CSV
  const handleExportCsv = async () => {
    if (!canExportData) {
      showToast('Data export is disabled for your account.');
      return;
    }
    try {
      showToast('Generating courier export manifest...');
      const blob = await bookOrdersAdminApi.exportCsv({
        status: statusFilter,
        search: searchQuery,
        dateRange: dateRange !== 'all' ? dateRange : undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const datePart = startDate && endDate ? `${startDate}_to_${endDate}` : new Date().toISOString().slice(0, 10);
      a.download = `book_orders_manifest_${statusFilter}_${datePart}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      void auditApi.trackAction({
        category: 'EXPORT',
        action: 'BOOK_ORDERS_EXPORT_CSV',
        entityType: 'BookOrder',
        entityId: statusFilter,
        eventId: 'all',
        summary: `Exported book orders courier CSV (${statusFilter})`,
        metadata: { statusFilter, searchQuery, dateRange, startDate, endDate }
      });
    } catch (err: any) {
      showToast(err.message || 'Export failed');
    }
  };

  // Checkbox Selection - Focus on paid orders eligible for packaging and shipping
  const allPageOrders = useMemo(() => data?.orders || [], [data?.orders]);
  const allPagePaidOrders = useMemo(() => {
    return allPageOrders.filter((o) => o.payment.status === 'captured');
  }, [allPageOrders]);
  const allPagePaidIds = useMemo(() => {
    return allPagePaidOrders.map((o) => o.orderId);
  }, [allPagePaidOrders]);

  const isAllPageSelected =
    allPagePaidIds.length > 0 && allPagePaidIds.every((id) => selectedOrderIds.includes(id));

  const handleSelectAllOnPage = () => {
    if (isAllPageSelected) {
      setSelectedOrderIds((prev) => prev.filter((id) => !allPagePaidIds.includes(id)));
    } else {
      setSelectedOrderIds((prev) => Array.from(new Set([...prev, ...allPagePaidIds])));
    }
  };

  const handleToggleSelectOrder = (orderId: string) => {
    setSelectedOrderIds((prev) =>
      prev.includes(orderId) ? prev.filter((id) => id !== orderId) : [...prev, orderId]
    );
  };

  const selectedOrdersObjects = useMemo(() => {
    if (!data?.orders) return [];
    return data.orders.filter((o) => selectedOrderIds.includes(o.orderId));
  }, [data?.orders, selectedOrderIds]);

  // Dynamically compute unprinted and printed counts if backend has not yet updated stats
  const pagePaidUnprintedOrders = useMemo(() => {
    return allPagePaidOrders.filter(
      (o) =>
        !o.fulfillment?.isPrinted &&
        !['shipped', 'delivered', 'cancelled'].includes(o.fulfillment?.status || '')
    );
  }, [allPagePaidOrders]);

  const pagePaidPrintedOrders = useMemo(() => {
    return allPagePaidOrders.filter((o) => Boolean(o.fulfillment?.isPrinted));
  }, [allPagePaidOrders]);

  const rawStats = data?.stats;
  const effectiveUnprintedCount =
    typeof rawStats?.unprinted === 'number'
      ? rawStats.unprinted
      : pagePaidUnprintedOrders.length;

  const effectivePrintedCount =
    typeof rawStats?.printed === 'number'
      ? rawStats.printed
      : pagePaidPrintedOrders.length;

  const stats = {
    totalOrders: rawStats?.totalOrders ?? allPageOrders.length,
    archivedDrafts: rawStats?.archivedDrafts ?? 0,
    totalCapturedOrders: rawStats?.totalCapturedOrders ?? allPagePaidOrders.length,
    paymentPending: rawStats?.paymentPending ?? Math.max(0, allPageOrders.length - allPagePaidOrders.length),
    unprinted: effectiveUnprintedCount,
    printed: effectivePrintedCount,
    totalRevenue: rawStats?.totalRevenue,
    needsDispatch: rawStats?.needsDispatch ?? effectiveUnprintedCount,
    shipped: rawStats?.shipped ?? 0,
    delivered: rawStats?.delivered ?? 0
  };

  // Calculation for Modal
  const modalTargetCount =
    printScope === 'selected'
      ? selectedOrderIds.length
      : printScope === 'unprinted'
        ? effectiveUnprintedCount
        : allPagePaidOrders.length;

  const modalPagesNeeded =
    printLayout === '4'
      ? Math.ceil(modalTargetCount / 4)
      : printLayout === '2'
        ? Math.ceil(modalTargetCount / 2)
        : modalTargetCount;

  const paginationTotal = data?.pagination?.total || 0;
  const paginationPage = data?.pagination?.page || page;
  const paginationLimit = data?.pagination?.limit || 25;
  const paginationTotalPages = data?.pagination?.totalPages || 1;
  const showingFrom = paginationTotal === 0 ? 0 : (paginationPage - 1) * paginationLimit + 1;
  const showingTo = Math.min(paginationTotal, paginationPage * paginationLimit);

  return (
    <div className="space-y-4 sm:space-y-5 max-w-7xl mx-auto">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-rose-100 text-rose-800 shrink-0">
              <BookOpenIcon className="w-5 h-5" />
            </span>
            <h1 className="text-lg sm:text-2xl font-black text-stone-900 truncate">
              પુસ્તક ઓર્ડર મેનેજમેન્ટ (Book Orders)
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-stone-500 font-medium mt-1">
            'એક દૂજે કે લિયે' શિપિંગ સ્લિપ પ્રિન્ટ (A4 લેઆઉટ), Razorpay ચેક &amp; કુરિયર ટ્રેકિંગ
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-end gap-2 sm:flex-wrap">
          {/* Canonical Luxury Date Range Picker */}
          <div className="col-span-2 sm:w-48">
            <LuxuryDateRangePicker
              dateRange={dateRange}
              startDate={startDate}
              endDate={endDate}
              onRangeChange={(range, start, end) => {
                setDateRange(range);
                setStartDate(start || '');
                setEndDate(end || '');
                setPage(1);
              }}
              label="ઓર્ડર તારીખ"
              size="sm"
            />
          </div>

          {/* Bulk DTDC Dispatch Button */}
          {canFulfillOrders && (
            <button
              type="button"
              onClick={() => {
                const selectedPaid = allPageOrders.filter(
                  (o) => selectedOrderIds.includes(o.orderId) && o.payment?.status === 'captured'
                );
                setBulkDtdcInitialOrders(selectedPaid);
                setIsBulkDtdcOpen(true);
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold shadow-xs transition-all cursor-pointer min-h-[42px] sm:min-h-[38px]"
              title="Dispatch paid book orders with DTDC tracking numbers"
            >
              <TruckIcon className="w-4 h-4 shrink-0" />
              <span className="truncate">DTDC ડિસ્પેચ</span>
            </button>
          )}

          {/* Global Print & Download Hub Button */}
          <button
            type="button"
            onClick={() => {
              if (selectedOrderIds.length > 0) {
                setPrintScope('selected');
              } else if (effectiveUnprintedCount > 0) {
                setPrintScope('unprinted');
              } else {
                setPrintScope('current_page');
              }
              setIsPrintHubOpen(true);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold shadow-xs transition-all cursor-pointer min-h-[42px] sm:min-h-[38px]"
            title="Open Print & PDF Download Hub"
          >
            <PrinterIcon className="w-4 h-4 shrink-0" />
            <span className="truncate">પ્રિન્ટ / PDF</span>
          </button>

          {canExportData && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-stone-200 hover:bg-stone-50 text-stone-700 text-xs font-bold shadow-2xs transition-all cursor-pointer min-h-[42px] sm:min-h-[38px]"
            >
              <DownloadIcon className="w-4 h-4 text-stone-600 shrink-0" />
              <span className="truncate">Export Excel</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => loadOrders({ silent: true })}
            disabled={isSearching}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-stone-200 hover:bg-stone-50 text-stone-700 text-xs font-bold shadow-2xs transition-all cursor-pointer min-h-[42px] sm:min-h-[38px] disabled:opacity-50"
            title="Refresh Orders"
          >
            <RefreshCwIcon className={`w-4 h-4 text-stone-600 shrink-0 ${isSearching ? 'animate-spin' : ''}`} />
            <span className="sm:hidden">Refresh</span>
          </button>
        </div>
      </div>

      {/* Stats Summary Ribbon (Interactive Filter Cards) */}
      <div className={`grid grid-cols-2 ${isSuperAdmin ? 'sm:grid-cols-3 lg:grid-cols-7' : 'sm:grid-cols-2 lg:grid-cols-6'} gap-2.5 sm:gap-3`}>
        {/* Total Captured */}
        <button
          type="button"
          onClick={() => { setStatusFilter('paid'); setPage(1); }}
          className={`p-3.5 sm:p-4 bg-white rounded-2xl border text-left transition-all cursor-pointer shadow-2xs space-y-1 ${statusFilter === 'paid' ? 'border-rose-700 ring-2 ring-rose-700/20' : 'border-stone-200/90 hover:border-stone-300'
            }`}
        >
          <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wider block">
            કુલ પેઇડ ઓર્ડર
          </span>
          <p className="text-xl sm:text-2xl font-black font-mono text-stone-900">{stats.totalCapturedOrders}</p>
          <span className="text-[10px] text-stone-500 font-medium block">સફળ પેમેન્ટ થયેલ</span>
        </button>

        {/* Unprinted (Needs Slip Printing) */}
        <button
          type="button"
          onClick={() => { setStatusFilter('unprinted'); setPage(1); }}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer shadow-2xs space-y-1 ${statusFilter === 'unprinted'
            ? 'bg-amber-50 border-amber-500 ring-2 ring-amber-500/20'
            : 'bg-white border-stone-200/90 hover:border-amber-300'
            }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-amber-900 uppercase tracking-wider block">
              પ્રિન્ટ બાકી
            </span>
            {Number(stats.unprinted || 0) > 0 && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200 font-mono">
                {stats.unprinted}
              </span>
            )}
          </div>
          <p className="text-xl sm:text-2xl font-black font-mono text-amber-800">{stats.unprinted || 0}</p>
          <span className="text-[10px] text-amber-700 font-medium block">A4 સ્લિપ પેકિંગ બાકી</span>
        </button>

        {/* Printed */}
        <button
          type="button"
          onClick={() => { setStatusFilter('printed'); setPage(1); }}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer shadow-2xs space-y-1 ${statusFilter === 'printed'
            ? 'bg-blue-50 border-blue-600 ring-2 ring-blue-600/20'
            : 'bg-white border-stone-200/90 hover:border-blue-300'
            }`}
        >
          <span className="text-[11px] font-bold text-blue-900 uppercase tracking-wider block">
            પ્રિન્ટ થયેલ
          </span>
          <p className="text-xl sm:text-2xl font-black font-mono text-blue-800">{stats.printed || 0}</p>
          <span className="text-[10px] text-blue-700 font-medium block">સ્લિપ તૈયાર</span>
        </button>

        {/* Needs Dispatch */}
        <button
          type="button"
          onClick={() => { setStatusFilter('needs_dispatch'); setPage(1); }}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer shadow-2xs space-y-1 ${statusFilter === 'needs_dispatch'
            ? 'bg-rose-50 border-rose-600 ring-2 ring-rose-600/20'
            : 'bg-white border-stone-200/90 hover:border-rose-300'
            }`}
        >
          <span className="text-[11px] font-bold text-rose-800 uppercase tracking-wider block">
            ડિસ્પેચ બાકી
          </span>
          <p className="text-xl sm:text-2xl font-black font-mono text-rose-700">{stats.needsDispatch || 0}</p>
          <span className="text-[10px] text-rose-600 font-medium block">કુરિયર રવાના બાકી</span>
        </button>

        {/* Shipped & Delivered */}
        <button
          type="button"
          onClick={() => { setStatusFilter('shipped'); setPage(1); }}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer shadow-2xs space-y-1 ${statusFilter === 'shipped'
            ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-600/20'
            : 'bg-white border-stone-200/90 hover:border-emerald-300'
            }`}
        >
          <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider block">
            રવાના થયેલ
          </span>
          <p className="text-xl sm:text-2xl font-black font-mono text-emerald-800">{stats.shipped || 0}</p>
          <span className="text-[10px] text-emerald-700 font-medium block">ટ્રેકિંગ ઉપલબ્ધ</span>
        </button>

        {/* Payment Pending Drafts */}
        <button
          type="button"
          onClick={() => { setStatusFilter('payment_pending'); setPage(1); }}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer shadow-2xs space-y-1 ${statusFilter === 'payment_pending'
            ? 'bg-orange-50 border-orange-500 ring-2 ring-orange-500/20'
            : 'bg-white border-stone-200/90 hover:border-orange-300'
            }`}
        >
          <span className="text-[11px] font-bold text-orange-800 uppercase tracking-wider block">
            પેમેન્ટ બાકી
          </span>
          <p className="text-xl sm:text-2xl font-black font-mono text-orange-700">{stats.paymentPending || 0}</p>
          <span className="text-[10px] text-orange-600 font-medium block">ચેકઆઉટ ડ્રાફ્ટ</span>
        </button>

        {/* Super Admin Total Revenue */}
        {isSuperAdmin && typeof stats.totalRevenue === 'number' && (
          <div className="p-4 bg-stone-900 text-white rounded-2xl shadow-2xs space-y-1 col-span-2 sm:col-span-1">
            <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">
              કુલ પુસ્તક આવક
            </span>
            <p className="text-xl sm:text-2xl font-black font-mono text-amber-400">
              ₹{stats.totalRevenue.toLocaleString('en-IN')}
            </p>
            <span className="text-[10px] text-stone-400 font-medium block">સફળ ચૂકવણી</span>
          </div>
        )}
      </div>

      {/* Canonical Bulk Action Bar (When Orders are Selected) */}
      {selectedOrderIds.length > 0 && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-in fade-in">
          <div className="text-xs font-bold text-rose-950 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-rose-600" />
            <span>
              {selectedOrderIds.length} ઓર્ડર પસંદ કરેલ ({Math.ceil(selectedOrderIds.length / (printLayout === '4' ? 4 : printLayout === '2' ? 2 : 1))} પેજ)
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setPrintScope('selected');
                setIsPrintHubOpen(true);
              }}
              className="px-3.5 py-2 bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer inline-flex items-center gap-1.5 transition-colors"
              title="Open print layout options for selected orders"
            >
              <PrinterIcon className="w-3.5 h-3.5" />
              <span>A4 પ્રિન્ટ / PDF સેટિંગ્સ</span>
            </button>

            {canFulfillOrders && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const selectedPaid = allPageOrders.filter(
                      (o) => selectedOrderIds.includes(o.orderId) && o.payment?.status === 'captured'
                    );
                    setBulkDtdcInitialOrders(selectedPaid);
                    setIsBulkDtdcOpen(true);
                  }}
                  className="px-3.5 py-2 bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer inline-flex items-center gap-1.5 transition-colors"
                  title="Assign DTDC tracking numbers to all selected orders"
                >
                  <TruckIcon className="w-3.5 h-3.5" />
                  <span>DTDC ડિસ્પેચ ({selectedOrderIds.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleTogglePrintStatus(selectedOrderIds, true)}
                  className="px-3 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer inline-flex items-center gap-1 transition-colors"
                  title="Mark all selected orders as Printed"
                >
                  <CheckCircleIcon className="w-3.5 h-3.5" />
                  <span>પ્રિન્ટેડ માર્ક કરો</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleTogglePrintStatus(selectedOrderIds, false)}
                  className="px-3 py-2 bg-white border border-stone-300 hover:bg-stone-50 text-stone-700 font-bold text-xs rounded-xl cursor-pointer inline-flex items-center gap-1 transition-colors"
                  title="પ્રિન્ટરમાં ખામી થઈ હોય તો ફરી પ્રિન્ટ બાકી કતારમાં લાવો"
                >
                  <RefreshCwIcon className="w-3.5 h-3.5 text-stone-500" />
                  <span>ફરી પ્રિન્ટ બાકી કરો</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setSelectedOrderIds([])}
              className="px-3 py-2 bg-white border border-stone-300 hover:bg-stone-50 text-stone-600 font-bold text-xs rounded-xl cursor-pointer transition-colors"
            >
              પસંદગી રદ
            </button>
          </div>
        </div>
      )}

      {/* Filter Tabs & Search Bar */}
      <div className="p-3.5 bg-white rounded-2xl border border-stone-200/90 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Status Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: 'paid', label: 'કન્ફર્મ ઓર્ડર', count: stats.totalCapturedOrders, icon: CheckCircleIcon },
            { id: 'unprinted', label: 'પ્રિન્ટ બાકી', count: stats.unprinted, icon: PrinterIcon },
            { id: 'printed', label: 'પ્રિન્ટ થયેલ', count: stats.printed, icon: CheckCircleIcon },
            { id: 'needs_dispatch', label: 'ડિસ્પેચ બાકી', count: stats.needsDispatch },
            { id: 'shipped', label: 'રવાના', count: stats.shipped, icon: TruckIcon },
            { id: 'delivered', label: 'ડિલિવર થયેલ', count: stats.delivered },
            { id: 'payment_pending', label: 'પેમેન્ટ બાકી લીડ્સ', count: stats.paymentPending },
            { id: 'archived', label: 'રદ / આર્કાઇવ', count: stats.archivedDrafts },
            { id: 'all', label: 'સક્રિય ઓર્ડર', count: stats.totalOrders }
          ].map((tab) => {
            const IconComp = tab.icon;
            const isActive = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.id);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 ${isActive
                  ? 'bg-rose-700 text-white shadow-2xs'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
              >
                {IconComp && <IconComp className="w-3 h-3" />}
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${isActive ? 'bg-white/20 text-white' : 'bg-stone-200/80 text-stone-700'
                      }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Search Field */}
        <div className="relative w-full md:w-88 shrink-0">
          <SearchIcon className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                setPage(1);
                setSearchQuery(localSearch.trim());
              }
            }}
            placeholder="Order ID, નામ, +91 ફોન, શહેર, PIN, pay_..."
            className="w-full min-h-[42px] sm:min-h-[38px] pl-9 pr-14 py-2 bg-stone-50 border border-stone-200 rounded-xl text-base md:text-xs focus:outline-none focus:border-rose-600 focus:bg-white"
          />
          <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {isSearching && (
              <div className="w-3.5 h-3.5 border-2 border-rose-600 border-t-transparent rounded-full animate-spin" />
            )}
            {localSearch && (
              <button
                type="button"
                onClick={() => {
                  setLocalSearch('');
                  setSearchQuery('');
                  setPage(1);
                }}
                className="p-1 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-200/60 cursor-pointer"
                aria-label="Clear search"
              >
                <XIcon className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Inline Error Banner */}
      {fetchError && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-rose-900">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangleIcon className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{fetchError}</span>
          </div>
          <button
            type="button"
            onClick={() => loadOrders()}
            className="px-3.5 py-1.5 bg-rose-700 hover:bg-rose-800 text-white font-bold rounded-xl cursor-pointer self-start sm:self-auto"
          >
            ફરી પ્રયાસ કરો (Retry)
          </button>
        </div>
      )}

      {/* Orders List (Mobile Cards < lg, Desktop Table >= lg) */}
      <div className="bg-white rounded-2xl border border-stone-200/90 shadow-2xs overflow-hidden">
        {loading && !data ? (
          <div className="p-12 text-center text-xs font-semibold text-stone-500 space-y-2">
            <div className="w-6 h-6 border-2 border-rose-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <p>ઓર્ડર ડેટા લોડ થઈ રહ્યો છે...</p>
          </div>
        ) : !data || data.orders.length === 0 ? (
          <div className="p-10 text-center text-xs font-medium text-stone-500 space-y-3">
            <p>
              {searchQuery
                ? `"${searchQuery}" માટે કોઈ પુસ્તક ઓર્ડર મળ્યો નથી.`
                : 'કોઈ પુસ્તક ઓર્ડર મળ્યો નથી.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {searchQuery && statusFilter !== 'all' && statusFilter !== 'archived' && (
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('payment_pending');
                    setPage(1);
                  }}
                  className="px-3.5 py-2 bg-rose-700 hover:bg-rose-800 text-white font-bold rounded-xl cursor-pointer"
                >
                  પેમેન્ટ બાકી લીડ્સમાં શોધો
                </button>
              )}
              {(searchQuery || statusFilter !== 'paid' || dateRange !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setLocalSearch('');
                    setSearchQuery('');
                    setStatusFilter('paid');
                    setDateRange('all');
                    setStartDate('');
                    setEndDate('');
                    setPage(1);
                  }}
                  className="px-3.5 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold rounded-xl cursor-pointer"
                >
                  બધા ફિલ્ટર સાફ કરો (Reset Filters)
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Mobile & Tablet Card List */}
            <BookOrderMobileCardList
              orders={data.orders}
              selectedOrderIds={selectedOrderIds}
              onToggleSelect={handleToggleSelectOrder}
              onCopy={(txt, lbl) => copyToClipboard(txt, txt, lbl)}
              onOpenWhatsAppModal={(ord) => setWhatsappModalOrder(ord)}
              onOpenFulfillModal={openFulfillModal}
              onOpenPrintModal={(ord) => setPrintOrder(ord)}
              onTogglePrintStatus={handleTogglePrintStatus}
              onDiscardDraft={handleDiscardDraft}
              canFulfill={canFulfillOrders}
              getWhatsAppPaymentPendingUrl={(ord) => buildBookWhatsAppUrl('PAYMENT_PENDING', ord)}
              getWhatsAppStatusUrl={(ord) =>
                buildBookWhatsAppUrl(
                  ord.fulfillment?.status === 'delivered'
                    ? 'ORDER_DELIVERED'
                    : ord.fulfillment?.status === 'shipped'
                      ? 'ORDER_DISPATCHED'
                      : 'ORDER_CONFIRMED',
                  ord
                )
              }
            />

            {/* Desktop Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-stone-50 border-b border-stone-200 text-stone-600 font-bold uppercase tracking-wider">
                    <th className="py-3 px-3 w-10 text-center">
                      <input
                        type="checkbox"
                        checked={isAllPageSelected}
                        onChange={handleSelectAllOnPage}
                        className="w-4 h-4 rounded border-stone-300 text-rose-700 focus:ring-rose-600 cursor-pointer"
                        title="Select all paid orders on this page"
                      />
                    </th>
                    <th className="py-3 px-3">Order ID &amp; તારીખ</th>
                    <th className="py-3 px-3">ગ્રાહક અને સંપર્ક</th>
                    <th className="py-3 px-3">ડિલિવરી એડ્રેસ</th>
                    <th className="py-3 px-3">રકમ &bull; પેમેન્ટ</th>
                    <th className="py-3 px-3">સ્ટેટસ &bull; કુરિયર</th>
                    <th className="py-3 px-3">પ્રિન્ટ સ્ટેટસ</th>
                    <th className="py-3 px-3 text-right">ક્રિયા (Action)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {data.orders.map((order) => {
                    const addr = order.shippingAddress;
                    const formattedAddress = `${addr.addressLine1}${addr.addressLine2 ? `, ${addr.addressLine2}` : ''}${addr.landmark ? ` (Near ${addr.landmark})` : ''
                      }, ${addr.city}, ${addr.state} - ${addr.pincode}`;
                    const isPaid = order.payment?.status === 'captured';
                    const isFailed = order.payment?.status === 'failed';
                    const isRefunded = order.payment?.status === 'refunded';
                    const isUnpaid = !isPaid && !isRefunded;
                    const isSelected = selectedOrderIds.includes(order.orderId);
                    const isPrinted = Boolean(order.fulfillment?.isPrinted);

                    return (
                      <tr
                        key={order._id}
                        className={`transition-colors ${isSelected ? 'bg-rose-50/50 hover:bg-rose-50/70' : 'hover:bg-stone-50/70'
                          }`}
                      >
                        {/* Checkbox */}
                        <td className="py-3.5 px-3 text-center">
                          <input
                            type="checkbox"
                            disabled={!isPaid}
                            checked={isSelected}
                            onChange={() => handleToggleSelectOrder(order.orderId)}
                            className="w-4 h-4 rounded border-stone-300 text-rose-700 focus:ring-rose-600 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                          />
                        </td>

                        {/* Order ID */}
                        <td className="py-3.5 px-3 font-mono">
                          <div className="flex items-center gap-1.5 font-bold text-stone-900">
                            <span>{order.orderId}</span>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(order.orderId, order.orderId)}
                              className="text-stone-400 hover:text-stone-700 cursor-pointer"
                              title="Copy Order ID"
                            >
                              <CopyIcon className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <span className="text-[10px] text-stone-400 block mt-0.5">
                            {new Date(order.createdAt).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric'
                            })}
                          </span>
                        </td>

                        {/* Customer & Contacts */}
                        <td className="py-3.5 px-3">
                          <span className="font-bold text-stone-900 block">{order.customerName}</span>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-[11px] font-mono text-stone-600 font-medium">
                              +91 {order.phone}
                            </span>
                            <button
                              type="button"
                              onClick={() => setWhatsappModalOrder(order)}
                              className="text-emerald-700 hover:text-emerald-800 p-1 hover:bg-emerald-50 rounded cursor-pointer"
                              title="WhatsApp મેસેજ સેન્ટર ખોલો"
                            >
                              <WhatsappIcon className="w-3.5 h-3.5" />
                            </button>
                            <a
                              href={`tel:+91${order.phone}`}
                              className="text-stone-500 hover:text-stone-800 p-1 hover:bg-stone-100 rounded"
                              title="Call Customer"
                            >
                              <PhoneIcon className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        </td>

                        {/* Shipping Address */}
                        <td className="py-3.5 px-3 max-w-xs">
                          <div className="text-stone-700 line-clamp-2 text-[11px] leading-relaxed">
                            {formattedAddress}
                          </div>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(formattedAddress, `addr_${order.orderId}`)}
                            className="text-[10px] text-rose-700 hover:underline font-bold mt-0.5 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <CopyIcon className="w-3 h-3" />
                            <span>સરનામું કોપી કરો</span>
                          </button>
                        </td>

                        {/* Pricing & Payment */}
                        <td className="py-3.5 px-3">
                          <span className="font-bold text-stone-900 block">
                            ₹{order.pricing.totalAmount}
                          </span>
                          <span className="text-[10px] text-stone-500 block">
                            ({order.pricing.quantity} x પુસ્તક + ₹50 કુરિયર)
                          </span>
                          <div className="mt-1 space-y-0.5">
                            {isPaid ? (
                              <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-extrabold text-[10px] rounded-full inline-block">
                                PAID (Razorpay)
                              </span>
                            ) : isFailed ? (
                              <span className="px-2 py-0.5 bg-rose-100 text-rose-800 font-bold text-[10px] rounded-full inline-block">
                                failed
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 bg-amber-100 text-amber-800 font-bold text-[10px] rounded-full inline-block">
                                {order.payment.status}
                              </span>
                            )}
                            {order.payment?.razorpayPaymentId && (
                              <span className="text-[10px] font-mono text-stone-500 block truncate max-w-[140px]" title={order.payment.razorpayPaymentId}>
                                {order.payment.razorpayPaymentId}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Fulfillment & Courier */}
                        <td className="py-3.5 px-3">
                          <div className="space-y-1">
                            {isUnpaid ? (
                              <div className="space-y-1">
                                <span
                                  className={`px-2 py-0.5 font-extrabold text-[10px] rounded-full inline-flex items-center gap-1 ${
                                    order.fulfillment?.status === 'cancelled'
                                      ? 'bg-stone-200 text-stone-700'
                                      : isFailed
                                      ? 'bg-rose-100 text-rose-800'
                                      : 'bg-orange-100 text-orange-800'
                                  }`}
                                >
                                  <span>
                                    {order.fulfillment?.status === 'cancelled'
                                      ? 'આર્કાઇવ / રદ ડ્રાફ્ટ'
                                      : isFailed
                                      ? 'પેમેન્ટ નિષ્ફળ (Retry Draft)'
                                      : 'પેમેન્ટ બાકી (Checkout Draft)'}
                                  </span>
                                </span>
                                {order.supersededByOrderId && (
                                  <span className="text-[10px] font-bold text-sky-800 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded-lg inline-block">
                                    પેઇડ ઓર્ડર: {order.supersededByOrderId}
                                  </span>
                                )}
                              </div>
                            ) : order.fulfillment.status === 'shipped' ? (
                              <span className="px-2 py-0.5 bg-rose-100 text-rose-800 font-extrabold text-[10px] rounded-full inline-flex items-center gap-1">
                                <TruckIcon className="w-3 h-3" />
                                <span>Shipped</span>
                              </span>
                            ) : order.fulfillment.status === 'delivered' ? (
                              <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-extrabold text-[10px] rounded-full inline-flex items-center gap-1">
                                <CheckCircleIcon className="w-3 h-3" />
                                <span>Delivered</span>
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 bg-amber-100 text-amber-800 font-bold text-[10px] rounded-full inline-flex items-center gap-1">
                                <PackageCheckIcon className="w-3 h-3" />
                                <span>પેકિંગ બાકી</span>
                              </span>
                            )}

                            {order.fulfillment.courierName && (
                              <div className="text-[11px] text-stone-600 font-medium">
                                <span>{order.fulfillment.courierName}</span>
                                {order.fulfillment.trackingNumber && (
                                  <span className="font-mono text-stone-900 block font-bold">
                                    AWB: {order.fulfillment.trackingNumber}
                                  </span>
                                )}
                              </div>
                            )}

                            {/* Reader Feedback Snippet */}
                            {order.feedback?.rating && (
                              <div className="mt-1 flex items-center gap-1 text-[11px] text-amber-800 bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-200">
                                <StarIcon className="w-3 h-3 text-amber-500 fill-current" />
                                <span className="font-bold">{order.feedback.rating}/5</span>
                                <span className="text-[10px] text-stone-600 truncate max-w-[140px]" title={order.feedback.reviewText}>
                                  "{order.feedback.reviewText}"
                                </span>
                              </div>
                            )}
                          </div>
                        </td>

                        {/* Print Status Column */}
                        <td className="py-3.5 px-3">
                          {!isPaid ? (
                            <span className="text-[11px] text-stone-400 font-medium">—</span>
                          ) : isPrinted ? (
                            <div className="space-y-1">
                              <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold text-[10px] rounded-full inline-flex items-center gap-1">
                                <CheckCircleIcon className="w-3 h-3 text-emerald-600" />
                                <span>પ્રિન્ટેડ</span>
                              </span>
                              {order.fulfillment.printedAt && (
                                <span className="text-[9.5px] text-stone-400 block font-mono">
                                  {new Date(order.fulfillment.printedAt).toLocaleDateString('en-IN', {
                                    day: 'numeric',
                                    month: 'short'
                                  })}
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => handleTogglePrintStatus([order.orderId], false)}
                                className="text-[9.5px] text-stone-400 hover:text-rose-700 hover:underline font-semibold inline-flex items-center gap-1 cursor-pointer block"
                                title="પ્રિન્ટરમાં ખામી થઈ હોય તો ફરી પ્રિન્ટ બાકી કતારમાં લાવો"
                              >
                                <RefreshCwIcon className="w-2.5 h-2.5" />
                                <span>ફરી બાકી કરો</span>
                              </button>
                            </div>
                          ) : (
                            <div className="space-y-1">
                              <span className="px-2 py-0.5 bg-amber-100 text-amber-800 font-bold text-[10px] rounded-full inline-flex items-center gap-1">
                                <PrinterIcon className="w-3 h-3 text-amber-600" />
                                <span>પ્રિન્ટ બાકી</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => handleTogglePrintStatus([order.orderId], true)}
                                className="text-[9.5px] text-stone-500 hover:text-emerald-700 hover:underline font-semibold inline-flex items-center gap-1 block cursor-pointer"
                                title="પ્રિન્ટેડ માર્ક કરો"
                              >
                                <CheckCircleIcon className="w-2.5 h-2.5" />
                                <span>પ્રિન્ટેડ માર્ક</span>
                              </button>
                            </div>
                          )}
                        </td>

                        {/* Action Buttons */}
                        <td className="py-3.5 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5 flex-wrap">
                            {isUnpaid ? (
                              <>
                                {!order.supersededByOrderId && order.fulfillment?.status !== 'cancelled' && (
                                  <a
                                    href={buildBookWhatsAppUrl('PAYMENT_PENDING', order)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] rounded-xl transition-all shadow-2xs inline-flex items-center gap-1"
                                    title="Open WhatsApp Web with payment reminder pre-filled"
                                  >
                                    <WhatsappIcon className="w-3.5 h-3.5" />
                                    <span>પેમેન્ટ લિંક</span>
                                  </a>
                                )}

                                <button
                                  type="button"
                                  onClick={() => setWhatsappModalOrder(order)}
                                  className="p-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-xl transition-colors cursor-pointer border border-emerald-200"
                                  title="WhatsApp મેસેજ સેન્ટર"
                                >
                                  <WhatsappIcon className="w-4 h-4" />
                                </button>

                                <a
                                  href={`/book/track/${order.orderId}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl transition-colors cursor-pointer"
                                  title="Open Public Pay / Track Page"
                                >
                                  <ExternalLinkIcon className="w-4 h-4" />
                                </a>

                                {canFulfillOrders && order.fulfillment?.status !== 'cancelled' && (
                                  <button
                                    type="button"
                                    onClick={() => handleDiscardDraft(order)}
                                    className="px-2 py-1.5 bg-stone-100 hover:bg-rose-100 text-stone-600 hover:text-rose-800 font-bold text-[11px] rounded-xl transition-colors cursor-pointer border border-stone-200"
                                    title="ડ્રાફ્ટ રદ / આર્કાઇવ કરો (Archive Unpaid Lead)"
                                  >
                                    ડ્રાફ્ટ રદ
                                  </button>
                                )}
                              </>
                            ) : (
                              <>
                                {canFulfillOrders && (
                                  <button
                                    type="button"
                                    onClick={() => openFulfillModal(order)}
                                    className="px-3 py-1.5 bg-stone-900 hover:bg-stone-800 text-white font-bold text-[11px] rounded-xl transition-all cursor-pointer shadow-2xs"
                                  >
                                    ડિસ્પેચ
                                  </button>
                                )}

                                {order.fulfillment.status === 'delivered' ? (
                                  <a
                                    href={buildBookWhatsAppUrl('ORDER_DELIVERED', order)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() =>
                                      void auditApi.trackAction({
                                        category: 'WHATSAPP',
                                        action: 'BOOK_ORDER_WHATSAPP_OPEN',
                                        entityType: 'BookOrder',
                                        entityId: order.orderId,
                                        summary: `Opened WhatsApp (Delivered/Feedback) for book order ${order.orderId}`,
                                        metadata: { messageType: 'ORDER_DELIVERED', customer: order.customerName }
                                      })
                                    }
                                    className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-800 font-bold text-[11px] rounded-xl transition-all border border-rose-200 inline-flex items-center gap-1"
                                    title="Send WhatsApp feedback link to reader via wa.me"
                                  >
                                    <WhatsappIcon className="w-3.5 h-3.5 text-rose-600" />
                                    <span>પ્રતિભાવ</span>
                                  </a>
                                ) : order.fulfillment.status === 'shipped' ? (
                                  <a
                                    href={buildBookWhatsAppUrl('ORDER_DISPATCHED', order)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() =>
                                      void auditApi.trackAction({
                                        category: 'WHATSAPP',
                                        action: 'BOOK_ORDER_WHATSAPP_OPEN',
                                        entityType: 'BookOrder',
                                        entityId: order.orderId,
                                        summary: `Opened WhatsApp (Tracking/Dispatched) for book order ${order.orderId}`,
                                        metadata: { messageType: 'ORDER_DISPATCHED', customer: order.customerName }
                                      })
                                    }
                                    className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-800 font-bold text-[11px] rounded-xl transition-all border border-blue-200 inline-flex items-center gap-1"
                                    title="Send WhatsApp tracking link via wa.me"
                                  >
                                    <WhatsappIcon className="w-3.5 h-3.5 text-blue-600" />
                                    <span>ટ્રેકિંગ</span>
                                  </a>
                                ) : (
                                  <a
                                    href={buildBookWhatsAppUrl('ORDER_CONFIRMED', order)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() =>
                                      void auditApi.trackAction({
                                        category: 'WHATSAPP',
                                        action: 'BOOK_ORDER_WHATSAPP_OPEN',
                                        entityType: 'BookOrder',
                                        entityId: order.orderId,
                                        summary: `Opened WhatsApp (Confirmation) for book order ${order.orderId}`,
                                        metadata: { messageType: 'ORDER_CONFIRMED', customer: order.customerName }
                                      })
                                    }
                                    className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-[11px] rounded-xl transition-all border border-emerald-200 inline-flex items-center gap-1"
                                    title="Send WhatsApp order confirmation via wa.me"
                                  >
                                    <WhatsappIcon className="w-3.5 h-3.5 text-emerald-600" />
                                    <span>કન્ફર્મ</span>
                                  </a>
                                )}

                                <button
                                  type="button"
                                  onClick={() => setWhatsappModalOrder(order)}
                                  className="p-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-xl transition-colors cursor-pointer border border-emerald-200"
                                  title="WhatsApp મેસેજ સેન્ટર"
                                >
                                  <WhatsappIcon className="w-4 h-4" />
                                </button>

                                {/* 1-Click Print & Preview modal */}
                                <button
                                  type="button"
                                  onClick={() => setPrintOrder(order)}
                                  className="px-2.5 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-[11px] rounded-xl transition-all cursor-pointer inline-flex items-center gap-1 border border-stone-200"
                                  title="Print Shipping Label (A4 / Slip Preview)"
                                >
                                  <PrinterIcon className="w-3.5 h-3.5 text-stone-600" />
                                  <span>સ્લિપ</span>
                                </button>

                                <a
                                  href={`/book/track/${order.orderId}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl transition-colors cursor-pointer"
                                  title="View Live Order Tracking Page"
                                >
                                  <ExternalLinkIcon className="w-4 h-4" />
                                </a>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            {paginationTotal > 0 && (
              <div className="px-4 py-3 border-t border-stone-200 bg-stone-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                <span className="text-stone-600 font-medium">
                  Showing <strong className="font-mono text-stone-900">{showingFrom}–{showingTo}</strong> of{' '}
                  <strong className="font-mono text-stone-900">{paginationTotal}</strong> orders
                </span>
                {paginationTotalPages > 1 && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={paginationPage <= 1 || isSearching}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="min-h-[38px] px-3 py-1.5 bg-white border border-stone-200 hover:bg-stone-100 text-stone-800 font-bold rounded-xl inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <ChevronLeftIcon className="w-3.5 h-3.5" />
                      <span>Prev</span>
                    </button>
                    <span className="px-2.5 font-mono font-bold text-stone-700">
                      {paginationPage} / {paginationTotalPages}
                    </span>
                    <button
                      type="button"
                      disabled={paginationPage >= paginationTotalPages || isSearching}
                      onClick={() => setPage((p) => Math.min(paginationTotalPages, p + 1))}
                      className="min-h-[38px] px-3 py-1.5 bg-white border border-stone-200 hover:bg-stone-100 text-stone-800 font-bold rounded-xl inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <span>Next</span>
                      <ChevronRightIcon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Print & PDF Download Hub Modal */}
      {isPrintHubOpen && (
        <div className="fixed inset-0 z-[160] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 animate-in fade-in" onClick={() => setIsPrintHubOpen(false)}>
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[92dvh] shadow-2xl border border-stone-200 overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col" onClick={(e) => e.stopPropagation()}>
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-stone-200 flex items-center justify-between bg-stone-50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-800 flex items-center justify-center shadow-2xs">
                  <PrinterIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-stone-900 text-sm sm:text-base">
                    શિપિંગ સ્લિપ પ્રિન્ટ &amp; PDF ડાઉનલોડ
                  </h3>
                  <p className="text-xs text-stone-500 font-medium mt-0.5">
                    1 પેજ પર 4 સ્લિપ, 2 સ્લિપ અથવા સંપૂર્ણ પેપર (Whole Paper) પસંદ કરો
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsPrintHubOpen(false)}
                className="w-8 h-8 rounded-full bg-white border border-stone-200 flex items-center justify-center text-stone-500 hover:text-stone-900 cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-5 space-y-4 overflow-y-auto max-h-[75vh] text-xs">
              {/* Step 1: Select Scope */}
              <div>
                <label className="block font-bold text-stone-800 mb-2">
                  1. કયા ઓર્ડર પ્રિન્ટ કરવા છે? (Scope Selection)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={selectedOrderIds.length === 0}
                    onClick={() => setPrintScope('selected')}
                    className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${printScope === 'selected'
                      ? 'border-rose-700 bg-rose-50 text-rose-950 ring-2 ring-rose-700/20'
                      : selectedOrderIds.length === 0
                        ? 'border-stone-200 bg-stone-50 text-stone-400 opacity-60 cursor-not-allowed'
                        : 'border-stone-200 bg-white hover:border-stone-300 text-stone-700'
                      }`}
                  >
                    <span className="font-bold block text-xs">પસંદ કરેલા ઓર્ડર</span>
                    <span className="text-[11px] font-mono mt-0.5 block font-bold">
                      {selectedOrderIds.length > 0 ? `${selectedOrderIds.length} ઓર્ડર` : '0 પસંદ (નીચેથી પસંદ કરો)'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPrintScope('unprinted')}
                    className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${printScope === 'unprinted'
                      ? 'border-amber-600 bg-amber-50 text-amber-950 ring-2 ring-amber-600/20'
                      : 'border-stone-200 bg-white hover:border-stone-300 text-stone-700'
                      }`}
                  >
                    <span className="font-bold block text-xs">તમામ પ્રિન્ટ બાકી</span>
                    <span className="text-[11px] font-mono mt-0.5 block font-bold text-amber-800">
                      {stats.unprinted || 0} ઓર્ડર (Global)
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPrintScope('current_page')}
                    className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${printScope === 'current_page'
                      ? 'border-stone-800 bg-stone-100 text-stone-950 ring-2 ring-stone-800/20'
                      : 'border-stone-200 bg-white hover:border-stone-300 text-stone-700'
                      }`}
                  >
                    <span className="font-bold block text-xs">વર્તમાન પેજ (પેઇડ)</span>
                    <span className="text-[11px] font-mono mt-0.5 block font-bold text-stone-600">
                      {allPagePaidOrders.length} ઓર્ડર
                    </span>
                  </button>
                </div>
              </div>

              {/* Step 2: Choose A4 Layout Density */}
              <div>
                <label className="block font-bold text-stone-800 mb-2">
                  2. A4 પેપર લેઆઉટ પસંદ કરો (Density Selection)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {/* Mode 4: 4 per page */}
                  <button
                    type="button"
                    onClick={() => setPrintLayout('4')}
                    className={`p-3.5 rounded-xl border text-left cursor-pointer transition-all space-y-1.5 ${printLayout === '4'
                      ? 'border-rose-700 bg-rose-50 text-rose-950 ring-2 ring-rose-700/20'
                      : 'border-stone-200 bg-white hover:border-stone-300 text-stone-700'
                      }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs">4 સ્લિપ પ્રતિ પેજ</span>
                      <span className="px-1.5 py-0.2 bg-rose-200/60 text-rose-900 rounded text-[9px] font-bold font-mono">
                        4-in-1
                      </span>
                    </div>
                    <div className="w-10 h-7 border border-current rounded flex flex-wrap p-0.5 gap-0.5 opacity-70">
                      <div className="w-4 h-2.5 border border-current rounded-xs" />
                      <div className="w-4 h-2.5 border border-current rounded-xs" />
                      <div className="w-4 h-2.5 border border-current rounded-xs" />
                      <div className="w-4 h-2.5 border border-current rounded-xs" />
                    </div>
                    <p className="text-[10px] text-stone-500 leading-tight">
                      ક્વાર્ટર પેજ (~A6). સૌથી વધુ પેપર બચત, સ્ટાન્ડર્ડ કુરિયર.
                    </p>
                  </button>

                  {/* Mode 2: 2 per page */}
                  <button
                    type="button"
                    onClick={() => setPrintLayout('2')}
                    className={`p-3.5 rounded-xl border text-left cursor-pointer transition-all space-y-1.5 ${printLayout === '2'
                      ? 'border-rose-700 bg-rose-50 text-rose-950 ring-2 ring-rose-700/20'
                      : 'border-stone-200 bg-white hover:border-stone-300 text-stone-700'
                      }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs">2 સ્લિપ પ્રતિ પેજ</span>
                      <span className="px-1.5 py-0.2 bg-stone-200 text-stone-800 rounded text-[9px] font-bold font-mono">
                        2-in-1
                      </span>
                    </div>
                    <div className="w-10 h-7 border border-current rounded flex flex-col p-0.5 gap-0.5 opacity-70">
                      <div className="w-full h-2.5 border border-current rounded-xs" />
                      <div className="w-full h-2.5 border border-current rounded-xs" />
                    </div>
                    <p className="text-[10px] text-stone-500 leading-tight">
                      હાફ પેજ (~A5). મોટો ફોન્ટ, મોટા બોક્સ પાર્સલ માટે.
                    </p>
                  </button>

                  {/* Mode 1: 1 per page (Whole paper) */}
                  <button
                    type="button"
                    onClick={() => setPrintLayout('1')}
                    className={`p-3.5 rounded-xl border text-left cursor-pointer transition-all space-y-1.5 ${printLayout === '1'
                      ? 'border-rose-700 bg-rose-50 text-rose-950 ring-2 ring-rose-700/20'
                      : 'border-stone-200 bg-white hover:border-stone-300 text-stone-700'
                      }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs">1 સ્લિપ (Full Page)</span>
                      <span className="px-1.5 py-0.2 bg-stone-200 text-stone-800 rounded text-[9px] font-bold font-mono">
                        Whole A4
                      </span>
                    </div>
                    <div className="w-10 h-7 border border-current rounded flex items-center justify-center p-0.5 opacity-70">
                      <div className="w-full h-5 border border-current rounded-xs" />
                    </div>
                    <p className="text-[10px] text-stone-500 leading-tight">
                      સંપૂર્ણ A4 પેપર. પૂરી ઇન્વૉઇસ વિગતો અને આઈટમ લિસ્ટ.
                    </p>
                  </button>
                </div>
              </div>

              {/* Step 3: Calculation & Summary Box */}
              <div className="p-3.5 bg-stone-50 border border-stone-200 rounded-2xl flex items-center justify-between">
                <div>
                  <span className="text-stone-500 block text-[11px] font-medium">ગણતરી (Calculation):</span>
                  <div className="font-extrabold text-stone-900 text-xs sm:text-sm mt-0.5">
                    {modalTargetCount} ઓર્ડર &bull; {printLayout === '4' ? '4 પ્રતિ પેજ' : printLayout === '2' ? '2 પ્રતિ પેજ' : 'સંપૂર્ણ પેપર'}
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-stone-500 block text-[11px] font-medium">જરૂરી A4 પેપર:</span>
                  <span className="font-mono text-base font-black text-rose-700">
                    {modalPagesNeeded} પેજ
                  </span>
                </div>
              </div>

              {/* Step 4: Auto-mark printed toggle */}
              <div className="flex items-center gap-2 p-3 bg-white border border-stone-200 rounded-xl">
                <input
                  type="checkbox"
                  id="autoMarkPrinted"
                  checked={autoMarkPrinted}
                  onChange={(e) => setAutoMarkPrinted(e.target.checked)}
                  className="w-4 h-4 rounded border-stone-300 text-rose-700 focus:ring-rose-600 cursor-pointer"
                />
                <label htmlFor="autoMarkPrinted" className="text-xs font-semibold text-stone-800 cursor-pointer">
                  પ્રિન્ટ / PDF ડાઉનલોડ થયા પછી આપોઆપ 'પ્રિન્ટેડ' તરીકે માર્ક કરો
                </label>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 sm:p-5 border-t border-stone-200 bg-stone-50 flex items-center justify-between gap-2">
              <span className="text-[11px] text-stone-500 hidden sm:inline">
                પ્રિન્ટ ડાયલોગમાં 'Save as PDF' પસંદ કરીને PDF ડાઉનલોડ કરી શકો છો.
              </span>
              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={() => setIsPrintHubOpen(false)}
                  className="px-4 py-2 bg-white border border-stone-300 text-stone-700 font-bold text-xs rounded-xl cursor-pointer hover:bg-stone-50"
                >
                  કેન્સલ
                </button>
                <button
                  type="button"
                  disabled={isPreparingPrint || modalTargetCount === 0}
                  onClick={handleExecutePrintHub}
                  className="px-5 py-2.5 bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer inline-flex items-center gap-2 transition-all disabled:opacity-50"
                >
                  <PrinterIcon className="w-4 h-4" />
                  <span>
                    {isPreparingPrint
                      ? 'તૈયાર થઈ રહ્યું છે...'
                      : modalTargetCount > 0
                        ? `પ્રિન્ટ / PDF ડાઉનલોડ (${modalTargetCount} સ્લિપ • ${modalPagesNeeded} પેજ)`
                        : 'પ્રિન્ટ / PDF ડાઉનલોડ'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Fulfillment / Dispatch Action Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 animate-in fade-in" onClick={() => setSelectedOrder(null)}>
          <div className="bg-white rounded-3xl max-w-md w-full max-h-[92dvh] shadow-2xl border border-stone-200 overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="p-4 sm:p-5 border-b border-stone-200 flex items-center justify-between bg-stone-50 shrink-0">
              <div>
                <h3 className="font-extrabold text-stone-900 text-sm sm:text-base">
                  કુરિયર ડિસ્પેચ &bull; Order #{selectedOrder.orderId}
                </h3>
                <p className="text-xs text-stone-500 font-medium mt-0.5">
                  ગ્રાહક: {selectedOrder.customerName} ({selectedOrder.shippingAddress.city})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="w-8 h-8 rounded-full bg-white border border-stone-200 flex items-center justify-center text-stone-500 hover:text-stone-900 cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleFulfillSubmit} className="p-4 sm:p-5 space-y-4 text-xs overflow-y-auto touch-scroll">
              <div>
                <label className="block font-bold text-stone-700 mb-1">ઓર્ડર ડિસ્પેચ સ્ટેટસ</label>
                <select
                  value={fulfillmentStatus}
                  onChange={(e) => setFulfillmentStatus(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs font-semibold focus:outline-none focus:border-rose-600"
                >
                  <option value="pending_packing">પેકિંગ બાકી (Pending Packing)</option>
                  <option value="packed">પેકિંગ પૂર્ણ (Packed)</option>
                  <option value="shipped">કુરિયર રવાના (Shipped)</option>
                  <option value="delivered">ડિલિવર થયેલ (Delivered)</option>
                  <option value="cancelled">ઓર્ડર રદ (Cancelled)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">કુરિયર પાર્ટનર</label>
                <select
                  value={courierName}
                  onChange={(e) => handleCourierChange(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs font-semibold focus:outline-none focus:border-rose-600"
                >
                  {COURIER_PARTNERS.map((cp) => (
                    <option key={cp.name} value={cp.name}>
                      {cp.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  DTDC કન્સાઈનમેન્ટ / AWB નંબર
                </label>
                <input
                  type="text"
                  autoFocus
                  value={trackingNumber}
                  onChange={(e) => handleTrackingNumberChange(e.target.value)}
                  placeholder="દા.ત. D12345678 / 46456310231346"
                  className="w-full min-h-[44px] px-3 py-2 bg-white border border-stone-300 rounded-xl text-sm font-mono font-bold focus:outline-none focus:border-rose-600 uppercase"
                />
                {courierName.toUpperCase() === 'DTDC' && (
                  <p className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-2.5 py-1.5 mt-1.5 font-medium">
                    ફક્ત DTDC નંબર દાખલ કરો — ટ્રેકિંગ લિંક આપોઆપ ગ્રાહકના ટ્રેકિંગ પેજ અને WhatsApp પર જોડાઈ જશે.
                  </p>
                )}
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  કુરિયર ટ્રેકિંગ URL (વૈકલ્પિક - ઓટો ભરાશે)
                </label>
                <input
                  type="url"
                  value={trackingUrl}
                  onChange={(e) => setTrackingUrl(e.target.value)}
                  placeholder="https://www.dtdc.com/track-your-shipment/"
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-300 rounded-xl text-xs focus:outline-none focus:border-rose-600"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2 p-3 bg-stone-50 border border-stone-200 rounded-xl">
                  <input
                    type="checkbox"
                    id="sendWa"
                    checked={sendWhatsApp}
                    onChange={(e) => setSendWhatsApp(e.target.checked)}
                    className="w-4 h-4 text-rose-600 rounded cursor-pointer"
                  />
                  <label htmlFor="sendWa" className="text-xs font-semibold text-stone-800 cursor-pointer">
                    સાચવતી વખતે આપોઆપ WhatsApp મેસેજ રવાના કરો (Cloud API)
                  </label>
                </div>

                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between gap-3">
                  <div>
                    <span className="font-bold text-emerald-950 text-xs block flex items-center gap-1.5">
                      <WhatsappIcon className="w-3.5 h-3.5 text-emerald-700" />
                      <span>WhatsApp વેબ લિંક (wa.me)</span>
                    </span>
                    <span className="text-[10px] text-emerald-700 leading-tight block mt-0.5">
                      કોઈપણ API મર્યાદા વિના WhatsApp Web/App માં ટ્રેકિંગ વિગતો સાથે સીધો મેસેજ ખોલો.
                    </span>
                  </div>
                  <a
                    href={buildBookWhatsAppUrl('ORDER_DISPATCHED', {
                      ...selectedOrder,
                      fulfillment: {
                        ...selectedOrder.fulfillment,
                        courierName,
                        trackingNumber: trackingNumber.trim(),
                        trackingUrl: trackingUrl.trim() || `https://ekdujekeliye.in/book/track/${selectedOrder.orderId}`
                      }
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-2xs inline-flex items-center gap-1 shrink-0"
                    title="Open in WhatsApp Web with prefilled shipping details"
                  >
                    <span>ખોલો</span>
                  </a>
                </div>
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">આંતરિક નોંધ (Internal Notes)</label>
                <input
                  type="text"
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  placeholder="ઓપરેશનલ નોંધ..."
                  className="w-full px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs focus:outline-none focus:border-rose-600"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold rounded-xl cursor-pointer"
                >
                  કેન્સલ
                </button>
                <button
                  type="submit"
                  disabled={updating}
                  className="px-5 py-2 bg-rose-700 hover:bg-rose-800 text-white font-bold rounded-xl shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {updating ? 'અપડેટ થઈ રહ્યું છે...' : 'સાચવો અને અપડેટ કરો'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* WhatsApp Message Center Modal */}
      {whatsappModalOrder && (
        <div className="fixed inset-0 z-[160] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 animate-in fade-in" onClick={() => setWhatsappModalOrder(null)}>
          <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-stone-200 overflow-hidden animate-in zoom-in-95 duration-200 max-h-[92dvh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="p-4 sm:p-5 border-b border-stone-200 flex items-center justify-between bg-stone-50 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center shadow-2xs">
                  <WhatsappIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-stone-900 text-sm sm:text-base flex items-center gap-2">
                    <span>WhatsApp મેસેજ સેન્ટર</span>
                    <span className="font-mono text-xs px-2 py-0.5 bg-stone-200 text-stone-800 rounded-md">
                      #{whatsappModalOrder.orderId}
                    </span>
                  </h3>
                  <p className="text-xs text-stone-500 font-medium mt-0.5">
                    ગ્રાહક: <strong className="text-stone-800">{whatsappModalOrder.customerName}</strong> &bull; +91 {whatsappModalOrder.phone}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setWhatsappModalOrder(null)}
                className="w-8 h-8 rounded-full bg-white border border-stone-200 flex items-center justify-center text-stone-500 hover:text-stone-900 cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto">
              <div className="p-3 bg-amber-50 border border-amber-200/80 rounded-2xl text-[11px] text-amber-900 leading-relaxed flex items-start gap-2">
                <InfoIcon className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <strong>ઝડપી રીત:</strong> "wa.me ખોલો" બટન પર ક્લિક કરવાથી WhatsApp સીધું ઓપન થશે અને ગ્રાહકને મોકલવા માટેનો સંપૂર્ણ ગુજરાતી મેસેજ આપોઆપ તૈયાર રહેશે.
                </div>
              </div>

              {([
                {
                  type: 'PAYMENT_PENDING' as BookWhatsAppMessageType,
                  title: 'પેમેન્ટ રીમાઇન્ડર (Payment Pending)',
                  desc: 'અધૂરા ઓર્ડર માટે ચૂકવણી પૂર્ણ કરવા અને ઘરબેઠા પુસ્તક મેળવવાની પેમેન્ટ લિંક.',
                  isSent: Boolean(whatsappModalOrder.whatsapp?.paymentReminderSent),
                  sentAt: whatsappModalOrder.whatsapp?.paymentReminderSentAt
                },
                {
                  type: 'ORDER_CONFIRMED' as BookWhatsAppMessageType,
                  title: 'ઓર્ડર કન્ફર્મ થયેલ (Order Confirmed)',
                  desc: 'ઓર્ડર સ્વીકારાઈ ગયો છે તેની વિગતો અને લાઈવ ઓર્ડર ટ્રેકિંગ લિંક.',
                  isSent: Boolean(whatsappModalOrder.whatsapp?.orderConfirmationSent),
                  sentAt: whatsappModalOrder.whatsapp?.orderConfirmationSentAt
                },
                {
                  type: 'ORDER_DISPATCHED' as BookWhatsAppMessageType,
                  title: 'કુરિયર રવાના ટ્રેકિંગ (Order Dispatched)',
                  desc: `કુરિયર પાર્ટનર (${whatsappModalOrder.fulfillment?.courierName || 'Maruti'}), AWB નં. અને શિપમેન્ટ ટ્રેકિંગ લિંક.`,
                  isSent: Boolean(whatsappModalOrder.whatsapp?.shippingUpdateSent),
                  sentAt: whatsappModalOrder.whatsapp?.shippingUpdateSentAt
                },
                {
                  type: 'ORDER_DELIVERED' as BookWhatsAppMessageType,
                  title: 'પુસ્તક પ્રતિભાવ & રિવ્યુ (Reader Feedback)',
                  desc: 'પુસ્તક ડિલિવર થયા પછી વાચકનો કિંમતી પ્રતિભાવ મેળવવા માટેનું ઓનલાઇન ફોર્મ.',
                  isSent: Boolean(whatsappModalOrder.whatsapp?.deliveryFeedbackSent),
                  sentAt: whatsappModalOrder.whatsapp?.deliveryFeedbackSentAt
                }
              ]).map((item) => {
                const messageText = buildBookWhatsAppText(item.type, whatsappModalOrder);
                const waUrl = buildBookWhatsAppUrl(item.type, whatsappModalOrder);
                const isSendingThis = sendingWaKey === `${whatsappModalOrder.orderId}_${item.type}`;

                return (
                  <div
                    key={item.type}
                    className="p-3.5 bg-stone-50 border border-stone-200 rounded-2xl space-y-2.5 transition-all hover:border-emerald-300"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-extrabold text-stone-900 text-xs flex items-center gap-2">
                        <span>{item.title}</span>
                        {item.isSent ? (
                          <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                            <CheckCircleIcon className="w-3 h-3" />
                            <span>મોકલાયેલ {item.sentAt ? `(${new Date(item.sentAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })})` : ''}</span>
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold text-stone-500 bg-stone-200/80 px-2 py-0.5 rounded-full">
                            બાકી
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="text-[11px] text-stone-600 leading-relaxed">
                      {item.desc}
                    </p>

                    <div className="flex items-center gap-2 pt-1 flex-wrap">
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-2xs inline-flex items-center gap-1.5 transition-all cursor-pointer"
                        title="Open WhatsApp Web or Mobile App with prefilled message"
                      >
                        <WhatsappIcon className="w-3.5 h-3.5" />
                        <span>wa.me સીધો મેસેજ</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => copyToClipboard(messageText, `msg_${item.type}`)}
                        className="px-2.5 py-1.5 bg-white border border-stone-200 hover:bg-stone-100 text-stone-700 font-bold text-xs rounded-xl inline-flex items-center gap-1 cursor-pointer transition-colors"
                        title="Copy text only"
                      >
                        <CopyIcon className="w-3 h-3 text-stone-500" />
                        <span>{copiedId === `msg_${item.type}` ? 'કોપી થયું!' : 'મેસેજ કોપી'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={isSendingThis}
                        onClick={() => handleSendWhatsApp(whatsappModalOrder.orderId, item.type)}
                        className="px-2.5 py-1.5 bg-stone-200 hover:bg-stone-300 text-stone-800 font-bold text-xs rounded-xl inline-flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-50"
                        title="Meta Cloud API દ્વારા મેસેજ મોકલો"
                      >
                        <span>{isSendingThis ? 'મોકલાઈ રહ્યું છે...' : 'Cloud API મોકલો'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-3 sm:p-4 border-t border-stone-200 bg-stone-50 flex items-center justify-end shrink-0">
              <button
                type="button"
                onClick={() => setWhatsappModalOrder(null)}
                className="px-4 py-2 bg-stone-200 hover:bg-stone-300 text-stone-800 font-bold text-xs rounded-xl cursor-pointer"
              >
                બંધ કરો
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Single Printable Shipping Slip Modal */}
      {printOrder && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 animate-in fade-in" onClick={() => setPrintOrder(null)}>
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[92dvh] shadow-2xl border border-stone-200 p-4 sm:p-5 space-y-4 animate-in zoom-in-95 overflow-y-auto touch-scroll" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between pb-3 border-b border-stone-200">
              <div>
                <h3 className="font-extrabold text-stone-900 text-sm sm:text-base flex items-center gap-2">
                  <span>કુરિયર શિપિંગ સ્લિપ પ્રિન્ટ</span>
                  <span className="font-mono text-xs px-2 py-0.5 bg-stone-100 rounded text-stone-700">
                    #{printOrder.orderId}
                  </span>
                </h3>
                <p className="text-xs text-stone-500 font-medium mt-0.5">
                  ગ્રાહક: {printOrder.customerName} &bull; PIN: {printOrder.shippingAddress.pincode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPrintOrder(null)}
                className="w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-500 flex items-center justify-center cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            {/* Print Slip Preview Box */}
            <div
              id="printable-shipping-slip"
              className="border-2 border-black rounded-lg p-3.5 bg-white space-y-2.5 text-black font-sans shadow-sm"
              style={{
                fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif'
              }}
            >
              {/* Slip Header */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  borderBottom: '2px solid #000000',
                  paddingBottom: '4px',
                  gap: '6px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <img
                    src={typeof window !== 'undefined' ? `${window.location.origin}/logo.png` : '/logo.png'}
                    alt="Ek Duje Ke Liye"
                    width="110"
                    height="38"
                    style={{ height: '36px', maxHeight: '36px', width: 'auto', objectFit: 'contain', display: 'block' }}
                  />
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.5px', color: '#000000', lineHeight: 1.1 }}>
                      EK DUJE KE LIYE
                    </div>
                    <div style={{ fontSize: '9px', fontWeight: 700, color: '#333333', letterSpacing: '0.3px', marginTop: '2px' }}>
                      BOOK PUBLICATION &bull; PRIORITY PARCEL
                    </div>
                  </div>
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div style={{ display: 'inline-block', backgroundColor: '#000000', color: '#ffffff', padding: '3px 8px', fontSize: '11px', fontWeight: 900, letterSpacing: '1px', textTransform: 'uppercase', borderRadius: '3px' }}>
                    PREPAID
                  </div>
                  <div style={{ fontSize: '8px', fontWeight: 800, color: '#222222', letterSpacing: '0.5px', marginTop: '2px' }}>
                    NO COD REQUIRED
                  </div>
                </div>
              </div>

              {/* Order ID & Barcode */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderBottom: '2px solid #000000',
                  padding: '6px 0',
                  gap: '8px'
                }}
              >
                <div>
                  <div style={{ fontSize: '9px', fontWeight: 900, textTransform: 'uppercase', color: '#555555', letterSpacing: '0.5px' }}>
                    BOOK ORDER ID:
                  </div>
                  <div style={{ fontSize: '15px', fontWeight: 900, fontFamily: 'monospace', letterSpacing: '1px', color: '#000000', lineHeight: 1.2 }}>
                    {printOrder.orderId}
                  </div>
                  <div style={{ fontSize: '9px', fontWeight: 600, color: '#666666', marginTop: '1px' }}>
                    Date: {new Date(printOrder.createdAt || Date.now()).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </div>
                </div>
                <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <div dangerouslySetInnerHTML={{ __html: buildBarcodeSvgString(printOrder.orderId) }} />
                </div>
              </div>

              {/* DELIVER TO (RECIPIENT) */}
              <div
                style={{
                  borderBottom: '2px solid #000000',
                  padding: '8px 0',
                  textAlign: 'left'
                }}
              >
                <div style={{ display: 'inline-block', fontSize: '9px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.8px', backgroundColor: '#f0f0f0', border: '1px solid #000000', padding: '2px 6px', borderRadius: '2px', marginBottom: '4px', color: '#000000' }}>
                  DELIVER TO (RECIPIENT):
                </div>

                <div style={{ fontSize: '17px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.5px', color: '#000000', lineHeight: 1.2, margin: '2px 0 4px 0' }}>
                  {printOrder.customerName}
                </div>

                <div style={{ fontSize: '12px', fontWeight: 700, lineHeight: 1.4, color: '#000000' }}>
                  <div>{printOrder.shippingAddress.addressLine1}</div>
                  {printOrder.shippingAddress.addressLine2 && <div>{printOrder.shippingAddress.addressLine2}</div>}
                  {printOrder.shippingAddress.landmark && (
                    <div style={{ fontSize: '11px', fontWeight: 600, color: '#333333' }}>
                      Landmark: {printOrder.shippingAddress.landmark}
                    </div>
                  )}
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginTop: '6px',
                    paddingTop: '6px',
                    borderTop: '1px dashed #777777',
                    gap: '8px'
                  }}
                >
                  <div style={{ fontSize: '13px', fontWeight: 900, textTransform: 'uppercase', color: '#000000' }}>
                    {printOrder.shippingAddress.city}, {printOrder.shippingAddress.state}
                  </div>
                  <div style={{ border: '2px solid #000000', padding: '2px 8px', backgroundColor: '#f8f8f8', borderRadius: '3px', whiteSpace: 'nowrap' }}>
                    <span style={{ fontSize: '10px', fontWeight: 900, color: '#333333', marginRight: '4px' }}>PIN:</span>
                    <span style={{ fontSize: '17px', fontWeight: 900, letterSpacing: '1px', textDecoration: 'underline', color: '#000000', fontFamily: 'monospace' }}>
                      {printOrder.shippingAddress.pincode}
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    marginTop: '6px',
                    padding: '5px 8px',
                    backgroundColor: '#f3f4f6',
                    border: '1.5px solid #000000',
                    borderRadius: '3px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '4px'
                  }}
                >
                  <div style={{ fontSize: '13px', fontWeight: 900, color: '#000000', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <span style={{ fontSize: '11px', fontWeight: 800, color: '#333333' }}>TEL:</span>
                    <span style={{ fontFamily: 'monospace', fontSize: '14px', fontWeight: 900, letterSpacing: '0.5px' }}>
                      +91 {printOrder.phone}
                    </span>
                  </div>
                  {printOrder.alternatePhone && (
                    <div style={{ fontSize: '11px', fontWeight: 800, color: '#333333' }}>
                      ALT: +91 {printOrder.alternatePhone}
                    </div>
                  )}
                </div>
              </div>

              {/* SENDER (FROM) */}
              <div
                style={{
                  borderBottom: '2px solid #000000',
                  padding: '7px 0',
                  fontSize: '11px',
                  color: '#000000',
                  textAlign: 'left'
                }}
              >
                <div style={{ fontSize: '9px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.5px', color: '#555555', marginBottom: '2px' }}>
                  IF UNDELIVERED, RETURN TO (SENDER):
                </div>
                <div style={{ fontSize: '12px', fontWeight: 900, color: '#000000', lineHeight: 1.2 }}>
                  MANAS (Life Coach Manish Vaghasiya)
                </div>
                <div style={{ fontSize: '11px', fontWeight: 700, color: '#111111' }}>
                  Ek Duje Ke Liye Book Publication
                </div>
                <div style={{ fontSize: '10px', fontWeight: 600, color: '#333333' }}>
                  Surat, Gujarat, India - 395009
                </div>
                <div style={{ fontSize: '10px', fontWeight: 900, color: '#000000', marginTop: '2px' }}>
                  Mobile / Helpline: <span style={{ fontFamily: 'monospace', fontWeight: 900 }}>+91 88666 32835</span> / <span style={{ fontFamily: 'monospace', fontWeight: 900 }}>+91 92135 32835</span>
                </div>
              </div>

              {/* Package Footer */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingTop: '5px',
                  fontSize: '10px',
                  color: '#444444',
                  fontWeight: 600
                }}
              >
                <span>Contents: 1x Book ('Ek Duje Ke Liye')</span>
                <span>Type: Printed Book &bull; ~300g</span>
              </div>
            </div>

            {/* Print Options for Single Slip */}
            <div className="space-y-2 pt-2 border-t border-stone-100">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-stone-700">લેઆઉટ પસંદ કરો (Choose Paper Layout):</span>
                {printOrder.fulfillment?.isPrinted ? (
                  <button
                    type="button"
                    onClick={() => handleTogglePrintStatus([printOrder.orderId], false)}
                    className="text-[11px] font-bold text-amber-700 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCwIcon className="w-3 h-3" />
                    <span>ફરી પ્રિન્ટ બાકી કરો</span>
                  </button>
                ) : (
                  <span className="text-[11px] font-bold text-stone-500">
                    સ્ટેટસ: પ્રિન્ટ બાકી
                  </span>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1 flex-wrap">
                <button
                  type="button"
                  onClick={() => setPrintOrder(null)}
                  className="px-3.5 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-xs rounded-xl cursor-pointer transition-colors"
                >
                  બંધ કરો
                </button>

                {/* Print in 4-Up Layout */}
                <button
                  type="button"
                  onClick={() => {
                    const origin = typeof window !== 'undefined' ? window.location.origin : '';
                    const html = buildSlipsPrintDocument([printOrder], '4', origin);
                    printHtmlViaIframe(html);
                    bookOrdersAdminApi.updatePrintStatus([printOrder.orderId], true)
                      .then(() => {
                        showToast(`Order ${printOrder.orderId} પ્રિન્ટેડ માર્ક થયો.`, 'success');
                        loadOrders({ silent: true });
                      })
                      .catch((err) => showToast(err?.message || 'Print status update failed', 'error'));
                  }}
                  className="px-3.5 py-2 bg-white border border-stone-300 hover:bg-stone-50 text-stone-800 font-bold text-xs rounded-xl cursor-pointer transition-all"
                  title="Print in 4-per-page A4 format (Quarter sheet)"
                >
                  4 પ્રતિ પેજ (4-in-1)
                </button>

                {/* Print in 2-Up Layout */}
                <button
                  type="button"
                  onClick={() => {
                    const origin = typeof window !== 'undefined' ? window.location.origin : '';
                    const html = buildSlipsPrintDocument([printOrder], '2', origin);
                    printHtmlViaIframe(html);
                    bookOrdersAdminApi.updatePrintStatus([printOrder.orderId], true)
                      .then(() => {
                        showToast(`Order ${printOrder.orderId} પ્રિન્ટેડ માર્ક થયો.`, 'success');
                        loadOrders({ silent: true });
                      })
                      .catch((err) => showToast(err?.message || 'Print status update failed', 'error'));
                  }}
                  className="px-3.5 py-2 bg-white border border-stone-300 hover:bg-stone-50 text-stone-800 font-bold text-xs rounded-xl cursor-pointer transition-all"
                  title="Print in 2-per-page A4 format (Half page)"
                >
                  2 પ્રતિ પેજ (2-in-1)
                </button>

                {/* Print in 1-Up (Whole Paper) Layout */}
                <button
                  type="button"
                  onClick={() => {
                    const origin = typeof window !== 'undefined' ? window.location.origin : '';
                    const html = buildSlipsPrintDocument([printOrder], '1', origin);
                    printHtmlViaIframe(html);
                    bookOrdersAdminApi.updatePrintStatus([printOrder.orderId], true)
                      .then(() => {
                        showToast(`Order ${printOrder.orderId} પ્રિન્ટેડ માર્ક થયો.`, 'success');
                        loadOrders({ silent: true });
                      })
                      .catch((err) => showToast(err?.message || 'Print status update failed', 'error'));
                  }}
                  className="px-4 py-2 bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer transition-all inline-flex items-center gap-1.5"
                  title="Print on whole A4 paper / full page"
                >
                  <PrinterIcon className="w-3.5 h-3.5" />
                  <span>સંપૂર્ણ પેપર (Whole Paper)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bulk DTDC Dispatch Modal */}
      <BulkDtdcDispatchModal
        isOpen={isBulkDtdcOpen}
        initialOrders={bulkDtdcInitialOrders}
        onClose={() => {
          setIsBulkDtdcOpen(false);
          setBulkDtdcInitialOrders([]);
        }}
        onDispatched={() => {
          setSelectedOrderIds([]);
          loadOrders({ silent: true });
        }}
      />
    </div>
  );
};
