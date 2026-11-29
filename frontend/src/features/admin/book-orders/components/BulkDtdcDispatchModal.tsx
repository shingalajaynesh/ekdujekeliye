'use client';

import React, { useEffect, useState, useRef } from 'react';
import toast from 'react-hot-toast';
import { BookOrder } from '../../../../types/book';
import { bookOrdersAdminApi } from '../../../../services/admin/bookOrdersAdminApi';
import {
  CheckCircleIcon,
  TruckIcon,
  XIcon,
  AlertTriangleIcon,
  InfoIcon
} from '../../../../components/Icons';

interface BulkDtdcDispatchModalProps {
  isOpen: boolean;
  initialOrders: BookOrder[];
  onClose: () => void;
  onDispatched: () => void;
}

export const BulkDtdcDispatchModal: React.FC<BulkDtdcDispatchModalProps> = ({
  isOpen,
  initialOrders,
  onClose,
  onDispatched
}) => {
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [orders, setOrders] = useState<BookOrder[]>([]);
  const [awbByOrderId, setAwbByOrderId] = useState<Record<string, string>>({});
  const [sendWhatsApp, setSendWhatsApp] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [pasteMode, setPasteMode] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setPasteMode(false);
    setPasteText('');
    setSendWhatsApp(true);

    const seedMap: Record<string, string> = {};
    if (initialOrders.length > 0) {
      const paidInitial = initialOrders.filter((o) => o.payment?.status === 'captured');
      paidInitial.forEach((o) => {
        if (o.fulfillment?.trackingNumber) {
          seedMap[o.orderId] = o.fulfillment.trackingNumber;
        }
      });
      setOrders(paidInitial);
      setAwbByOrderId(seedMap);
      return;
    }

    let cancelled = false;
    setLoadingOrders(true);
    bookOrdersAdminApi
      .getOrders({ status: 'needs_dispatch', page: 1, limit: 150 })
      .then((res) => {
        if (cancelled) return;
        const list = (res.orders || []).filter((o) => o.payment?.status === 'captured');
        list.forEach((o) => {
          if (o.fulfillment?.trackingNumber) {
            seedMap[o.orderId] = o.fulfillment.trackingNumber;
          }
        });
        setOrders(list);
        setAwbByOrderId(seedMap);
      })
      .catch((err) => {
        if (!cancelled) setErrorMsg(err.message || 'ડિસ્પેચ બાકી ઓર્ડર લોડ થઈ શક્યા નથી.');
      })
      .finally(() => {
        if (!cancelled) setLoadingOrders(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, initialOrders]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const readyItems = orders
    .map((o) => ({
      orderId: o.orderId,
      trackingNumber: (awbByOrderId[o.orderId] || '').trim().toUpperCase().replace(/\s+/g, '')
    }))
    .filter((item) => item.trackingNumber.length > 0);

  const handleApplyPaste = () => {
    const lines = pasteText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      toast.error('કૃપા કરીને પહેલા Order ID અને DTDC નંબર પેસ્ટ કરો.');
      return;
    }

    const nextMap = { ...awbByOrderId };
    let matchedCount = 0;
    const knownOrderIds = new Set(orders.map((o) => o.orderId));

    for (const line of lines) {
      const parts = line.split(/[\s,\t;:|]+/).filter(Boolean);
      if (parts.length < 2) continue;

      const orderPartIndex = parts.findIndex((p) => /^EDK-BK-/i.test(p));
      if (orderPartIndex === -1) continue;

      const orderId = parts[orderPartIndex].toUpperCase();
      const awbPart = parts.find((_, idx) => idx !== orderPartIndex);
      if (awbPart && knownOrderIds.has(orderId)) {
        nextMap[orderId] = awbPart.trim().toUpperCase().replace(/\s+/g, '');
        matchedCount++;
      }
    }

    setAwbByOrderId(nextMap);
    if (matchedCount > 0) {
      toast.success(`${matchedCount} ઓર્ડરમાં DTDC AWB નંબર ઉમેરાયા!`);
      setPasteMode(false);
    } else {
      toast.error('કોઈ મેચિંગ EDK-BK Order ID અને નંબર મળ્યા નથી.');
    }
  };

  const handleSubmitBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readyItems.length === 0) {
      setErrorMsg('ઓછામાં ઓછા એક ઓર્ડર માટે DTDC AWB / કન્સાઈનમેન્ટ નંબર દાખલ કરો.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await bookOrdersAdminApi.bulkFulfillOrders(
        readyItems.map((it) => ({
          orderId: it.orderId,
          trackingNumber: it.trackingNumber,
          courierName: 'DTDC',
          status: 'shipped'
        })),
        {
          courierName: 'DTDC',
          status: 'shipped',
          sendWhatsApp
        }
      );

      if (res.updatedCount > 0) {
        toast.success(`${res.updatedCount} ઓર્ડર DTDC દ્વારા ડિસ્પેચ થયા!`);
        onDispatched();
      }

      if (res.errors && res.errors.length > 0) {
        setErrorMsg(res.errors.map((er) => `${er.orderId}: ${er.error}`).join(' | '));
      } else {
        onClose();
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'બલ્ક ડિસ્પેચ સેવ કરવામાં નિષ્ફળ.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[170] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 animate-in fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="bg-white rounded-3xl max-w-2xl w-full max-h-[92dvh] shadow-2xl border border-stone-200 overflow-hidden flex flex-col animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-stone-200 flex items-center justify-between gap-3 bg-stone-50 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-800 flex items-center justify-center shrink-0">
              <TruckIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-extrabold text-stone-900 text-sm sm:text-base truncate">
                DTDC બલ્ક ડિસ્પેચ (Bulk AWB Entry)
              </h3>
              <p className="text-xs text-stone-500 font-medium truncate">
                માત્ર DTDC કન્સાઈનમેન્ટ નંબર નાખો — ટ્રેકિંગ લિંક આપોઆપ બની જશે
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white border border-stone-200 flex items-center justify-center text-stone-500 hover:text-stone-900 cursor-pointer shrink-0"
            aria-label="Close"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmitBatch} className="flex-1 overflow-y-auto touch-scroll p-4 sm:p-5 space-y-4">
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-2xl text-xs text-blue-900 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2">
              <InfoIcon className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
              <span>
                કુરિયર <strong>DTDC</strong> અને ગ્રાહક ટ્રેકિંગ લિંક આપોઆપ સેટ થાય છે. દરેક નંબર પછી <strong>Enter</strong> દબાવવાથી આગળના ઓર્ડર પર જશો.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPasteMode((v) => !v)}
              className="px-2.5 py-1.5 bg-white border border-blue-300 text-blue-900 font-bold text-[11px] rounded-xl shrink-0 cursor-pointer hover:bg-blue-100/60"
            >
              {pasteMode ? 'લિસ્ટ બંધ કરો' : 'Excel / ટેક્સ્ટ પેસ્ટ'}
            </button>
          </div>

          {pasteMode && (
            <div className="p-3.5 bg-stone-50 border border-stone-200 rounded-2xl space-y-2.5">
              <label className="block text-xs font-bold text-stone-800">
                દરેક લાઇનમાં <span className="font-mono">Order ID</span> અને <span className="font-mono">DTDC નંબર</span> પેસ્ટ કરો:
              </label>
              <textarea
                rows={4}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder={'EDK-BK-10185  46456310231346\nEDK-BK-10183  D12345678'}
                className="w-full px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs font-mono focus:outline-none focus:border-rose-600"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleApplyPaste}
                  className="px-3.5 py-1.5 bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs rounded-xl cursor-pointer"
                >
                  નંબર ભરો (Apply)
                </button>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 font-semibold flex items-start gap-2">
              <AlertTriangleIcon className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {loadingOrders ? (
            <div className="p-10 text-center text-xs text-stone-500 font-semibold space-y-2">
              <div className="w-6 h-6 border-2 border-rose-600 border-t-transparent rounded-full animate-spin mx-auto" />
              <p>ડિસ્પેચ માટે તૈયાર પેઇડ ઓર્ડર લોડ થઈ રહ્યા છે...</p>
            </div>
          ) : orders.length === 0 ? (
            <div className="p-8 text-center text-xs text-stone-500 font-medium bg-stone-50 rounded-2xl border border-stone-200">
              ડિસ્પેચ માટે કોઈ પેઇડ ઓર્ડર બાકી નથી.
            </div>
          ) : (
            <div className="divide-y divide-stone-200/80 border border-stone-200 rounded-2xl overflow-hidden">
              {orders.map((order, idx) => (
                <div
                  key={order.orderId}
                  className="p-3 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-black text-xs text-stone-900">{order.orderId}</span>
                      <span className="text-[11px] font-bold text-stone-700 truncate">{order.customerName}</span>
                    </div>
                    <p className="text-[11px] text-stone-500">
                      {order.shippingAddress?.city}, {order.shippingAddress?.pincode} &bull; {order.pricing?.quantity} નકલ
                    </p>
                  </div>
                  <div className="sm:w-64 shrink-0">
                    <input
                      ref={(el) => {
                        inputRefs.current[order.orderId] = el;
                      }}
                      type="text"
                      value={awbByOrderId[order.orderId] || ''}
                      onChange={(e) =>
                        setAwbByOrderId((prev) => ({ ...prev, [order.orderId]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const nextOrder = orders[idx + 1];
                          if (nextOrder) {
                            inputRefs.current[nextOrder.orderId]?.focus();
                          }
                        }
                      }}
                      placeholder="DTDC નંબર (AWB)"
                      className="w-full min-h-[40px] px-3 py-1.5 bg-stone-50 border border-stone-300 rounded-xl text-xs font-mono font-bold uppercase focus:outline-none focus:border-rose-600 focus:bg-white"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          <label className="flex items-center gap-2 p-3 bg-stone-50 border border-stone-200 rounded-xl cursor-pointer">
            <input
              type="checkbox"
              checked={sendWhatsApp}
              onChange={(e) => setSendWhatsApp(e.target.checked)}
              className="w-4 h-4 text-rose-600 rounded cursor-pointer"
            />
            <span className="text-xs font-semibold text-stone-800">
              દરેક ડિસ્પેચ થયેલા ગ્રાહકને આપોઆપ WhatsApp ટ્રેકિંગ મેસેજ મોકલો (Cloud API)
            </span>
          </label>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-100">
            <span className="text-xs font-bold text-stone-600">
              તૈયાર: <span className="font-mono text-rose-700">{readyItems.length}</span> / {orders.length} ઓર્ડર
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-xs rounded-xl cursor-pointer"
              >
                રદ કરો
              </button>
              <button
                type="submit"
                disabled={submitting || readyItems.length === 0}
                className="min-h-[42px] px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <CheckCircleIcon className="w-4 h-4 text-emerald-400" />
                <span>
                  {submitting ? 'સેવ થઈ રહ્યું છે...' : `DTDC ડિસ્પેચ (${readyItems.length})`}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
