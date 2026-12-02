'use client';

import React, { useEffect, useState, useRef } from 'react';
import JSZip from 'jszip';
import toast from 'react-hot-toast';
import { BookOrder } from '../../../../types/book';
import {
  bookOrdersAdminApi,
  CourierManifestAmbiguousItem,
  CourierManifestMatchItem,
  CourierManifestUnmatchedItem,
  MatchCourierManifestResponse
} from '../../../../services/admin/bookOrdersAdminApi';
import {
  CheckCircleIcon,
  TruckIcon,
  XIcon,
  AlertTriangleIcon,
  InfoIcon,
  UploadIcon,
  FileTextIcon
} from '../../../../components/Icons';

const NANDAN_COURIER_NAME = 'Nandan Courier Limited';

interface ParsedManifestRow {
  rowNo: string;
  receiverName: string;
  centerCity: string;
  refNo: string;
  trackingNumber: string;
}

function normalizeNandanConNo(raw: string): string {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/\s+(?:DX|NDX|PC)$/i, '')
    .replace(/\s+/g, '');
}

function getDirectElementsByLocalName(parent: Element, localName: string): Element[] {
  const out: Element[] = [];
  for (let i = 0; i < parent.children.length; i++) {
    const child = parent.children[i];
    if (child.localName === localName) {
      out.push(child);
    }
  }
  return out;
}

function extractCellText(tc: Element): string {
  const textNodes = tc.getElementsByTagName('*');
  let buf = '';
  for (let i = 0; i < textNodes.length; i++) {
    const el = textNodes[i];
    if (el.localName === 't' && el.textContent) {
      buf += el.textContent;
    }
  }
  return buf.replace(/\s+/g, ' ').trim();
}

/**
 * Parse Shree Nandan Courier Limited Word (.docx) manifest tables in browser.
 * Supports multi-table Account Detail Reports (both 8-col Table 0 with leading blank cell and 7-col subsequent tables).
 */
async function parseNandanDocxManifest(file: File): Promise<ParsedManifestRow[]> {
  const arrayBuffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(arrayBuffer);
  const documentXmlFile = zip.file('word/document.xml');
  if (!documentXmlFile) {
    throw new Error('અમાન્ય Word (.docx) ફાઇલ: word/document.xml મળ્યું નથી.');
  }

  const xmlText = await documentXmlFile.async('string');
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlText, 'application/xml');
  if (xmlDoc.getElementsByTagName('parsererror').length > 0) {
    throw new Error('Word ફાઇલ XML વાંચવામાં નિષ્ફળ.');
  }

  const allTables = Array.from(xmlDoc.getElementsByTagName('*')).filter((el) => el.localName === 'tbl');
  const rows: ParsedManifestRow[] = [];

  for (const tbl of allTables) {
    const trList = getDirectElementsByLocalName(tbl, 'tr');
    let colIdx = { no: -1, receiver: -1, center: -1, refNo: -1, conNo: -1 };

    for (const tr of trList) {
      const cells = getDirectElementsByLocalName(tr, 'tc').map(extractCellText);
      if (cells.length === 0 || cells.every((c) => !c)) continue;

      const lowerCells = cells.map((c) => c.toLowerCase());
      const receiverHeaderIdx = lowerCells.findIndex((c) => c === 'receiver' || c.includes('receiver'));
      const conHeaderIdx = lowerCells.findIndex(
        (c) => c === 'con. no.' || c.includes('con. no') || c.includes('tracking') || c.includes('awb')
      );

      if (receiverHeaderIdx !== -1 && conHeaderIdx !== -1) {
        colIdx = {
          no: lowerCells.findIndex((c) => c === 'no.' || c === 'sr' || c === 'sr.'),
          receiver: receiverHeaderIdx,
          center: lowerCells.findIndex((c) => c === 'center' || c.includes('city') || c.includes('dest')),
          refNo: lowerCells.findIndex((c) => c.includes('ref.no') || c.includes('remarks') || c.includes('order')),
          conNo: conHeaderIdx
        };
        continue;
      }

      // Fallback to known Nandan Courier column offsets when header row wasn't explicit
      let rIdx = colIdx.receiver;
      let cIdx = colIdx.center;
      let refIdx = colIdx.refNo;
      let tIdx = colIdx.conNo;
      let nIdx = colIdx.no;

      if (rIdx === -1 || tIdx === -1) {
        if (cells.length >= 8 && !cells[0] && /^\d+$/.test(cells[1])) {
          nIdx = 1;
          rIdx = 2;
          cIdx = 3;
          refIdx = 4;
          tIdx = 5;
        } else if (cells.length >= 7 && /^\d+$/.test(cells[0])) {
          nIdx = 0;
          rIdx = 1;
          cIdx = 2;
          refIdx = 3;
          tIdx = 4;
        } else {
          continue;
        }
      }

      const rowNo = nIdx >= 0 ? cells[nIdx] || '' : '';
      const receiverName = cells[rIdx] || '';
      const centerCity = cIdx >= 0 ? cells[cIdx] || '' : '';
      const refNo = refIdx >= 0 ? cells[refIdx] || '' : '';
      const trackingNumber = normalizeNandanConNo(cells[tIdx] || '');

      if (!receiverName || !trackingNumber || !/\d{5,}/.test(trackingNumber)) {
        continue;
      }
      if (/^account name\s*:/i.test(receiverName) || /^date\s*:/i.test(receiverName)) {
        continue;
      }

      rows.push({
        rowNo,
        receiverName,
        centerCity,
        refNo,
        trackingNumber
      });
    }
  }

  return rows;
}

