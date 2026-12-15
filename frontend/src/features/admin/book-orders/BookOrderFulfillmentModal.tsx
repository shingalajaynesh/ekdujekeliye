import React from 'react';
import type { BookOrder } from '../../../types/book';
import { XIcon, WhatsappIcon } from '../../../components/Icons';
import { COURIER_PARTNERS, buildBookWhatsAppUrl } from './bookOrderShared';

export interface BookOrderFulfillmentModalProps {
  selectedOrder: BookOrder | null;
  setSelectedOrder: React.Dispatch<React.SetStateAction<BookOrder | null>>;
  handleFulfillSubmit: (e: React.FormEvent<Element>) => Promise<void>;
  fulfillmentStatus: string;
  setFulfillmentStatus: React.Dispatch<React.SetStateAction<string>>;
  courierName: string;
  handleCourierChange: (partnerName: string) => void;
  trackingNumber: string;
  handleTrackingNumberChange: (num: string) => void;
  trackingUrl: string;
  setTrackingUrl: React.Dispatch<React.SetStateAction<string>>;
  sendWhatsApp: boolean;
  setSendWhatsApp: React.Dispatch<React.SetStateAction<boolean>>;
  internalNotes: string;
  setInternalNotes: React.Dispatch<React.SetStateAction<string>>;
  updating: boolean;
}

export function BookOrderFulfillmentModal({ selectedOrder, setSelectedOrder, handleFulfillSubmit, fulfillmentStatus, setFulfillmentStatus, courierName, handleCourierChange, trackingNumber, handleTrackingNumberChange, trackingUrl, setTrackingUrl, sendWhatsApp, setSendWhatsApp, internalNotes, setInternalNotes, updating }: BookOrderFulfillmentModalProps) {
  return (
    <>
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
              {(selectedOrder.pricing?.quantity || 1) > 1 && (
                <div className="p-2.5 bg-amber-100 border border-amber-400 rounded-xl text-amber-950 font-extrabold flex items-center justify-between gap-2">
                  <span>&#9888; ધ્યાન આપો: આ ઓર્ડરમાં {selectedOrder.pricing?.quantity} પુસ્તકો છે (પેકિંગ તપાસો)</span>
                  <span className="px-2 py-0.5 bg-amber-950 text-amber-50 rounded font-mono text-[11px] shrink-0">
                    PACK {selectedOrder.pricing?.quantity}
                  </span>
                </div>
              )}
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
                  {courierName && !COURIER_PARTNERS.some((cp) => cp.name === courierName) && (
                    <option value={courierName}>{courierName} (Historical)</option>
                  )}
                </select>
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  Nandan Courier કન્સાઈનમેન્ટ / AWB નંબર
                </label>
                <input
                  type="text"
                  autoFocus
                  value={trackingNumber}
                  onChange={(e) => handleTrackingNumberChange(e.target.value)}
                  placeholder="દા.ત. 3889262044241"
                  className="w-full min-h-[44px] px-3 py-2 bg-white border border-stone-300 rounded-xl text-sm font-mono font-bold focus:outline-none focus:border-rose-600 uppercase"
                />
                {courierName.toUpperCase().includes('NANDAN') && (
                  <p className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-2.5 py-1.5 mt-1.5 font-medium">
                    ફક્ત Nandan Courier કન્સાઈનમેન્ટ નંબર દાખલ કરો — ટ્રેકિંગ લિંક આપોઆપ ગ્રાહકના ટ્રેકિંગ પેજ અને WhatsApp પર જોડાઈ જશે.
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
                  placeholder="https://shreenandancourier.com/"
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
                    {(fulfillmentStatus === 'delivered'
                      ? selectedOrder.whatsapp?.deliveryFeedbackSent
                      : selectedOrder.whatsapp?.shippingUpdateSent)
                      ? 'પહેલેથી WhatsApp મોકલાયેલ છે — સાચવતી વખતે ફરી મોકલો (Resend Cloud API)'
                      : 'સાચવતી વખતે આપોઆપ WhatsApp મેસેજ રવાના કરો (Cloud API)'}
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
    </>
  );
}
