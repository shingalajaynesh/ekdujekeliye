import { apiClient, resolveStoredAuthToken } from '../apiClient';
import { API_BASE_URL } from '../../config';
import { BookOrder } from '../../types/book';

export interface AdminBookOrdersResponse {
  success: boolean;
  orders: BookOrder[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  stats: {
    totalOrders: number;
    archivedDrafts?: number;
    totalCapturedOrders: number;
    paymentPending?: number;
    unprinted?: number;
    printed?: number;
    totalRevenue?: number;
    needsDispatch: number;
    shipped: number;
    delivered: number;
  };
}

export interface CourierManifestMatchItem {
  rowNo: string;
  manifestName: string;
  manifestCenter: string;
  trackingNumber: string;
  orderId: string;
  customerName: string;
  phone: string;
  city: string;
  pincode: string;
  currentStatus: string;
  existingTrackingNumber: string;
  matchType: 'exact_id' | 'exact' | 'exact_tokens' | 'partial';
}

export interface CourierManifestCandidate {
  orderId: string;
  customerName: string;
  phone: string;
  city: string;
  pincode: string;
  currentStatus: string;
  existingTrackingNumber: string;
  score: number;
}

export interface CourierManifestAmbiguousItem {
  rowNo: string;
  manifestName: string;
  manifestCenter: string;
  trackingNumber: string;
  candidates: CourierManifestCandidate[];
}

export interface CourierManifestUnmatchedItem {
  rowNo: string;
  manifestName: string;
  manifestCenter: string;
  trackingNumber: string;
  candidates?: CourierManifestCandidate[];
}

export interface MatchCourierManifestResponse {
  success: boolean;
  matched: CourierManifestMatchItem[];
  ambiguous: CourierManifestAmbiguousItem[];
  unmatched: CourierManifestUnmatchedItem[];
  availableOrders?: CourierManifestCandidate[];
  summary: {
    totalRows: number;
    matchedCount: number;
    ambiguousCount: number;
    unmatchedCount: number;
  };
}

export const bookOrdersAdminApi = {
  /**
   * Fetch paginated book orders with filters
   */
  async getOrders(params: {
    status?: string;
    search?: string;
    dateRange?: string;
    startDate?: string;
    endDate?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
    page?: number;
    limit?: number;
    signal?: AbortSignal;
  } = {}): Promise<AdminBookOrdersResponse> {
    const query = new URLSearchParams();
    if (params.status) query.set('status', params.status);
    if (params.search) query.set('search', params.search);
    if (params.dateRange) query.set('dateRange', params.dateRange);
    if (params.startDate) query.set('startDate', params.startDate);
    if (params.endDate) query.set('endDate', params.endDate);
    if (params.sortBy) query.set('sortBy', params.sortBy);
    if (params.sortOrder) query.set('sortOrder', params.sortOrder);
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));

