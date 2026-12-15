'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import toast from 'react-hot-toast';
import { useAdmin } from '../context/AdminContext';
import { bookOrdersAdminApi, AdminBookOrdersResponse } from '../../../services/admin/bookOrdersAdminApi';
import { auditApi } from '../../../services/admin/auditApi';
import { BookOrder } from '../../../types/book';
import { BulkNandanDispatchModal } from './components/BulkNandanDispatchModal';
import {
  AlertTriangleIcon
} from '../../../components/Icons';
import {
  COURIER_PARTNERS,
  NANDAN_PORTAL_URL,
  BookWhatsAppMessageType,
  PrintLayoutMode
} from './bookOrderShared';
import { buildSlipsPrintDocument } from './bookOrderPrintDocument';
import { BookOrderPrintSlipModal } from './BookOrderPrintSlipModal';
import { BookOrderWhatsAppModal } from './BookOrderWhatsAppModal';
import { BookOrderFulfillmentModal } from './BookOrderFulfillmentModal';
import { BookOrderPrintHubModal } from './BookOrderPrintHubModal';
import { BookOrdersListSection } from './BookOrdersListSection';
import { BookOrdersFilterBar } from './BookOrdersFilterBar';
import { BookOrdersBulkActionBar } from './BookOrdersBulkActionBar';
import { BookOrdersStatsRibbon } from './BookOrdersStatsRibbon';
import { BookOrdersHeader } from './BookOrdersHeader';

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
  const [sortBy, setSortBy] = useState<'createdAt' | 'orderId' | 'customerName' | 'city' | 'amount' | 'status' | 'print'>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [sendingWaKey, setSendingWaKey] = useState<string | null>(null);

  const handleSortToggle = (field: 'createdAt' | 'orderId' | 'customerName' | 'city' | 'amount' | 'status' | 'print') => {
    setPage(1);
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
      return;
    }
    setSortBy(field);
    const defaultAscFields = new Set(['customerName', 'city', 'orderId', 'status']);
    setSortOrder(defaultAscFields.has(field) ? 'asc' : 'desc');
  };

  const fetchSeqRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const hasLoadedRef = useRef(false);

  // Bulk Nandan Courier Dispatch Modal State
  const [isBulkNandanOpen, setIsBulkNandanOpen] = useState(false);
  const [bulkNandanInitialOrders, setBulkNandanInitialOrders] = useState<BookOrder[]>([]);

  // Canonical Date Period Filter
  const [dateRange, setDateRange] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  // Selected Order IDs for Checkbox Actions
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);

  // Print & Download Hub Modal State
  const [isPrintHubOpen, setIsPrintHubOpen] = useState(false);
  const [printScope, setPrintScope] = useState<'selected' | 'unprinted' | 'current_page'>('selected');
  const printLayout: PrintLayoutMode = '4x6';
  const [autoMarkPrinted, setAutoMarkPrinted] = useState(true);
  const [isPreparingPrint, setIsPreparingPrint] = useState(false);

  // WhatsApp Message Center Modal State
  const [whatsappModalOrder, setWhatsappModalOrder] = useState<BookOrder | null>(null);

  // Selected Order for Fulfillment Drawer / Modal
  const [selectedOrder, setSelectedOrder] = useState<BookOrder | null>(null);
  const [fulfillmentStatus, setFulfillmentStatus] = useState<string>('shipped');
  const [courierName, setCourierName] = useState<string>('Nandan Courier Limited');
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
        sortBy,
        sortOrder,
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
  }, [statusFilter, searchQuery, dateRange, startDate, endDate, sortBy, sortOrder, page]);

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
      else if (isBulkNandanOpen) setIsBulkNandanOpen(false);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [printOrder, whatsappModalOrder, selectedOrder, isPrintHubOpen, isBulkNandanOpen]);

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
    const resolvedCourier = order.fulfillment.courierName || 'Nandan Courier Limited';
    const existingNumber = order.fulfillment.trackingNumber || '';
    const upperCourier = resolvedCourier.toUpperCase();
    const defaultUrl =
      order.fulfillment.trackingUrl ||
      (upperCourier.includes('NANDAN') ? NANDAN_PORTAL_URL : '');
    const targetNextStatus = order.fulfillment.status === 'delivered' ? 'delivered' : 'shipped';
    const alreadySentForStatus = Boolean(
      targetNextStatus === 'delivered'
        ? order.whatsapp?.deliveryFeedbackSent
        : order.whatsapp?.shippingUpdateSent
    );
    setSelectedOrder(order);
    setFulfillmentStatus(targetNextStatus);
    setCourierName(resolvedCourier);
    setTrackingNumber(existingNumber);
    setTrackingUrl(defaultUrl);
    setInternalNotes(order.fulfillment.internalNotes || '');
    setSendWhatsApp(!alreadySentForStatus);
  };

  // Submit fulfillment update
  const handleFulfillSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;

    try {
      setUpdating(true);
      const alreadySentBefore = Boolean(
        fulfillmentStatus === 'delivered'
          ? selectedOrder.whatsapp?.deliveryFeedbackSent
          : selectedOrder.whatsapp?.shippingUpdateSent
      );
      const res = await bookOrdersAdminApi.fulfillOrder(selectedOrder.orderId, {
        status: fulfillmentStatus,
        courierName,
        trackingNumber: trackingNumber.trim(),
        trackingUrl: trackingUrl.trim(),
        internalNotes: internalNotes.trim(),
        sendWhatsApp,
        forceWhatsApp: sendWhatsApp && alreadySentBefore
      });
      if (sendWhatsApp && res?.whatsappResult && !res.whatsappResult.success) {
        showToast(
          `Order ${selectedOrder.orderId} saved, પરંતુ WhatsApp નિષ્ફળ: ${res.whatsappResult.error || 'Unknown error'}`,
          'error'
        );
      } else if (sendWhatsApp && res?.whatsappResult?.success && res.whatsappResult.alreadySent) {
        showToast(`Order ${selectedOrder.orderId} updated (WhatsApp પહેલેથી મોકલાયેલ છે)`, 'success');
      } else if (sendWhatsApp && res?.whatsappResult?.success && !res.whatsappResult.alreadySent) {
        showToast(`Order ${selectedOrder.orderId} updated & WhatsApp dispatched!`, 'success');
      } else {
        showToast(`Order ${selectedOrder.orderId} updated successfully`, 'success');
      }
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

  const modalPagesNeeded = modalTargetCount;

  const paginationTotal = data?.pagination?.total || 0;
  const paginationPage = data?.pagination?.page || page;
  const paginationLimit = data?.pagination?.limit || 25;
  const paginationTotalPages = data?.pagination?.totalPages || 1;
  const showingFrom = paginationTotal === 0 ? 0 : (paginationPage - 1) * paginationLimit + 1;
  const showingTo = Math.min(paginationTotal, paginationPage * paginationLimit);

  return (
    <div className="space-y-4 sm:space-y-5 max-w-7xl mx-auto">
      <BookOrdersHeader
        dateRange={dateRange}
        startDate={startDate}
        endDate={endDate}
        setDateRange={setDateRange}
        setStartDate={setStartDate}
        setEndDate={setEndDate}
        setPage={setPage}
        isSuperAdmin={isSuperAdmin}
        allPageOrders={allPageOrders}
        selectedOrderIds={selectedOrderIds}
        setBulkNandanInitialOrders={setBulkNandanInitialOrders}
        setIsBulkNandanOpen={setIsBulkNandanOpen}
        setPrintScope={setPrintScope}
        effectiveUnprintedCount={effectiveUnprintedCount}
        setIsPrintHubOpen={setIsPrintHubOpen}
        canExportData={canExportData}
        handleExportCsv={handleExportCsv}
        loadOrders={loadOrders}
        isSearching={isSearching}
      />

      <BookOrdersStatsRibbon
        isSuperAdmin={isSuperAdmin}
        setStatusFilter={setStatusFilter}
        setPage={setPage}
        statusFilter={statusFilter}
        stats={stats}
      />

      <BookOrdersBulkActionBar
        selectedOrderIds={selectedOrderIds}
        setPrintScope={setPrintScope}
        setIsPrintHubOpen={setIsPrintHubOpen}
        isSuperAdmin={isSuperAdmin}
        allPageOrders={allPageOrders}
        setBulkNandanInitialOrders={setBulkNandanInitialOrders}
        setIsBulkNandanOpen={setIsBulkNandanOpen}
        canFulfillOrders={canFulfillOrders}
        handleTogglePrintStatus={handleTogglePrintStatus}
        setSelectedOrderIds={setSelectedOrderIds}
      />

      <BookOrdersFilterBar
        stats={stats}
        statusFilter={statusFilter}
        setStatusFilter={setStatusFilter}
        setPage={setPage}
        localSearch={localSearch}
        setLocalSearch={setLocalSearch}
        setSearchQuery={setSearchQuery}
        isSearching={isSearching}
      />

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

      <BookOrdersListSection
        loading={loading}
        data={data}
        searchQuery={searchQuery}
        statusFilter={statusFilter}
        setStatusFilter={setStatusFilter}
        setPage={setPage}
        dateRange={dateRange}
        setLocalSearch={setLocalSearch}
        setSearchQuery={setSearchQuery}
        setDateRange={setDateRange}
        setStartDate={setStartDate}
        setEndDate={setEndDate}
        sortBy={sortBy}
        handleSortToggle={handleSortToggle}
        sortOrder={sortOrder}
        selectedOrderIds={selectedOrderIds}
        handleToggleSelectOrder={handleToggleSelectOrder}
        copyToClipboard={copyToClipboard}
        setWhatsappModalOrder={setWhatsappModalOrder}
        openFulfillModal={openFulfillModal}
        setPrintOrder={setPrintOrder}
        handleTogglePrintStatus={handleTogglePrintStatus}
        handleDiscardDraft={handleDiscardDraft}
        canFulfillOrders={canFulfillOrders}
        isAllPageSelected={isAllPageSelected}
        handleSelectAllOnPage={handleSelectAllOnPage}
        paginationTotal={paginationTotal}
        showingFrom={showingFrom}
        showingTo={showingTo}
        paginationTotalPages={paginationTotalPages}
        paginationPage={paginationPage}
        isSearching={isSearching}
      />

      <BookOrderPrintHubModal
        isPrintHubOpen={isPrintHubOpen}
        setIsPrintHubOpen={setIsPrintHubOpen}
        selectedOrderIds={selectedOrderIds}
        setPrintScope={setPrintScope}
        printScope={printScope}
        stats={stats}
        allPagePaidOrders={allPagePaidOrders}
        modalTargetCount={modalTargetCount}
        modalPagesNeeded={modalPagesNeeded}
        autoMarkPrinted={autoMarkPrinted}
        setAutoMarkPrinted={setAutoMarkPrinted}
        isPreparingPrint={isPreparingPrint}
        handleExecutePrintHub={handleExecutePrintHub}
      />

      <BookOrderFulfillmentModal
        selectedOrder={selectedOrder}
        setSelectedOrder={setSelectedOrder}
        handleFulfillSubmit={handleFulfillSubmit}
        fulfillmentStatus={fulfillmentStatus}
        setFulfillmentStatus={setFulfillmentStatus}
        courierName={courierName}
        handleCourierChange={handleCourierChange}
        trackingNumber={trackingNumber}
        handleTrackingNumberChange={handleTrackingNumberChange}
        trackingUrl={trackingUrl}
        setTrackingUrl={setTrackingUrl}
        sendWhatsApp={sendWhatsApp}
        setSendWhatsApp={setSendWhatsApp}
        internalNotes={internalNotes}
        setInternalNotes={setInternalNotes}
        updating={updating}
      />

      <BookOrderWhatsAppModal
        whatsappModalOrder={whatsappModalOrder}
        setWhatsappModalOrder={setWhatsappModalOrder}
        sendingWaKey={sendingWaKey}
        copyToClipboard={copyToClipboard}
        copiedId={copiedId}
        handleSendWhatsApp={handleSendWhatsApp}
      />

      <BookOrderPrintSlipModal
        printOrder={printOrder}
        setPrintOrder={setPrintOrder}
        handleTogglePrintStatus={handleTogglePrintStatus}
        printHtmlViaIframe={printHtmlViaIframe}
        showToast={showToast}
        loadOrders={loadOrders}
      />

      {/* Bulk Nandan Courier Dispatch Modal (Krishna Portal Only) */}
      {isSuperAdmin && (
        <BulkNandanDispatchModal
          isOpen={isBulkNandanOpen}
          initialOrders={bulkNandanInitialOrders}
          onClose={() => {
            setIsBulkNandanOpen(false);
            setBulkNandanInitialOrders([]);
          }}
          onDispatched={() => {
            setSelectedOrderIds([]);
            loadOrders({ silent: true });
          }}
        />
      )}
    </div>
  );
};
