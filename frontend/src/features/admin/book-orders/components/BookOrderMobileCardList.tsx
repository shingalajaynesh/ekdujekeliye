'use client';

import React from 'react';
import { BookOrder } from '../../../../types/book';
import {
  CheckCircleIcon,
  CopyIcon,
  ExternalLinkIcon,
  PackageCheckIcon,
  PhoneIcon,
  PrinterIcon,
  RefreshCwIcon,
  StarIcon,
  TruckIcon,
  WhatsappIcon,
  ClockIcon
} from '../../../../components/Icons';

interface BookOrderMobileCardListProps {
  orders: BookOrder[];
  selectedOrderIds: string[];
  onToggleSelect: (orderId: string) => void;
  onCopy: (text: string, label: string) => void;
  onOpenWhatsAppModal: (order: BookOrder) => void;
  onOpenFulfillModal: (order: BookOrder) => void;
  onOpenPrintModal: (order: BookOrder) => void;
  onTogglePrintStatus: (orderIds: string[], isPrinted: boolean) => void;
  onDiscardDraft: (order: BookOrder) => void;
  getWhatsAppPaymentPendingUrl: (order: BookOrder) => string;
  getWhatsAppStatusUrl: (order: BookOrder) => string;
  canFulfill?: boolean;
}

export const BookOrderMobileCardList: React.FC<BookOrderMobileCardListProps> = ({
  orders,
  selectedOrderIds,
  onToggleSelect,
  onCopy,
  onOpenWhatsAppModal,
  onOpenFulfillModal,
  onOpenPrintModal,
  onTogglePrintStatus,
  onDiscardDraft,
  getWhatsAppPaymentPendingUrl,
  getWhatsAppStatusUrl,
  canFulfill = true
}) => {
  return (
    <div className="lg:hidden divide-y divide-stone-200/80">
      {orders.map((order) => {
        const addr = order.shippingAddress || ({} as BookOrder['shippingAddress']);
        const formattedAddress = `${addr.addressLine1 || ''}${addr.addressLine2 ? `, ${addr.addressLine2}` : ''}${
          addr.landmark ? ` (Near ${addr.landmark})` : ''
        }, ${addr.city || ''}, ${addr.state || ''} - ${addr.pincode || ''}`;

        const isPaid = order.payment?.status === 'captured';
        const isFailed = order.payment?.status === 'failed';
        const isRefunded = order.payment?.status === 'refunded';
        const isUnpaid = !isPaid && !isRefunded;
        const isSelected = selectedOrderIds.includes(order.orderId);
        const isPrinted = Boolean(order.fulfillment?.isPrinted);
        const qty = order.pricing?.quantity || 1;
        const isMultiBook = qty > 1;

        const waStatusLabel =
          order.fulfillment?.status === 'delivered'
            ? 'પ્રતિભાવ'
            : order.fulfillment?.status === 'shipped'
            ? 'ટ્રેકિંગ'
            : 'કન્ફર્મ';

        return (
          <div
            key={order._id || order.orderId}
            className={`p-3.5 sm:p-4 space-y-3 transition-colors ${
              isSelected
                ? 'bg-rose-50/60'
                : isMultiBook
                  ? 'bg-amber-50/45 border-l-4 border-l-amber-500'
                  : 'bg-white'
            }`}
          >
            {/* Top Row: Checkbox + Order ID + Payment Status + Amount */}
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5 min-w-0">
                <input
                  type="checkbox"
                  disabled={!isPaid}
                  checked={isSelected}
                  onChange={() => onToggleSelect(order.orderId)}
                  aria-label={`Select order ${order.orderId}`}
                  className="mt-0.5 w-5 h-5 rounded border-stone-300 text-rose-700 focus:ring-rose-600 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-mono text-sm font-black text-stone-900">
                      {order.orderId}
                    </span>
                    <button
                      type="button"
                      onClick={() => onCopy(order.orderId, 'Order ID કોપી થયો')}
                      className="p-1 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-100 cursor-pointer"
                      aria-label={`Copy ${order.orderId}`}
                    >
                      <CopyIcon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <span className="text-[11px] text-stone-500 font-medium block">
                    {new Date(order.createdAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric'
                    })}
                  </span>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className="font-mono font-black text-base text-stone-900 block leading-tight">
                  ₹{order.pricing?.totalAmount ?? 249}
                </span>
                {isMultiBook ? (
                  <span className="mt-0.5 inline-block px-1.5 py-0.5 bg-amber-200 text-amber-950 border border-amber-400 font-black text-[10px] rounded-md">
                    ★ {qty} પુસ્તકો (MULTI)
                  </span>
                ) : (
                  <span className="text-[10px] text-stone-500 font-medium block">
                    1 નકલ + કુરિયર
                  </span>
                )}
              </div>
            </div>

            {/* Payment & Fulfillment Status Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {isPaid ? (
                <span className="px-2.5 py-1 bg-emerald-100 text-emerald-900 font-extrabold text-[11px] rounded-full inline-flex items-center gap-1">
                  <CheckCircleIcon className="w-3.5 h-3.5 text-emerald-700" />
                  <span>PAID</span>
                </span>
              ) : isFailed ? (
                <span className="px-2.5 py-1 bg-rose-100 text-rose-900 font-extrabold text-[11px] rounded-full inline-flex items-center gap-1">
                  <ClockIcon className="w-3.5 h-3.5 text-rose-700" />
                  <span>પેમેન્ટ નિષ્ફળ (Draft)</span>
                </span>
              ) : (
                <span className="px-2.5 py-1 bg-orange-100 text-orange-900 font-extrabold text-[11px] rounded-full inline-flex items-center gap-1">
                  <ClockIcon className="w-3.5 h-3.5 text-orange-700" />
                  <span>પેમેન્ટ બાકી (Checkout Draft)</span>
                </span>
              )}

              {isPaid && (
                <>
                  {order.fulfillment?.status === 'shipped' ? (
                    <span className="px-2.5 py-1 bg-rose-100 text-rose-800 font-extrabold text-[11px] rounded-full inline-flex items-center gap-1">
                      <TruckIcon className="w-3.5 h-3.5" />
                      <span>Shipped</span>
                    </span>
                  ) : order.fulfillment?.status === 'delivered' ? (
                    <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 font-extrabold text-[11px] rounded-full inline-flex items-center gap-1">
                      <CheckCircleIcon className="w-3.5 h-3.5" />
                      <span>Delivered</span>
                    </span>
                  ) : order.fulfillment?.status === 'cancelled' ? (
                    <span className="px-2.5 py-1 bg-stone-200 text-stone-700 font-bold text-[11px] rounded-full">
                      Cancelled
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 bg-amber-100 text-amber-900 font-bold text-[11px] rounded-full inline-flex items-center gap-1">
                      <PackageCheckIcon className="w-3.5 h-3.5" />
                      <span>{order.fulfillment?.status === 'packed' ? 'Packed' : 'પેકિંગ બાકી'}</span>
                    </span>
                  )}

                  {isPrinted ? (
                    <button
                      type="button"
                      onClick={() => onTogglePrintStatus([order.orderId], false)}
                      className="px-2.5 py-1 bg-blue-50 text-blue-800 border border-blue-200 font-bold text-[11px] rounded-full inline-flex items-center gap-1 cursor-pointer"
                      title="Click to reset print status"
                    >
                      <CheckCircleIcon className="w-3 h-3" />
                      <span>પ્રિન્ટેડ</span>
                      <RefreshCwIcon className="w-2.5 h-2.5 opacity-70" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onTogglePrintStatus([order.orderId], true)}
                      className="px-2.5 py-1 bg-amber-50 text-amber-800 border border-amber-200 font-bold text-[11px] rounded-full inline-flex items-center gap-1 cursor-pointer"
                      title="Click to mark printed"
                    >
                      <PrinterIcon className="w-3 h-3" />
                      <span>પ્રિન્ટ બાકી</span>
                    </button>
                  )}
                </>
              )}
            </div>

            {/* Razorpay Payment Reference if available */}
            {(order.payment?.razorpayPaymentId || order.payment?.rawResponse?.utr) && (
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-stone-600 bg-stone-50 px-2.5 py-1.5 rounded-xl border border-stone-200/70">
                {order.payment?.razorpayPaymentId && (
                  <button
                    type="button"
                    onClick={() => onCopy(order.payment.razorpayPaymentId!, 'Razorpay Payment ID કોપી થયો')}
                    className="inline-flex items-center gap-1 hover:text-stone-900 cursor-pointer"
                  >
                    <span className="font-bold text-stone-700">{order.payment.razorpayPaymentId}</span>
                    <CopyIcon className="w-3 h-3 text-stone-400" />
                  </button>
                )}
                {order.payment?.rawResponse?.utr && (
                  <span className="text-stone-500">UTR: {order.payment.rawResponse.utr}</span>
                )}
              </div>
            )}

            {/* Customer & Contact */}
            <div className="flex items-center justify-between gap-2 bg-stone-50/80 p-2.5 rounded-xl border border-stone-200/60">
              <div className="min-w-0">
                <p className="font-bold text-sm text-stone-900 truncate">{order.customerName}</p>
                <p className="font-mono text-xs text-stone-600 font-semibold">+91 {order.phone}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <a
                  href={`tel:+91${order.phone}`}
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-white border border-stone-200 text-stone-700 hover:bg-stone-100 flex items-center justify-center"
                  aria-label={`Call ${order.customerName}`}
                >
                  <PhoneIcon className="w-4 h-4" />
                </a>
                <button
                  type="button"
                  onClick={() => onOpenWhatsAppModal(order)}
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 flex items-center justify-center cursor-pointer"
                  aria-label="WhatsApp message center"
                >
                  <WhatsappIcon className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Address */}
            <div className="text-xs text-stone-700 leading-relaxed space-y-1">
              <p className="break-words">{formattedAddress}</p>
              <button
                type="button"
                onClick={() => onCopy(formattedAddress, 'સરનામું કોપી થયું')}
                className="text-[11px] text-rose-700 font-bold inline-flex items-center gap-1 py-1 cursor-pointer"
              >
                <CopyIcon className="w-3.5 h-3.5" />
                <span>સરનામું કોપી કરો</span>
              </button>
            </div>

            {/* Courier & Tracking or Feedback */}
            {order.supersededByOrderId && isUnpaid && (
              <div className="text-[11px] font-bold text-sky-900 bg-sky-50 px-3 py-1.5 rounded-xl border border-sky-200">
                નોંધ: આ ગ્રાહકનો ઓર્ડર{' '}
                <span className="font-mono font-black">{order.supersededByOrderId}</span> પર પહેલેથી પેઇડ છે (Duplicate Draft).
              </div>
            )}

            {(order.fulfillment?.courierName || order.fulfillment?.trackingNumber) && (
              <div className="text-xs bg-stone-50 px-3 py-2 rounded-xl border border-stone-200/70 flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-stone-700">{order.fulfillment.courierName || 'Nandan Courier Limited'}</span>
                {order.fulfillment.trackingNumber && (
                  <button
                    type="button"
                    onClick={() => onCopy(order.fulfillment.trackingNumber!, 'Nandan Courier AWB નંબર કોપી થયો')}
                    className="font-mono font-bold text-stone-900 inline-flex items-center gap-1 hover:text-rose-700 cursor-pointer"
                  >
                    <span>AWB: {order.fulfillment.trackingNumber}</span>
                    <CopyIcon className="w-3 h-3 text-stone-400" />
                  </button>
                )}
              </div>
            )}

            {order.feedback?.rating && (
              <div className="flex items-center gap-1.5 text-xs text-amber-900 bg-amber-50 px-3 py-1.5 rounded-xl border border-amber-200">
                <StarIcon className="w-3.5 h-3.5 text-amber-500 fill-current shrink-0" />
                <span className="font-bold">{order.feedback.rating}/5</span>
                <span className="text-stone-700 truncate">"{order.feedback.reviewText}"</span>
              </div>
            )}

            {/* Touch-friendly Action Row */}
            {isUnpaid ? (
              <div className="grid grid-cols-2 gap-2 pt-1">
                {!order.supersededByOrderId && order.fulfillment?.status !== 'cancelled' && (
                  <a
                    href={getWhatsAppPaymentPendingUrl(order)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[42px] px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl inline-flex items-center justify-center gap-1.5"
                  >
                    <WhatsappIcon className="w-3.5 h-3.5" />
                    <span>પેમેન્ટ લિંક મોકલો</span>
                  </a>
                )}
                <a
                  href={`/book/track/${order.orderId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${order.supersededByOrderId || order.fulfillment?.status === 'cancelled' ? 'col-span-2' : ''} min-h-[42px] px-3 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-xs rounded-xl inline-flex items-center justify-center gap-1.5 border border-stone-200`}
                >
                  <ExternalLinkIcon className="w-3.5 h-3.5" />
                  <span>Pay / Track Page</span>
                </a>
                {canFulfill && order.fulfillment?.status !== 'cancelled' && (
                  <button
                    type="button"
                    onClick={() => onDiscardDraft(order)}
                    className="col-span-2 min-h-[38px] px-3 py-1.5 bg-stone-50 hover:bg-rose-50 text-stone-600 hover:text-rose-800 font-bold text-xs rounded-xl border border-stone-200 cursor-pointer"
                  >
                    ડ્રાફ્ટ રદ કરો (Archive Lead)
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                {canFulfill && (
                  <button
                    type="button"
                    onClick={() => onOpenFulfillModal(order)}
                    className="min-h-[42px] px-3 py-2 bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs rounded-xl cursor-pointer inline-flex items-center justify-center gap-1"
                  >
                    <TruckIcon className="w-3.5 h-3.5" />
                    <span>ડિસ્પેચ</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onOpenPrintModal(order)}
                  className="min-h-[42px] px-3 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-xs rounded-xl border border-stone-200 cursor-pointer inline-flex items-center justify-center gap-1"
                >
                  <PrinterIcon className="w-3.5 h-3.5" />
                  <span>સ્લિપ</span>
                </button>
                <a
                  href={getWhatsAppStatusUrl(order)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs rounded-xl border border-emerald-200 inline-flex items-center justify-center gap-1"
                >
                  <WhatsappIcon className="w-3.5 h-3.5" />
                  <span>{waStatusLabel}</span>
                </a>
                <a
                  href={`/book/track/${order.orderId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] px-3 py-2 bg-white hover:bg-stone-50 text-stone-700 font-bold text-xs rounded-xl border border-stone-200 inline-flex items-center justify-center gap-1"
                >
                  <ExternalLinkIcon className="w-3.5 h-3.5" />
                  <span>Track</span>
                </a>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