    const qs = query.toString();
    return apiClient(`/api/admin/book-orders/orders${qs ? `?${qs}` : ''}`, {
      skipCache: true,
      signal: params.signal
    });
  },

  /**
   * Fetch single order by Order ID
   */
  async getOrderById(orderId: string): Promise<{ success: boolean; order: BookOrder }> {
    return apiClient(`/api/admin/book-orders/orders/${encodeURIComponent(orderId)}`, {
      skipCache: true
    });
  },

  /**
   * Fetch all unprinted orders globally (up to 500) for batch printing.
   * Has resilient backward-compatible fallback if backend does not yet recognize status=unprinted.
   */
  async getAllUnprintedOrders(params: {
    dateRange?: string;
    startDate?: string;
    endDate?: string;
  } = {}): Promise<BookOrder[]> {
    try {
      const res = await this.getOrders({
        status: 'unprinted',
        dateRange: params.dateRange,
        startDate: params.startDate,
        endDate: params.endDate,
        page: 1,
        limit: 500
      });
      if (res.orders && res.orders.length > 0) {
        return res.orders;
      }
    } catch {
      // Fallback below
    }

    // Resilient fallback: Query captured needs_dispatch orders and filter unprinted locally
    try {
      const fallbackRes = await this.getOrders({
        status: 'needs_dispatch',
        dateRange: params.dateRange,
        startDate: params.startDate,
        endDate: params.endDate,
        page: 1,
        limit: 500
      });
      return (fallbackRes.orders || []).filter(
        (o) =>
          o.payment.status === 'captured' &&
          !o.fulfillment?.isPrinted &&
          !['shipped', 'delivered', 'cancelled'].includes(o.fulfillment?.status || '')
      );
    } catch {
      return [];
    }
  },

  /**
   * Update shipping label print status for one or multiple orders
   */
  async updatePrintStatus(orderIds: string[], isPrinted: boolean): Promise<{
    success: boolean;
    modifiedCount: number;
    isPrinted: boolean;
    orderIds: string[];
  }> {
    return apiClient('/api/admin/book-orders/orders/print-status', {
      method: 'PATCH',
      body: JSON.stringify({ orderIds, isPrinted })
    });
  },

  /**
   * Fulfill order (change status, courier name, AWB, notes)
   */
  async fulfillOrder(orderId: string, payload: {
    status?: string;
    courierName?: string;
    trackingNumber?: string;
    trackingUrl?: string;
    internalNotes?: string;
    sendWhatsApp?: boolean;
    forceWhatsApp?: boolean;
  }): Promise<{
    success: boolean;
    order: BookOrder;
    whatsappResult?: { success: boolean; alreadySent?: boolean; error?: string; code?: string };
  }> {
    return apiClient(`/api/admin/book-orders/orders/${encodeURIComponent(orderId)}/fulfill`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  },

  /**
   * Super Admin (Krishna): Match parsed Nandan Courier Word (.docx) manifest rows to paid orders
   */
  async matchCourierManifest(
    entries: Array<{ rowNo?: string; receiverName: string; centerCity?: string; refNo?: string; trackingNumber: string }>
  ): Promise<MatchCourierManifestResponse> {
    return apiClient('/api/admin/book-orders/orders/match-courier-manifest', {
      method: 'POST',
      body: JSON.stringify({ entries })
    });
  },

  /**
   * Super Admin (Krishna): Bulk Nandan Courier dispatch / fulfillment update
   */
  async bulkFulfillOrders(
    items: Array<{
      orderId: string;
      trackingNumber?: string;
      courierName?: string;
      status?: string;
      internalNotes?: string;
    }>,
    options: { courierName?: string; status?: string; sendWhatsApp?: boolean } = {}
  ): Promise<{
    success: boolean;
    updatedCount: number;
    updatedOrders: BookOrder[];
    errors: Array<{ orderId: string; error: string }>;
    whatsappSummary?: {
      attempted: number;
      sent: number;
      failed: number;
      errors: Array<{ orderId: string; error: string }>;
    };
  }> {
    return apiClient('/api/admin/book-orders/orders/bulk-fulfill', {
      method: 'POST',
      body: JSON.stringify({
        items,
        courierName: options.courierName || 'Nandan Courier Limited',
        status: options.status || 'shipped',
        sendWhatsApp: options.sendWhatsApp !== false
      })
    });
  },

  /**
   * Send manual WhatsApp notification (PAYMENT_PENDING, ORDER_CONFIRMED, ORDER_DISPATCHED, ORDER_DELIVERED)
   */
  async sendManualWhatsApp(orderId: string, type: string): Promise<{ success: boolean; message?: string; error?: string }> {
    return apiClient(`/api/admin/book-orders/orders/${encodeURIComponent(orderId)}/whatsapp`, {
      method: 'POST',
      body: JSON.stringify({ type })
    });
  },

  /**
   * Preview WhatsApp message text and wa.me URL
   */
  async getWhatsAppPreview(orderId: string, type: string): Promise<{ success: boolean; type: string; text: string; url: string }> {
    return apiClient(`/api/admin/book-orders/orders/${encodeURIComponent(orderId)}/whatsapp-preview?type=${encodeURIComponent(type)}`, {
      skipCache: true
    });
  },

  /**
   * Export orders to CSV
   */
  async exportCsv(params: {
    status?: string;
    search?: string;
    dateRange?: string;
    startDate?: string;
    endDate?: string;
  } = {}): Promise<Blob> {
    const query = new URLSearchParams();
    if (params.status && params.status !== 'all') query.set('status', params.status);
    if (params.search && params.search.trim()) query.set('search', params.search.trim());
    if (params.dateRange && params.dateRange !== 'all') query.set('dateRange', params.dateRange);
    if (params.startDate) query.set('startDate', params.startDate);
    if (params.endDate) query.set('endDate', params.endDate);
    const qs = query.toString();

    const token = resolveStoredAuthToken();
    const headers: Record<string, string> = { Accept: 'text/csv' };
    if (token) {
      headers['Authorization'] = token.startsWith('Bearer ') ? token : `Bearer ${token}`;
    }

    const res = await fetch(`${API_BASE_URL}/api/admin/book-orders/orders/export${qs ? `?${qs}` : ''}`, {
      headers
    });
    if (!res.ok) {
      throw new Error(`Export failed with status ${res.status}`);
    }
    return res.blob();
  }
};

