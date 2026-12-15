import React from 'react';
import type { BookOrder } from '../../../types/book';
import { XIcon, RefreshCwIcon, PrinterIcon } from '../../../components/Icons';
import { buildBarcodeSvgString, buildSlipsPrintDocument } from './bookOrderPrintDocument';
import { OFFICIAL_HELPLINE } from '@/constants/helpline';
import { bookOrdersAdminApi } from '../../../services/admin/bookOrdersAdminApi';

export interface BookOrderPrintSlipModalProps {
  printOrder: BookOrder | null;
  setPrintOrder: React.Dispatch<React.SetStateAction<BookOrder | null>>;
  handleTogglePrintStatus: (orderIds: string[], isPrinted: boolean) => Promise<void>;
  printHtmlViaIframe: (htmlContent: string) => void;
  showToast: (msg: string, type?: "info" | "success" | "error") => void;
  loadOrders: ({ silent }?: { silent?: boolean | undefined; }) => Promise<void>;
}

export function BookOrderPrintSlipModal({ printOrder, setPrintOrder, handleTogglePrintStatus, printHtmlViaIframe, showToast, loadOrders }: BookOrderPrintSlipModalProps) {
  return (
    <>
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

            {(printOrder.pricing?.quantity || 1) > 1 && (
              <div className="p-2.5 bg-amber-100 border border-amber-400 rounded-xl text-amber-950 text-xs font-extrabold flex items-center justify-between gap-2">
                <span>&#9888; ધ્યાન આપો: આ ઓર્ડરમાં {printOrder.pricing?.quantity} પુસ્તકો છે (Multi-Book Order)!</span>
                <span className="px-2 py-0.5 bg-amber-950 text-amber-50 rounded font-mono text-[11px] shrink-0">
                  PACK {printOrder.pricing?.quantity}
                </span>
              </div>
            )}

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
                  {(printOrder.pricing?.quantity || 1) > 1 ? (
                    <div style={{ display: 'inline-block', backgroundColor: '#000000', color: '#ffffff', padding: '2px 6px', fontSize: '10px', fontWeight: 900, letterSpacing: '0.5px', border: '1.5px solid #000000', borderRadius: '3px', marginTop: '4px' }}>
                      &#9733; MULTI-BOOK: {printOrder.pricing?.quantity} BOOKS
                    </div>
                  ) : (
                    <div style={{ display: 'inline-block', backgroundColor: '#ffffff', color: '#000000', padding: '1px 5px', fontSize: '8.5px', fontWeight: 800, border: '1px solid #000000', borderRadius: '3px', marginTop: '4px' }}>
                      QTY: 1 BOOK
                    </div>
                  )}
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
                  Mobile / Helpline: <span style={{ fontFamily: 'monospace', fontWeight: 900 }}>{OFFICIAL_HELPLINE.display}</span>
                </div>
              </div>

              {/* Package Footer */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: (printOrder.pricing?.quantity || 1) > 1 ? '4px 8px' : '5px 0 0 0',
                  borderRadius: '3px',
                  backgroundColor: (printOrder.pricing?.quantity || 1) > 1 ? '#000000' : 'transparent',
                  fontSize: (printOrder.pricing?.quantity || 1) > 1 ? '11px' : '10px',
                  color: (printOrder.pricing?.quantity || 1) > 1 ? '#ffffff' : '#444444',
                  fontWeight: (printOrder.pricing?.quantity || 1) > 1 ? 900 : 600
                }}
              >
                <span>
                  {(printOrder.pricing?.quantity || 1) > 1
                    ? `PACK ${printOrder.pricing?.quantity} BOOKS ('Ek Duje Ke Liye')`
                    : "Contents: 1x Book ('Ek Duje Ke Liye')"}
                </span>
                <span>Type: Printed Book &bull; ~{(printOrder.pricing?.quantity || 1) * 300}g</span>
              </div>
            </div>

            {/* Print Action for Single 4x6 Shipping Label */}
            <div className="space-y-2 pt-2 border-t border-stone-100">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-stone-700">
                  લેબલ સાઇઝ: 4 &times; 6 ઇંચ (101.6 &times; 152.4 mm)
                </span>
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

                <button
                  type="button"
                  onClick={() => {
                    const origin = typeof window !== 'undefined' ? window.location.origin : '';
                    const html = buildSlipsPrintDocument([printOrder], '4x6', origin);
                    printHtmlViaIframe(html);
                    bookOrdersAdminApi.updatePrintStatus([printOrder.orderId], true)
                      .then(() => {
                        showToast(`Order ${printOrder.orderId} પ્રિન્ટેડ માર્ક થયો.`, 'success');
                        loadOrders({ silent: true });
                      })
                      .catch((err) => showToast(err?.message || 'Print status update failed', 'error'));
                  }}
                  className="px-4 py-2 bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer transition-all inline-flex items-center gap-1.5"
                  title="Print standard 4x6 inch (101.6 x 152.4 mm) shipping label"
                >
                  <PrinterIcon className="w-3.5 h-3.5" />
                  <span>4&times;6 લેબલ પ્રિન્ટ / PDF</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
