import { apiClient } from '../apiClient';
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
    totalCapturedOrders: number;
    paymentPending?: number;
    totalRevenue?: number;
    needsDispatch: number;
    shipped: number;
    delivered: number;
  };
}

export const bookOrdersAdminApi = {
  /**
   * Fetch paginated book orders with filters
   */
  async getOrders(params: {
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
  } = {}): Promise<AdminBookOrdersResponse> {
    const query = new URLSearchParams();
    if (params.status) query.set('status', params.status);
    if (params.search) query.set('search', params.search);
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));

    const qs = query.toString();
    return apiClient(`/api/admin/book-orders/orders${qs ? `?${qs}` : ''}`, {
      skipCache: true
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
   * Fulfill order (change status, courier name, AWB, notes)
   */
  async fulfillOrder(orderId: string, payload: {
    status?: string;
    courierName?: string;
    trackingNumber?: string;
    trackingUrl?: string;
    internalNotes?: string;
    sendWhatsApp?: boolean;
  }): Promise<{ success: boolean; order: BookOrder }> {
    return apiClient(`/api/admin/book-orders/orders/${encodeURIComponent(orderId)}/fulfill`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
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
  async exportCsv(status?: string): Promise<Blob> {
    const query = status ? `?status=${encodeURIComponent(status)}` : '';
    const res = await fetch(`/api/admin/book-orders/orders/export${query}`, {
      headers: {
        'Accept': 'text/csv'
      }
    });
    if (!res.ok) {
      throw new Error(`Export failed with status ${res.status}`);
    }
    return res.blob();
  }
};