interface BulkNandanDispatchModalProps {
  isOpen: boolean;
  initialOrders: BookOrder[];
  onClose: () => void;
  onDispatched: () => void;
}

export const BulkNandanDispatchModal: React.FC<BulkNandanDispatchModalProps> = ({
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

  // Word (.docx) manifest upload & match state
  const [uploadingDocx, setUploadingDocx] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [manifestResult, setManifestResult] = useState<MatchCourierManifestResponse | null>(null);
  const [matchedMetaByOrderId, setMatchedMetaByOrderId] = useState<Record<string, CourierManifestMatchItem>>({});

  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setPasteMode(false);
    setPasteText('');
    setSendWhatsApp(true);
    setUploadedFileName(null);
    setManifestResult(null);
    setMatchedMetaByOrderId({});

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
      trackingNumber: normalizeNandanConNo(awbByOrderId[o.orderId] || '')
    }))
    .filter((item) => item.trackingNumber.length > 0);

  const handleDocxUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.docx')) {
      toast.error('કૃપા કરીને Nandan Courier ની .docx (Word) ફાઇલ પસંદ કરો.');
      return;
    }

    setUploadingDocx(true);
    setErrorMsg(null);

    try {
      const parsedRows = await parseNandanDocxManifest(file);
      if (parsedRows.length === 0) {
        throw new Error('આ Word ફાઇલમાં Nandan Courier ના કોઈ નામ અને ટ્રેકિંગ નંબર મળ્યા નથી.');
      }

      const res = await bookOrdersAdminApi.matchCourierManifest(parsedRows);
      setUploadedFileName(file.name);
      setManifestResult(res);

      // Merge matched orders into current list & auto-populate tracking numbers
      const nextAwbMap = { ...awbByOrderId };
      const nextMetaMap: Record<string, CourierManifestMatchItem> = { ...matchedMetaByOrderId };
      const existingOrderIds = new Set(orders.map((o) => o.orderId));
      const extraMatchedOrders: BookOrder[] = [];

      for (const m of res.matched || []) {
        nextAwbMap[m.orderId] = m.trackingNumber;
        nextMetaMap[m.orderId] = m;

        if (!existingOrderIds.has(m.orderId)) {
          existingOrderIds.add(m.orderId);
          extraMatchedOrders.push({
            _id: m.orderId,
            orderId: m.orderId,
            customerName: m.customerName,
            phone: m.phone,
            shippingAddress: {
              addressLine1: '',
              city: m.city,
              state: '',
              pincode: m.pincode
            },
            pricing: {
              quantity: 1,
              unitPrice: 199,
              bookSubtotal: 199,
              shippingFee: 50,
              totalAmount: 249,
              currency: 'INR'
            },
            payment: {
              provider: 'razorpay',
              status: 'captured'
            },
            fulfillment: {
              status: (m.currentStatus as BookOrder['fulfillment']['status']) || 'pending_packing',
              courierName: NANDAN_COURIER_NAME,
              trackingNumber: m.trackingNumber
            },
            createdAt: '',
            updatedAt: ''
          });
        }
      }

      if (extraMatchedOrders.length > 0) {
        setOrders((prev) => [...extraMatchedOrders, ...prev]);
      }
      setAwbByOrderId(nextAwbMap);
      setMatchedMetaByOrderId(nextMetaMap);

      toast.success(
        `${parsedRows.length} માંથી ${res.summary.matchedCount} ઓર્ડર આપોઆપ મેચ થયા!`
      );
    } catch (err: any) {
      const msg = err?.message || 'Word (.docx) ફાઇલ પ્રોસેસ કરવામાં સમસ્યા આવી.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setUploadingDocx(false);
    }
  };

  const handleResolveAmbiguous = (amb: CourierManifestAmbiguousItem, selectedOrderId: string) => {
    if (!selectedOrderId) return;
    const cand = amb.candidates.find((c) => c.orderId === selectedOrderId);
    if (!cand) return;

    setAwbByOrderId((prev) => ({ ...prev, [cand.orderId]: amb.trackingNumber }));
    setMatchedMetaByOrderId((prev) => ({
      ...prev,
      [cand.orderId]: {
        rowNo: amb.rowNo,
        manifestName: amb.manifestName,
        manifestCenter: amb.manifestCenter,
        trackingNumber: amb.trackingNumber,
        orderId: cand.orderId,
        customerName: cand.customerName,
        phone: cand.phone,
        city: cand.city,
        pincode: cand.pincode,
        currentStatus: cand.currentStatus,
        existingTrackingNumber: cand.existingTrackingNumber,
        matchType: 'partial'
      }
    }));

    setOrders((prev) => {
      if (prev.some((o) => o.orderId === cand.orderId)) return prev;
      return [
        {
          _id: cand.orderId,
          orderId: cand.orderId,
          customerName: cand.customerName,
          phone: cand.phone,
          shippingAddress: {
            addressLine1: '',
            city: cand.city,
            state: '',
            pincode: cand.pincode
          },
          pricing: {
            quantity: 1,
            unitPrice: 199,
            bookSubtotal: 199,
            shippingFee: 50,
            totalAmount: 249,
            currency: 'INR'
          },
          payment: { provider: 'razorpay', status: 'captured' },
          fulfillment: {
            status: (cand.currentStatus as BookOrder['fulfillment']['status']) || 'pending_packing',
            courierName: NANDAN_COURIER_NAME,
            trackingNumber: amb.trackingNumber
          },
          createdAt: '',
          updatedAt: ''
        },
        ...prev
      ];
    });

    toast.success(`${amb.manifestName} → ${cand.orderId} મેચ સેટ થયો`);
  };

  const handleApplyPaste = () => {
    const lines = pasteText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      toast.error('કૃપા કરીને પહેલા Order ID અને Nandan Courier નંબર પેસ્ટ કરો.');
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
      const awbPart = parts
        .filter((_, idx) => idx !== orderPartIndex)
        .join(' ');
      const cleanAwb = normalizeNandanConNo(awbPart);
      if (cleanAwb && knownOrderIds.has(orderId)) {
        nextMap[orderId] = cleanAwb;
        matchedCount++;
      }
    }

    setAwbByOrderId(nextMap);
    if (matchedCount > 0) {
      toast.success(`${matchedCount} ઓર્ડરમાં Nandan Courier AWB નંબર ઉમેરાયા!`);
      setPasteMode(false);
    } else {
      toast.error('કોઈ મેચિંગ EDK-BK Order ID અને નંબર મળ્યા નથી.');
    }
  };

  const handleSubmitBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readyItems.length === 0) {
      setErrorMsg('ઓછામાં ઓછા એક ઓર્ડર માટે Nandan Courier કન્સાઈનમેન્ટ નંબર દાખલ કરો.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await bookOrdersAdminApi.bulkFulfillOrders(
        readyItems.map((it) => ({
          orderId: it.orderId,
          trackingNumber: it.trackingNumber,
          courierName: NANDAN_COURIER_NAME,
          status: 'shipped'
        })),
        {
          courierName: NANDAN_COURIER_NAME,
          status: 'shipped',
          sendWhatsApp
        }
      );

      if (res.updatedCount > 0) {
        const wa = res.whatsappSummary;
        if (sendWhatsApp && wa && wa.attempted > 0) {
          toast.success(
            `${res.updatedCount} ઓર્ડર ડિસ્પેચ થયા (WhatsApp મોકલેલ: ${wa.sent}/${wa.attempted})`
          );
        } else {
          toast.success(`${res.updatedCount} ઓર્ડર Nandan Courier દ્વારા ડિસ્પેચ થયા!`);
        }
        onDispatched();
      }

      const combinedErrors: string[] = [
        ...(res.errors || []).map((er) => `${er.orderId}: ${er.error}`),
        ...(res.whatsappSummary?.errors || []).map((we) => `${we.orderId} WhatsApp: ${we.error}`)
      ];
      if (combinedErrors.length > 0) {
        setErrorMsg(combinedErrors.slice(0, 5).join(' | '));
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
                Nandan Courier Limited બલ્ક ડિસ્પેચ
              </h3>
              <p className="text-xs text-stone-500 font-medium truncate">
                Word (.docx) અપલોડ કરો અથવા ટ્રેકિંગ નંબર નાખો — નામ, નંબર અને WhatsApp આપોઆપ જશે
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
          {/* Word (.docx) Upload Bar */}
          <div className="p-3.5 bg-rose-50/80 border border-rose-200 rounded-2xl space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-start gap-2.5">
                <FileTextIcon className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                <div className="text-xs">
                  <span className="font-extrabold text-rose-950 block">
                    Nandan Courier Word (.docx) અપલોડ કરો
                  </span>
                  <span className="text-[11px] text-rose-900/80 block">
                    Word ફાઇલમાંથી Receiver નામ અને Con. No. વાંચીને ગ્રાહક ઓર્ડર + મોબાઇલ નંબર આપોઆપ મેચ થશે.
                  </span>
                </div>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={handleDocxUpload}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingDocx}
                onClick={() => fileInputRef.current?.click()}
                className="px-3.5 py-2 bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer inline-flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50"
              >
                <UploadIcon className="w-3.5 h-3.5" />
                <span>{uploadingDocx ? 'વાંચી રહ્યું છે...' : 'Word (.docx) અપલોડ'}</span>
              </button>
            </div>

            {manifestResult && (
              <div className="p-2.5 bg-white border border-rose-200/80 rounded-xl text-[11px] flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-stone-700 truncate">
                  ફાઇલ: {uploadedFileName}
                </span>
                <div className="flex items-center gap-2 font-mono font-bold">
                  <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                    મેચ: {manifestResult.summary.matchedCount}
                  </span>
                  {manifestResult.summary.ambiguousCount > 0 && (
                    <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                      સંભવિત: {manifestResult.summary.ambiguousCount}
                    </span>
                  )}
                  {manifestResult.summary.unmatchedCount > 0 && (
                    <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-200">
                      ન મળેલ: {manifestResult.summary.unmatchedCount}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Info & Manual Paste Bar */}
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-2xl text-xs text-blue-900 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2">
              <InfoIcon className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
              <span>
                કુરિયર <strong>{NANDAN_COURIER_NAME}</strong> અને ટ્રેકિંગ લિંક આપોઆપ સેટ થાય છે. દરેક નંબર પછી <strong>Enter</strong> દબાવવાથી આગળના ઓર્ડર પર જશો.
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
                દરેક લાઇનમાં <span className="font-mono">Order ID</span> અને <span className="font-mono">Nandan Courier નંબર</span> પેસ્ટ કરો:
              </label>
              <textarea
                rows={4}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder={'EDK-BK-10185  3889262044241\nEDK-BK-10183  3889262044242'}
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

          {/* Ambiguous Matches Resolution */}
          {manifestResult && manifestResult.ambiguous.length > 0 && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl space-y-2 text-xs">
              <div className="font-extrabold text-amber-950">
                એક સરખા નામ ({manifestResult.ambiguous.length}) — કૃપા કરીને સાચો ઓર્ડર પસંદ કરો:
              </div>
              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {manifestResult.ambiguous.map((amb, idx) => (
                  <div key={`${amb.trackingNumber}-${idx}`} className="p-2 bg-white border border-amber-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-stone-900 truncate">
                        {amb.rowNo ? `#${amb.rowNo} ` : ''}{amb.manifestName} ({amb.manifestCenter || 'N/A'})
                      </div>
                      <div className="text-[11px] font-mono text-stone-600">
                        AWB: {amb.trackingNumber}
                      </div>
                    </div>
                    <select
                      defaultValue=""
                      onChange={(e) => handleResolveAmbiguous(amb, e.target.value)}
                      className="px-2.5 py-1.5 bg-stone-50 border border-stone-300 rounded-lg text-[11px] font-semibold sm:w-56"
                    >
                      <option value="">ઓર્ડર પસંદ કરો...</option>
                      {amb.candidates.map((cand) => (
                        <option key={cand.orderId} value={cand.orderId}>
                          {cand.orderId} — {cand.customerName} (+91 {cand.phone}, {cand.city})
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Unmatched Rows Manual Linker */}
          {manifestResult && manifestResult.unmatched.length > 0 && (
            <details open={manifestResult.summary.matchedCount === 0} className="p-3 bg-stone-50 border border-stone-200 rounded-2xl text-xs">
              <summary className="font-bold text-stone-800 cursor-pointer">
                મેચ ન થયેલા નામ ({manifestResult.unmatched.length}) — અહીંથી ઓર્ડર પસંદ કરી લિંક કરો
              </summary>
              <div className="mt-2.5 space-y-2 max-h-52 overflow-y-auto text-[11px] text-stone-600 pr-1">
                {manifestResult.unmatched.map((u: CourierManifestUnmatchedItem, i: number) => {
                  const combinedChoices = [
                    ...(u.candidates || []),
                    ...(manifestResult.availableOrders || []).filter(
                      (ao) => !(u.candidates || []).some((c) => c.orderId === ao.orderId)
                    )
                  ];
                  return (
                    <div key={`${u.trackingNumber}-${i}`} className="p-2 bg-white border border-stone-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="truncate font-bold text-stone-900 block">
                          {u.rowNo ? `#${u.rowNo} ` : ''}{u.manifestName} {u.manifestCenter ? `(${u.manifestCenter})` : ''}
                        </span>
                        <span className="font-mono text-stone-500">AWB: {u.trackingNumber}</span>
                      </div>
                      {combinedChoices.length > 0 && (
                        <select
                          defaultValue=""
                          onChange={(e) =>
                            handleResolveAmbiguous(
                              {
                                rowNo: u.rowNo,
                                manifestName: u.manifestName,
                                manifestCenter: u.manifestCenter,
                                trackingNumber: u.trackingNumber,
                                candidates: combinedChoices
                              },
                              e.target.value
                            )
                          }
                          className="px-2.5 py-1.5 bg-stone-50 border border-stone-300 rounded-lg text-[11px] font-semibold sm:w-60"
                        >
                          <option value="">ઓર્ડર લિંક કરો...</option>
                          {combinedChoices.map((cand) => (
                            <option key={cand.orderId} value={cand.orderId}>
                              {cand.orderId} — {cand.customerName} (+91 {cand.phone}, {cand.city})
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  );
                })}
              </div>
            </details>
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
              ડિસ્પેચ માટે કોઈ પેઇડ ઓર્ડર બાકી નથી. ઉપર Word (.docx) અપલોડ કરીને પણ ઓર્ડર મેચ કરી શકો છો.
            </div>
          ) : (
            <div className="divide-y divide-stone-200/80 border border-stone-200 rounded-2xl overflow-hidden">
              {orders.map((order, idx) => {
                const matchedMeta = matchedMetaByOrderId[order.orderId];
                const qty = order.pricing?.quantity || 1;
                const isMultiBook = qty > 1;
                return (
                  <div
                    key={order.orderId}
                    className={`p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                      isMultiBook
                        ? 'bg-amber-50/75'
                        : matchedMeta
                          ? 'bg-emerald-50/40'
                          : 'bg-white'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-black text-xs text-stone-900">{order.orderId}</span>
                        <span className="text-[11px] font-bold text-stone-800 truncate">{order.customerName}</span>
                        {isMultiBook && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-200 text-amber-950 border border-amber-400 text-[10px] font-black">
                            &#9733; {qty} પુસ્તકો (MULTI)
                          </span>
                        )}
                        {matchedMeta && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 text-[10px] font-bold">
                            Word મેચ ({matchedMeta.manifestName})
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-stone-500">
                        +91 {order.phone} &bull; {order.shippingAddress?.city}{order.shippingAddress?.pincode ? `, ${order.shippingAddress.pincode}` : ''} &bull;{' '}
                        <span className={isMultiBook ? 'font-extrabold text-amber-900' : ''}>{qty} નકલ</span>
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
                        placeholder="Nandan Courier નંબર (AWB)"
                        className="w-full min-h-[40px] px-3 py-1.5 bg-stone-50 border border-stone-300 rounded-xl text-xs font-mono font-bold uppercase focus:outline-none focus:border-rose-600 focus:bg-white"
                      />
                    </div>
                  </div>
                );
              })}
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
              દરેક ડિસ્પેચ થયેલા ગ્રાહકને આપોઆપ Nandan Courier WhatsApp (Utility Template) મેસેજ મોકલો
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
                  {submitting ? 'સેવ અને WhatsApp થઈ રહ્યું છે...' : `Nandan ડિસ્પેચ & WhatsApp (${readyItems.length})`}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
