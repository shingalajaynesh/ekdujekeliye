import React from 'react';
import type { AdminBookOrdersResponse } from '../../../services/admin/bookOrdersAdminApi';
import type { BookOrder } from '../../../types/book';
import { CopyIcon, WhatsappIcon, PhoneIcon, TruckIcon, CheckCircleIcon, PackageCheckIcon, StarIcon, RefreshCwIcon, PrinterIcon, ExternalLinkIcon } from '../../../components/Icons';
import { buildBookWhatsAppUrl } from './bookOrderShared';
import { auditApi } from '../../../services/admin/auditApi';

export interface BookOrdersDesktopTableProps {
  isAllPageSelected: boolean;
  handleSelectAllOnPage: () => void;
  sortBy: "createdAt" | "orderId" | "customerName" | "city" | "amount" | "status" | "print";
  sortOrder: "asc" | "desc";
  handleSortToggle: (field: "createdAt" | "orderId" | "customerName" | "city" | "amount" | "status" | "print") => void;
  data: AdminBookOrdersResponse;
  selectedOrderIds: string[];
  handleToggleSelectOrder: (orderId: string) => void;
  copyToClipboard: (text: string, id: string, customToast?: string | undefined) => Promise<void>;
  setWhatsappModalOrder: React.Dispatch<React.SetStateAction<BookOrder | null>>;
  handleTogglePrintStatus: (orderIds: string[], isPrinted: boolean) => Promise<void>;
  canFulfillOrders: boolean;
  handleDiscardDraft: (order: BookOrder) => Promise<void>;
  openFulfillModal: (order: BookOrder) => void;
  setPrintOrder: React.Dispatch<React.SetStateAction<BookOrder | null>>;
}

