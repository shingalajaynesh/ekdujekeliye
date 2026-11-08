'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAdmin } from '../context/AdminContext';
import { bookOrdersAdminApi, AdminBookOrdersResponse } from '../../../services/admin/bookOrdersAdminApi';
import { BookOrder } from '../../../types/book';
import {
  BookOpenIcon,
  SearchIcon,
  TruckIcon,
  PackageCheckIcon,
  ShieldCheckIcon,
  PhoneIcon,
  WhatsappIcon,
  CopyIcon,
  ExternalLinkIcon,
  DownloadIcon,
  PrinterIcon,
  XIcon,
  StarIcon,
  CheckCircleIcon,
  AlertTriangleIcon
} from '../../../components/Icons';

const COURIER_PARTNERS = [
  { name: 'Shree Maruti Courier', trackingBaseUrl: 'https://www.shreemaruticourier.com/track-shipment/?tracking_no=' },
  { name: 'Tirupati Courier', trackingBaseUrl: 'https://shreetirupaticourier.net/Frm_DocTrack.aspx?docno=' },
  { name: 'India Post Speed Post', trackingBaseUrl: 'https://www.indiapost.gov.in/_layouts/15/dpt.cept.tracking/trackconsignment.aspx' },
  { name: 'Delhivery', trackingBaseUrl: 'https://www.delhivery.com/track/package/' },
  { name: 'DTDC', trackingBaseUrl: 'https://www.dtdc.in/tracking.asp' },
  { name: 'Blue Dart', trackingBaseUrl: 'https://www.bluedart.com/tracking' },
  { name: 'Other', trackingBaseUrl: '' }
];

export type BookWhatsAppMessageType = 'PAYMENT_PENDING' | 'ORDER_CONFIRMED' | 'ORDER_DISPATCHED' | 'ORDER_DELIVERED';