export function BookOrdersDesktopTable({ isAllPageSelected, handleSelectAllOnPage, sortBy, sortOrder, handleSortToggle, data, selectedOrderIds, handleToggleSelectOrder, copyToClipboard, setWhatsappModalOrder, handleTogglePrintStatus, canFulfillOrders, handleDiscardDraft, openFulfillModal, setPrintOrder }: BookOrdersDesktopTableProps) {
  return (
    <>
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
                    <th className="py-3 px-3" aria-sort={sortBy === 'orderId' || sortBy === 'createdAt' ? (sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'}>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSortToggle('orderId')}
                          className={`inline-flex items-center gap-1 font-bold uppercase tracking-wider cursor-pointer transition-colors ${sortBy === 'orderId' ? 'text-rose-800' : 'hover:text-stone-900'}`}
                          title="Order ID મુજબ A-Z / Z-A ક્રમમાં ગોઠવો"
                        >
                          <span>Order ID</span>
                          <span className="text-[10px] font-mono">{sortBy === 'orderId' ? (sortOrder === 'asc' ? 'A→Z ▲' : 'Z→A ▼') : '⇅'}</span>
                        </button>
                        <span className="text-stone-300">/</span>
                        <button
                          type="button"
                          onClick={() => handleSortToggle('createdAt')}
                          className={`inline-flex items-center gap-1 font-bold uppercase tracking-wider cursor-pointer transition-colors ${sortBy === 'createdAt' ? 'text-rose-800' : 'hover:text-stone-900'}`}
                          title="તારીખ મુજબ નવું/જૂનું ગોઠવો"
                        >
                          <span>તારીખ</span>
                          <span className="text-[10px] font-mono">{sortBy === 'createdAt' ? (sortOrder === 'asc' ? '▲' : '▼') : '⇅'}</span>
                        </button>
                      </div>
                    </th>
                    <th className="py-3 px-3" aria-sort={sortBy === 'customerName' ? (sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'}>
                      <button
                        type="button"
                        onClick={() => handleSortToggle('customerName')}
                        className={`inline-flex items-center gap-1 font-bold uppercase tracking-wider cursor-pointer transition-colors ${sortBy === 'customerName' ? 'text-rose-800' : 'hover:text-stone-900'}`}
                        title="ગ્રાહકના નામ મુજબ A→Z / Z→A ગોઠવો"
                      >
                        <span>ગ્રાહક અને સંપર્ક</span>
                        <span className="text-[10px] font-mono px-1 py-0.5 rounded bg-stone-200/70">
                          {sortBy === 'customerName' ? (sortOrder === 'asc' ? 'A→Z ▲' : 'Z→A ▼') : 'A-Z ⇅'}
                        </span>
                      </button>
                    </th>
                    <th className="py-3 px-3" aria-sort={sortBy === 'city' ? (sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'}>
                      <button
                        type="button"
                        onClick={() => handleSortToggle('city')}
                        className={`inline-flex items-center gap-1 font-bold uppercase tracking-wider cursor-pointer transition-colors ${sortBy === 'city' ? 'text-rose-800' : 'hover:text-stone-900'}`}
                        title="શહેર મુજબ A→Z / Z→A ગોઠવો"
                      >
                        <span>ડિલિવરી એડ્રેસ</span>
                        <span className="text-[10px] font-mono px-1 py-0.5 rounded bg-stone-200/70">
                          {sortBy === 'city' ? (sortOrder === 'asc' ? 'A→Z ▲' : 'Z→A ▼') : 'A-Z ⇅'}
                        </span>
                      </button>
                    </th>
                    <th className="py-3 px-3" aria-sort={sortBy === 'amount' ? (sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'}>
                      <button
                        type="button"
                        onClick={() => handleSortToggle('amount')}
                        className={`inline-flex items-center gap-1 font-bold uppercase tracking-wider cursor-pointer transition-colors ${sortBy === 'amount' ? 'text-rose-800' : 'hover:text-stone-900'}`}
                        title="રકમ / વધુ પુસ્તકો (2+ Books) મુજબ ગોઠવો"
                      >
                        <span>રકમ &bull; પેમેન્ટ</span>
                        <span className="text-[10px] font-mono px-1 py-0.5 rounded bg-stone-200/70">
                          {sortBy === 'amount' ? (sortOrder === 'desc' ? 'વધુ ↓' : 'ઓછું ↑') : '⇅'}
                        </span>
                      </button>
                    </th>
                    <th className="py-3 px-3" aria-sort={sortBy === 'status' ? (sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'}>
                      <button
                        type="button"
                        onClick={() => handleSortToggle('status')}
                        className={`inline-flex items-center gap-1 font-bold uppercase tracking-wider cursor-pointer transition-colors ${sortBy === 'status' ? 'text-rose-800' : 'hover:text-stone-900'}`}
                        title="સ્ટેટસ મુજબ A→Z / Z→A ગોઠવો"
                      >
                        <span>સ્ટેટસ &bull; કુરિયર</span>
                        <span className="text-[10px] font-mono px-1 py-0.5 rounded bg-stone-200/70">
                          {sortBy === 'status' ? (sortOrder === 'asc' ? 'A→Z ▲' : 'Z→A ▼') : '⇅'}
                        </span>
                      </button>
                    </th>
                    <th className="py-3 px-3" aria-sort={sortBy === 'print' ? (sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'}>
                      <button
                        type="button"
                        onClick={() => handleSortToggle('print')}
                        className={`inline-flex items-center gap-1 font-bold uppercase tracking-wider cursor-pointer transition-colors ${sortBy === 'print' ? 'text-rose-800' : 'hover:text-stone-900'}`}
                        title="પ્રિન્ટ સ્ટેટસ મુજબ ગોઠવો"
                      >
                        <span>પ્રિન્ટ સ્ટેટસ</span>
                        <span className="text-[10px] font-mono px-1 py-0.5 rounded bg-stone-200/70">
                          {sortBy === 'print' ? (sortOrder === 'asc' ? 'બાકી ▲' : 'પ્રિન્ટેડ ▼') : '⇅'}
                        </span>
                      </button>
                    </th>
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
                    const qty = order.pricing?.quantity || 1;
                    const isMultiBook = qty > 1;

                    return (
                      <tr
                        key={order._id}
                        className={`transition-colors ${
                          isSelected
                            ? 'bg-rose-50/50 hover:bg-rose-50/70'
                            : isMultiBook
                              ? 'bg-amber-50/55 hover:bg-amber-50/80'
                              : 'hover:bg-stone-50/70'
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
                          {isMultiBook && (
                            <span className="mt-1 inline-flex items-center px-1.5 py-0.5 rounded bg-amber-200 text-amber-950 border border-amber-400 text-[10px] font-black">
                              &#9733; {qty} BOOKS
                            </span>
                          )}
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
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-stone-900">
                              ₹{order.pricing.totalAmount}
                            </span>
                            {isMultiBook && (
                              <span className="px-1.5 py-0.5 bg-amber-200 text-amber-950 border border-amber-400 font-black text-[10px] rounded-md uppercase tracking-wide">
                                ★ {qty} પુસ્તકો (MULTI)
                              </span>
                            )}
                          </div>
                          <span className={`text-[10px] block ${isMultiBook ? 'text-amber-900 font-extrabold' : 'text-stone-500'}`}>
                            ({qty} x પુસ્તક + ₹{order.pricing?.shippingFee ?? 50} કુરિયર)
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
                                  title="Print 4x6 Shipping Label"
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
    </>
  );
}