export function buildBookWhatsAppText(type: BookWhatsAppMessageType, order: Partial<BookOrder>): string {
  const customerName = order.customerName || 'સાથી';
  const orderId = order.orderId || '';
  const totalAmount = order.pricing?.totalAmount || 249;
  const quantity = order.pricing?.quantity || 1;
  const city = order.shippingAddress?.city || 'તમારું શહેર';
  const state = order.shippingAddress?.state || 'Gujarat';
  const pincode = order.shippingAddress?.pincode || '';
  const courierName = order.fulfillment?.courierName || 'Shree Maruti Courier';
  const trackingNumber = order.fulfillment?.trackingNumber || '';
  const trackingUrl = order.fulfillment?.trackingUrl || `https://ekdujekeliye.com/book/track/${orderId}`;
  const feedbackUrl = `https://ekdujekeliye.com/book/feedback?orderId=${orderId}`;

  switch (type) {
    case 'PAYMENT_PENDING':
      return [
        `નમસ્તે ${customerName}! 🙏`,
        ``,
        `'એક દૂજે કે લિયે' પુસ્તક ખરીદવા માટે તમારી વિગતો પ્રાપ્ત થઈ છે, પરંતુ ઓર્ડર પેમેન્ટ હજુ બાકી છે.`,
        `(We received your details for 'Ek Duje Ke Liye' book, but your payment of ₹${totalAmount} is currently pending.)`,
        ``,
        `📋 ઓર્ડર વિગતો (Order Details):`,
        `• Order ID: ${orderId}`,
        `• પુસ્તક (Book): એક દૂજે કે લિયે (${quantity} નકલ)`,
        `• કુલ ચૂકવવાપાત્ર (Total): ₹${totalAmount}`,
        ``,
        `તમારો ઓર્ડર કન્ફર્મ કરવા અને સુરક્ષિત હોમ ડિલિવરી મેળવવા માટે નીચેની લિંક પર ક્લિક કરીને ચૂકવણી પૂર્ણ કરો:`,
        `(To confirm your order and receive doorstep delivery, please complete your payment via the link below):`,
        `👉 https://ekdujekeliye.com/book/track/${orderId}`,
        ``,
        `સહાય હેલ્પલાઇન (Support): +91 88666 32835`,
        `એક દૂજે કે લિયે (Ek Duje Ke Liye)`
      ].join('\n');

    case 'ORDER_CONFIRMED':
      return [
        `નમસ્તે ${customerName}! 🎉`,
        ``,
        `અભિનંદન! 'એક દૂજે કે લિયે' પુસ્તકનો તમારો ઓર્ડર સફળતાપૂર્વક સ્વીકારાઈ ગયો છે.`,
        `(Congratulations! Your order for 'Ek Duje Ke Liye' book has been successfully confirmed.)`,
        ``,
        `📋 ઓર્ડર વિગતો (Order Summary):`,
        `• Order ID: ${orderId}`,
        `• કુલ ચૂકવેલ રકમ (Amount Paid): ₹${totalAmount} (Prepaid via Razorpay)`,
        `• ડિલિવરી સરનામું (Address): ${city}, ${state} - ${pincode}`,
        ``,
        `તમારું પુસ્તક વોટરપ્રૂફ પેકિંગ સાથે આગામી 24 કલાકમાં કુરિયર દ્વારા રવાના કરવામાં આવશે.`,
        `(Your book is being securely packed and will be dispatched via courier within 24 hours.)`,
        ``,
        `🔍 લાઈવ ટ્રેકિંગ (Live Order Tracking):`,
        `👉 https://ekdujekeliye.com/book/track/${orderId}`,
        ``,
        `આભાર (Thank You),`,
        `એક દૂજે કે લિયે (Ek Duje Ke Liye)`
      ].join('\n');

    case 'ORDER_DISPATCHED':
      return [
        `નમસ્તે ${customerName}! 🚚`,
        ``,
        `ખુશખબર! તમારા 'એક દૂજે કે લિયે' પુસ્તકનો ઓર્ડર કુરિયર દ્વારા રવાના (Shipped) કરી દેવામાં આવ્યો છે.`,
        `(Great news! Your book order #${orderId} has been dispatched and is on its way to you.)`,
        ``,
        `📦 શિપિંગ વિગતો (Shipping Details):`,
        `• Order ID: ${orderId}`,
        `• કુરિયર પાર્ટનર (Courier): ${courierName}`,
        `• ટ્રેકિંગ નંબર (AWB No): ${trackingNumber || 'જનરેટ થઈ રહ્યો છે'}`,
        `• અંદાજિત સમય (Est. Delivery): 2-3 દિવસ (Business Days)`,
        ``,
        `🌐 લાઈવ કુરિયર ટ્રેકિંગ (Track Shipment):`,
        `👉 ${trackingUrl}`,
        ``,
        `કુરિયર એક્ઝિક્યુટિવ તમારા આપેલા મોબાઈલ નંબર પર સંપર્ક કરશે.`,
        `(The courier delivery executive will contact you on your phone upon arrival.)`,
        ``,
        `એક દૂજે કે લિયે (Ek Duje Ke Liye)`
      ].join('\n');

    case 'ORDER_DELIVERED':
      return [
        `નમસ્તે ${customerName}! 📖✨`,
        ``,
        `તમારા સરનામે 'એક દૂજે કે લિયે' પુસ્તક સફળતાપૂર્વક ડિલિવર થઈ ગયું છે.`,
        `(Your 'Ek Duje Ke Liye' book has been successfully delivered to your doorstep.)`,
        ``,
        `આશા છે કે આ પુસ્તક તમારા દાંપત્ય જીવનમાં પ્રેમ, સમજણ અને આત્મીયતાનો નવો રંગ ભરશે.`,
        `(We hope this book brings new love, romance, and deep trust into your married life.)`,
        ``,
        `⭐ તમારો કિંમતી પ્રતિભાવ (Share Your Feedback):`,
        `પુસ્તક વિશે તમારો રિવ્યુ અમારા માટે અત્યંત મૂલ્યવાન છે. કૃપા કરીને ૧ મિનિટ ફાળવીને તમારો પ્રતિભાવ આપો:`,
        `(Please take 1 minute to share your review and feedback with us):`,
        `👉 ${feedbackUrl}`,
        ``,
        `શુભેચ્છાઓ સહિત (Warm Regards),`,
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

export const BookOrdersPage: React.FC = () => {
  const { role } = useAdmin();
  const roleLower = String(role || '').toLowerCase();
  const isSuperAdmin = roleLower === 'superadmin' || roleLower === 'super_admin';

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<AdminBookOrdersResponse | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [sendingWaKey, setSendingWaKey] = useState<string | null>(null);

  // WhatsApp Message Center Modal State
  const [whatsappModalOrder, setWhatsappModalOrder] = useState<BookOrder | null>(null);

  // Selected Order for Fulfillment Drawer / Modal
  const [selectedOrder, setSelectedOrder] = useState<BookOrder | null>(null);
  const [fulfillmentStatus, setFulfillmentStatus] = useState<string>('shipped');
  const [courierName, setCourierName] = useState<string>('Shree Maruti Courier');
  const [trackingNumber, setTrackingNumber] = useState<string>('');
  const [trackingUrl, setTrackingUrl] = useState<string>('');
  const [internalNotes, setInternalNotes] = useState<string>('');
  const [sendWhatsApp, setSendWhatsApp] = useState<boolean>(true);
  const [updating, setUpdating] = useState<boolean>(false);

  // Printable slip order
  const [printOrder, setPrintOrder] = useState<BookOrder | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    showToast('Copied to clipboard');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handlePrintShippingLabel = () => {
    const labelElement = document.getElementById('printable-shipping-slip');
    if (!labelElement) return;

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

    const origin = typeof window !== 'undefined' ? window.location.origin : '';

    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Shipping_Label_${printOrder?.orderId || 'Order'}</title>
          <meta charset="utf-8" />
          <base href="${origin}/" />
          <style>
            @page {
              size: 100mm 150mm;
              margin: 4mm;
            }
            @media print {
              body {
                margin: 0;
                padding: 0;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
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
              padding: 4px;
            }
          </style>
        </head>
        <body>
          ${labelElement.outerHTML}
          <script>
            function triggerPrint() {
              window.focus();
              window.print();
              setTimeout(function() {
                try {
                  window.frameElement?.parentNode?.removeChild(window.frameElement);
                } catch(e) {}
              }, 1200);
            }

            const img = document.querySelector('img');
            if (img && !img.complete) {
              img.onload = function() { setTimeout(triggerPrint, 120); };
              img.onerror = function() { setTimeout(triggerPrint, 120); };
            } else {
              setTimeout(triggerPrint, 150);
            }
          </script>
        </body>
      </html>
    `);
    doc.close();
  };

  const renderBarcode = (code: string) => {
    const bars = [
      3, 1, 2, 1, 3, 2, 1, 1, 2, 3, 1, 2, 2, 1, 3, 1, 1, 3, 2, 1, 2, 2, 1, 3,
      1, 2, 3, 1, 2, 1, 3, 2, 1, 1, 2, 3, 1, 2, 2, 1, 3, 1, 1, 3, 2, 1, 2, 2
    ];
    let curX = 4;
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <svg style={{ height: '28px', width: '135px', display: 'block' }} viewBox="0 0 160 28">
          <rect x="0" y="0" width="160" height="28" fill="#ffffff" />
          {bars.map((w, idx) => {
            const x = curX;
            curX += w + 1.2;
            return <rect key={idx} x={x} y="2" width={w} height="24" fill="#000000" />;
          })}
        </svg>
        <span style={{ fontFamily: 'monospace', fontSize: '9px', fontWeight: 900, letterSpacing: '1px', color: '#000000', marginTop: '1px' }}>
          {code}
        </span>
      </div>
    );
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
        if (
          errorMsg.includes('24 કલાક') ||
          errorMsg.includes('24 hours') ||
          errorMsg.includes('131047') ||
          errorMsg.includes('Token') ||
          errorMsg.includes('Expired')
        ) {
          setTimeout(() => {
            showToast('💡 ટીપ: સીધા મેસેજ માટે "wa.me ↗ ખોલો" બટન વાપરી શકો છો.');
          }, 2500);
        }
      }
    } catch (err: any) {
      showToast(err.message || 'WhatsApp મોકલવામાં સમસ્યા આવી.');
    } finally {
      setSendingWaKey(null);
    }
  };

  const loadOrders = useCallback(async () => {
    try {
      setLoading(true);
      const res = await bookOrdersAdminApi.getOrders({
        status: statusFilter,
        search: searchQuery,
        page,
        limit: 25
      });
      setData(res);
    } catch (err: any) {
      showToast(err.message || 'Failed to load book orders');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchQuery, page]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  // Handle courier selection change and auto-fill tracking url if possible
  const handleCourierChange = (partnerName: string) => {
    setCourierName(partnerName);
    const partner = COURIER_PARTNERS.find((p) => p.name === partnerName);
    if (partner && partner.trackingBaseUrl && trackingNumber) {
      setTrackingUrl(`${partner.trackingBaseUrl}${trackingNumber.trim()}`);
    }
  };

  // Handle tracking number typing
  const handleTrackingNumberChange = (num: string) => {
    setTrackingNumber(num);
    const partner = COURIER_PARTNERS.find((p) => p.name === courierName);
    if (partner && partner.trackingBaseUrl && num.trim()) {
      setTrackingUrl(`${partner.trackingBaseUrl}${num.trim()}`);
    }
  };

  // Open fulfillment modal for an order
  const openFulfillModal = (order: BookOrder) => {
    setSelectedOrder(order);
    setFulfillmentStatus(order.fulfillment.status === 'delivered' ? 'delivered' : 'shipped');
    setCourierName(order.fulfillment.courierName || 'Shree Maruti Courier');
    setTrackingNumber(order.fulfillment.trackingNumber || '');
    setTrackingUrl(order.fulfillment.trackingUrl || '');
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
      showToast(`Order ${selectedOrder.orderId} updated successfully`);
      setSelectedOrder(null);
      loadOrders();
    } catch (err: any) {
      showToast(err.message || 'Failed to update order fulfillment');
    } finally {
      setUpdating(false);
    }
  };

  // Export CSV
  const handleExportCsv = async () => {
    try {
      showToast('Generating courier export manifest...');
      const blob = await bookOrdersAdminApi.exportCsv(statusFilter);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `book_orders_manifest_${statusFilter}_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      showToast(err.message || 'Export failed');
    }
  };

  const stats = data?.stats || {
    totalOrders: 0,
    totalCapturedOrders: 0,
    totalRevenue: undefined,
    needsDispatch: 0,
    shipped: 0,
    delivered: 0
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-[200] px-4 py-2.5 bg-stone-900 text-white text-xs font-bold rounded-xl shadow-xl animate-in fade-in">
          {toastMessage}
        </div>
      )}

      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-rose-100 text-rose-800">
              <BookOpenIcon className="w-5 h-5" />
            </span>
            <h1 className="text-xl sm:text-2xl font-black text-stone-900">
              પુસ્તક ઓર્ડર મેનેજમેન્ટ (Book Orders)
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-stone-500 font-medium mt-1">
            'એક દૂજે કે લિયે' પુસ્તક ખરીદી, ડિલિવરી એડ્રેસ, કુરિયર ટ્રેકિંગ (AWB) અને વ્હોટ્સએપ અપડેટ્સ
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-stone-200 hover:bg-stone-50 text-stone-700 text-xs font-bold shadow-2xs transition-all cursor-pointer"
          >
            <DownloadIcon className="w-4 h-4 text-stone-600" />
            <span>Export Manifest (Excel)</span>
          </button>
        </div>
      </div>

      {/* Stats Summary Ribbon */}
      <div className={`grid grid-cols-2 ${isSuperAdmin ? 'sm:grid-cols-3 lg:grid-cols-6' : 'sm:grid-cols-2 lg:grid-cols-5'} gap-3`}>
        <div className="p-4 bg-white rounded-2xl border border-stone-200/90 shadow-2xs space-y-1">
          <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wider block">
            કુલ ચૂકવાયેલા ઓર્ડર
          </span>
          <p className="text-xl sm:text-2xl font-black text-stone-900">{stats.totalCapturedOrders}</p>
        </div>

        <div className="p-4 bg-orange-50/70 rounded-2xl border border-orange-200/80 shadow-2xs space-y-1">
          <span className="text-[11px] font-bold text-orange-800 uppercase tracking-wider block">
            પેમેન્ટ બાકી (Pending)
          </span>
          <p className="text-xl sm:text-2xl font-black text-orange-700">{stats.paymentPending || 0}</p>
        </div>

        <div className="p-4 bg-rose-50/70 rounded-2xl border border-rose-200/80 shadow-2xs space-y-1">
          <span className="text-[11px] font-bold text-rose-800 uppercase tracking-wider block">
            ડિસ્પેચ બાકી (Needs Dispatch)
          </span>
          <p className="text-xl sm:text-2xl font-black text-rose-700">{stats.needsDispatch}</p>
        </div>

        <div className="p-4 bg-amber-50/70 rounded-2xl border border-amber-200/80 shadow-2xs space-y-1">
          <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wider block">
            રવાના થયેલ (Shipped)
          </span>
          <p className="text-xl sm:text-2xl font-black text-amber-800">{stats.shipped}</p>
        </div>

        <div className="p-4 bg-emerald-50/70 rounded-2xl border border-emerald-200/80 shadow-2xs space-y-1">
          <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider block">
            ડિલિવર થયેલ (Delivered)
          </span>
          <p className="text-xl sm:text-2xl font-black text-emerald-800">{stats.delivered}</p>
        </div>

        {/* Total Income Metric: Strictly Super Admin Only */}
        {isSuperAdmin && typeof stats.totalRevenue === 'number' && (
          <div className="p-4 bg-stone-900 text-white rounded-2xl shadow-2xs space-y-1 col-span-2 sm:col-span-1">
            <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">
              કુલ પુસ્તક આવક
            </span>
            <p className="text-xl sm:text-2xl font-black text-amber-400">
              ₹{stats.totalRevenue.toLocaleString('en-IN')}
            </p>
          </div>
        )}
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="p-4 bg-white rounded-2xl border border-stone-200/90 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Status Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: 'all', label: 'બધા ઓર્ડર' },
            { id: 'payment_pending', label: 'પેમેન્ટ બાકી (Pending)' },
            { id: 'needs_dispatch', label: 'ડિસ્પેચ બાકી (Needs Dispatch)' },
            { id: 'shipped', label: 'રવાના (Shipped)' },
            { id: 'delivered', label: 'ડિલિવર થયેલ (Delivered)' }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setStatusFilter(tab.id);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-rose-700 text-white shadow-2xs'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search Field */}
        <div className="relative w-full md:w-80">
          <SearchIcon className="w-4 h-4 text-stone-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Order ID, નામ, ફોન, શહેર, AWB..."
            className="w-full pl-9 pr-3.5 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs focus:outline-none focus:border-rose-600 focus:bg-white"
          />
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-2xl border border-stone-200/90 shadow-2xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-xs font-semibold text-stone-500">
            ઓર્ડર ડેટા લોડ થઈ રહ્યો છે...
          </div>
        ) : !data || data.orders.length === 0 ? (
          <div className="p-12 text-center text-xs font-medium text-stone-500">
            કોઈ પુસ્તક ઓર્ડર મળ્યો નથી.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-stone-50 border-b border-stone-200 text-stone-600 font-bold uppercase tracking-wider">
                  <th className="py-3 px-4">Order ID &amp; તારીખ</th>
                  <th className="py-3 px-4">ગ્રાહક અને સંપર્ક</th>
                  <th className="py-3 px-4">ડિલિવરી એડ્રેસ</th>
                  <th className="py-3 px-4">રકમ &bull; પેમેન્ટ</th>
                  <th className="py-3 px-4">સ્ટેટસ &bull; કુરિયર</th>
                  <th className="py-3 px-4 text-right">ક્રિયા (Action)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {data.orders.map((order) => {
                  const addr = order.shippingAddress;
                  const formattedAddress = `${addr.addressLine1}${addr.addressLine2 ? `, ${addr.addressLine2}` : ''}${
                    addr.landmark ? ` (Near ${addr.landmark})` : ''
                  }, ${addr.city}, ${addr.state} - ${addr.pincode}`;

                  return (
                    <tr key={order._id} className="hover:bg-stone-50/70 transition-colors">
                      {/* Order ID */}
                      <td className="py-3.5 px-4 font-mono">
                        <div className="flex items-center gap-1.5 font-bold text-stone-900">
                          <span>{order.orderId}</span>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(order.orderId, order.orderId)}
                            className="text-stone-400 hover:text-stone-700"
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
                      <td className="py-3.5 px-4">
                        <span className="font-bold text-stone-900 block">{order.customerName}</span>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[11px] font-mono text-stone-600 font-medium">
                            +91 {order.phone}
                          </span>
                          <button
                            type="button"
                            onClick={() => setWhatsappModalOrder(order)}
                            className="text-emerald-600 hover:text-emerald-700 p-1 hover:bg-emerald-50 rounded cursor-pointer"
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
                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="text-stone-700 line-clamp-2 text-[11px] leading-relaxed">
                          {formattedAddress}
                        </div>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(formattedAddress, `addr_${order.orderId}`)}
                          className="text-[10px] text-rose-700 hover:underline font-bold mt-0.5 inline-flex items-center gap-1"
                        >
                          <CopyIcon className="w-3 h-3" />
                          <span>સરનામું કોપી કરો</span>
                        </button>
                      </td>

                      {/* Pricing & Payment */}
                      <td className="py-3.5 px-4">
                        <span className="font-bold text-stone-900 block">
                          ₹{order.pricing.totalAmount}
                        </span>
                        <span className="text-[10px] text-stone-500 block">
                          ({order.pricing.quantity} x પુસ્તક + ₹50 કુરિયર)
                        </span>
                        <div className="mt-1">
                          {order.payment.status === 'captured' ? (
                            <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-extrabold text-[10px] rounded-full inline-block">
                              PAID (Razorpay)
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 bg-amber-100 text-amber-800 font-bold text-[10px] rounded-full inline-block">
                              {order.payment.status}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Fulfillment & Courier */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          {order.payment.status === 'created' ? (
                            <span className="px-2 py-0.5 bg-orange-100 text-orange-800 font-extrabold text-[10px] rounded-full inline-flex items-center gap-1">
                              <span>પેમેન્ટ બાકી (Checkout Draft)</span>
                            </span>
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

                      {/* Action Buttons */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          {order.payment.status === 'created' ? (
                            <>
                              <a
                                href={buildBookWhatsAppUrl('PAYMENT_PENDING', order)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] rounded-xl transition-all shadow-2xs inline-flex items-center gap-1"
                                title="Open WhatsApp Web with payment reminder pre-filled"
                              >
                                <WhatsappIcon className="w-3.5 h-3.5" />
                                <span>wa.me ↗ પેમેન્ટ લિંક</span>
                              </a>

                              <button
                                type="button"
                                onClick={() => setWhatsappModalOrder(order)}
                                className="p-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-xl transition-colors cursor-pointer border border-emerald-200"
                                title="WhatsApp મેસેજ સેન્ટર"
                              >
                                <WhatsappIcon className="w-4 h-4" />
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => openFulfillModal(order)}
                                className="px-3 py-1.5 bg-stone-900 hover:bg-stone-800 text-white font-bold text-[11px] rounded-xl transition-all cursor-pointer shadow-2xs"
                              >
                                ડિસ્પેચ / અપડેટ
                              </button>

                              {order.fulfillment.status === 'delivered' ? (
                                <a
                                  href={buildBookWhatsAppUrl('ORDER_DELIVERED', order)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-800 font-bold text-[11px] rounded-xl transition-all border border-rose-200 inline-flex items-center gap-1"
                                  title="Send WhatsApp feedback link to reader via wa.me"
                                >
                                  <WhatsappIcon className="w-3.5 h-3.5 text-rose-600" />
                                  <span>wa.me ↗ પ્રતિભાવ</span>
                                </a>
                              ) : order.fulfillment.status === 'shipped' ? (
                                <a
                                  href={buildBookWhatsAppUrl('ORDER_DISPATCHED', order)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-800 font-bold text-[11px] rounded-xl transition-all border border-blue-200 inline-flex items-center gap-1"
                                  title="Send WhatsApp tracking link via wa.me"
                                >
                                  <WhatsappIcon className="w-3.5 h-3.5 text-blue-600" />
                                  <span>wa.me ↗ ટ્રેકિંગ</span>
                                </a>
                              ) : (
                                <a
                                  href={buildBookWhatsAppUrl('ORDER_CONFIRMED', order)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-[11px] rounded-xl transition-all border border-emerald-200 inline-flex items-center gap-1"
                                  title="Send WhatsApp order confirmation via wa.me"
                                >
                                  <WhatsappIcon className="w-3.5 h-3.5 text-emerald-600" />
                                  <span>wa.me ↗ કન્ફર્મ</span>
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

                              <button
                                type="button"
                                onClick={() => setPrintOrder(order)}
                                className="p-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl transition-colors cursor-pointer"
                                title="Print Courier Shipping Slip"
                              >
                                <PrinterIcon className="w-4 h-4" />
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
        )}
      </div>

      {/* Fulfillment / Dispatch Action Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-stone-200 overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-4 sm:p-5 border-b border-stone-200 flex items-center justify-between bg-stone-50">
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

            <form onSubmit={handleFulfillSubmit} className="p-4 sm:p-6 space-y-4 text-xs">
              {/* Status Selector */}
              <div>
                <label className="block font-bold text-stone-700 mb-1">ઓર્ડર સ્ટેટસ (Fulfillment Status)</label>
                <select
                  value={fulfillmentStatus}
                  onChange={(e) => setFulfillmentStatus(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs font-semibold focus:outline-none focus:border-rose-600"
                >
                  <option value="pending_packing">પેકિંગ બાકી (Pending Packing)</option>
                  <option value="packed">પેક થઈ ગયું (Packed &amp; Ready)</option>
                  <option value="shipped">કુરિયર રવાના (Shipped)</option>
                  <option value="delivered">ડિલિવર થયેલ (Delivered)</option>
                  <option value="cancelled">કેન્સલ (Cancelled)</option>
                </select>
              </div>

              {/* Courier Partner */}
              <div>
                <label className="block font-bold text-stone-700 mb-1">કુરિયર પાર્ટનર (Courier Service)</label>
                <select
                  value={courierName}
                  onChange={(e) => handleCourierChange(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs font-semibold focus:outline-none focus:border-rose-600"
                >
                  {COURIER_PARTNERS.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Tracking / AWB Number */}
              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  ટ્રેકિંગ નંબર / AWB / કન્સાઇનમેન્ટ નં.
                </label>
                <input
                  type="text"
                  value={trackingNumber}
                  onChange={(e) => handleTrackingNumberChange(e.target.value)}
                  placeholder="દા.ત. SMC123456789 / EP123456789IN"
                  className="w-full px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs font-mono font-bold focus:outline-none focus:border-rose-600 uppercase"
                />
              </div>

              {/* Direct Tracking Link */}
              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  કુરિયર ટ્રેકિંગ URL (ઓનલાઈન લિંક)
                </label>
                <input
                  type="url"
                  value={trackingUrl}
                  onChange={(e) => setTrackingUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs focus:outline-none focus:border-rose-600"
                />
              </div>

              {/* WhatsApp Toggle & Direct 1-Click Link */}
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
                    <span className="font-extrabold text-emerald-950 text-xs block flex items-center gap-1.5">
                      <WhatsappIcon className="w-3.5 h-3.5 text-emerald-700" />
                      <span>1-Click WhatsApp (wa.me ↗)</span>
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
                        trackingUrl: trackingUrl.trim() || `https://ekdujekeliye.com/book/track/${selectedOrder.orderId}`
                      }
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-2xs inline-flex items-center gap-1 shrink-0"
                    title="Open in WhatsApp Web with prefilled shipping details"
                  >
                    <span>wa.me ↗ ખોલો</span>
                  </a>
                </div>
              </div>

              {/* Internal Notes */}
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

              {/* Buttons */}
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
        <div className="fixed inset-0 z-[160] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-stone-200 overflow-hidden animate-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col">
            {/* Modal Header */}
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

            {/* Modal Body: 4 Message Types */}
            <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto">
              <div className="p-3 bg-amber-50 border border-amber-200/80 rounded-2xl text-[11px] text-amber-900 leading-relaxed flex items-start gap-2">
                <span className="text-base shrink-0">💡</span>
                <div>
                  <strong>ઝડપી &amp; સુરક્ષિત રીત:</strong> "wa.me ↗ ખોલો" બટન પર ક્લિક કરવાથી તમારા બ્રાઉઝર કે મોબાઈલમાં WhatsApp સીધું ઓપન થશે અને ગ્રાહકને મોકલવા માટેનો સંપૂર્ણ ગુજરાતી મેસેજ આપોઆપ તૈયાર રહેશે. (કોઈ API નિષ્ફળતા કે ૨૪ કલાકની મર્યાદા નડશે નહીં).
                </div>
              </div>

              {([
                {
                  type: 'PAYMENT_PENDING' as BookWhatsAppMessageType,
                  title: '💳 પેમેન્ટ રીમાઇન્ડર (Payment Pending)',
                  desc: 'અધૂરા ઓર્ડર માટે ચૂકવણી પૂર્ણ કરવા અને ઘરબેઠા પુસ્તક મેળવવાની પેમેન્ટ લિંક.',
                  isSent: Boolean(whatsappModalOrder.whatsapp?.paymentReminderSent),
                  sentAt: whatsappModalOrder.whatsapp?.paymentReminderSentAt
                },
                {
                  type: 'ORDER_CONFIRMED' as BookWhatsAppMessageType,
                  title: '🎉 ઓર્ડર કન્ફર્મ થયેલ (Order Confirmed)',
                  desc: 'ઓર્ડર સ્વીકારાઈ ગયો છે તેની વિગતો અને લાઈવ ઓર્ડર ટ્રેકિંગ લિંક.',
                  isSent: Boolean(whatsappModalOrder.whatsapp?.orderConfirmationSent),
                  sentAt: whatsappModalOrder.whatsapp?.orderConfirmationSentAt
                },
                {
                  type: 'ORDER_DISPATCHED' as BookWhatsAppMessageType,
                  title: '🚚 કુરિયર રવાના ટ્રેકિંગ (Order Dispatched)',
                  desc: `કુરિયર પાર્ટનર (${whatsappModalOrder.fulfillment?.courierName || 'Maruti'}), AWB નં. અને શિપમેન્ટ ટ્રેકિંગ લિંક.`,
                  isSent: Boolean(whatsappModalOrder.whatsapp?.shippingUpdateSent),
                  sentAt: whatsappModalOrder.whatsapp?.shippingUpdateSentAt
                },
                {
                  type: 'ORDER_DELIVERED' as BookWhatsAppMessageType,
                  title: '⭐ પુસ્તક પ્રતિભાવ & રિવ્યુ (Reader Feedback)',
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

                    {/* Action Buttons for this message */}
                    <div className="flex items-center gap-2 pt-1 flex-wrap">
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-2xs inline-flex items-center gap-1.5 cursor-pointer"
                        title="Open in WhatsApp Web / App with prefilled message"
                      >
                        <WhatsappIcon className="w-3.5 h-3.5" />
                        <span>wa.me ↗ ખોલો</span>
                      </a>

                      <button
                        type="button"
                        disabled={isSendingThis}
                        onClick={() => handleSendWhatsApp(whatsappModalOrder.orderId, item.type)}
                        className="px-3 py-1.5 bg-white hover:bg-stone-100 text-stone-700 font-bold text-xs rounded-xl border border-stone-300 shadow-2xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        title="Send via Cloud API"
                      >
                        <span>{isSendingThis ? 'મોકલાઈ રહ્યું છે...' : 'Cloud API થી મોકલો'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => copyToClipboard(messageText, `msg_${whatsappModalOrder.orderId}_${item.type}`)}
                        className="px-2.5 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-600 font-bold text-xs rounded-xl inline-flex items-center gap-1 cursor-pointer"
                        title="Copy text to clipboard"
                      >
                        <CopyIcon className="w-3 h-3" />
                        <span>{copiedId === `msg_${whatsappModalOrder.orderId}_${item.type}` ? 'કોપી થયું!' : 'ટેક્સ્ટ કોપી'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Modal Footer */}
            <div className="p-3.5 bg-stone-50 border-t border-stone-200 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setWhatsappModalOrder(null)}
                className="px-4 py-1.5 bg-stone-200 hover:bg-stone-300 text-stone-800 font-bold text-xs rounded-xl cursor-pointer"
              >
                બંધ કરો (Close)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Shipping Label Modal */}
      {printOrder && (
        <div className="fixed inset-0 z-[160] flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 space-y-4 shadow-2xl border border-stone-300 animate-in zoom-in-95 my-auto">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div>
                <span className="font-extrabold text-stone-900 text-sm sm:text-base block">
                  કુરિયર પાર્સલ સ્લિપ (Shipping Label)
                </span>
                <span className="text-[11px] text-stone-500 font-medium">
                  Standard Courier Parcel Manifest &bull; Order #{printOrder.orderId}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPrintOrder(null)}
                className="w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 flex items-center justify-center text-stone-500 hover:text-stone-900 cursor-pointer transition-colors"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            {/* Slip Preview Box (Targeted for isolated print and modal display) */}
            <div
              id="printable-shipping-slip"
              style={{
                width: '100%',
                maxWidth: '400px',
                margin: '0 auto',
                padding: '12px',
                backgroundColor: '#ffffff',
                color: '#000000',
                border: '2.5px solid #000000',
                fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif',
                boxSizing: 'border-box'
              }}
            >
              {/* Header: Logo, Brand Title, PREPAID badge (Guaranteed inline layout) */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderBottom: '2px solid #000000',
                  paddingBottom: '8px',
                  gap: '8px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <img
                    src={typeof window !== 'undefined' ? `${window.location.origin}/logo.png` : '/logo.png'}
                    alt="Ek Duje Ke Liye"
                    width="110"
                    height="38"
                    style={{ height: '38px', maxHeight: '38px', width: 'auto', objectFit: 'contain', display: 'block' }}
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
                  {renderBarcode(printOrder.orderId)}
                </div>
              </div>

              {/* DELIVER TO (RECIPIENT) - High Visibility */}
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

                <div style={{ fontSize: '18px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.5px', color: '#000000', lineHeight: 1.2, margin: '2px 0 4px 0' }}>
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
                    <span style={{ fontSize: '18px', fontWeight: 900, letterSpacing: '1px', textDecoration: 'underline', color: '#000000', fontFamily: 'monospace' }}>
                      {printOrder.shippingAddress.pincode}
                    </span>
                  </div>
                </div>

                {/* Contact Number Box */}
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
                    <span>📞 MOBILE:</span>
                    <span style={{ fontFamily: 'monospace', fontSize: '15px', fontWeight: 900, letterSpacing: '0.5px' }}>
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

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100">
              <button
                type="button"
                onClick={() => setPrintOrder(null)}
                className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-xs rounded-xl cursor-pointer transition-colors"
              >
                બંધ કરો
              </button>
              <button
                type="button"
                onClick={handlePrintShippingLabel}
                className="px-5 py-2.5 bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs rounded-xl flex items-center gap-2 cursor-pointer shadow-md transition-all hover:scale-[1.02] active:scale-95"
              >
                <PrinterIcon className="w-4 h-4" />
                <span>પ્રિન્ટ કરો (Print Label)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

