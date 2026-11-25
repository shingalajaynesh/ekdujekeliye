import type {
  MvUser,
  MvBooking,
  MvSettings,
  MvInvoice,
  FinanceSummary
} from '@/types/mv';

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  meta?: { page: number; limit: number; total: number; totalPages: number };
  error?: string;
  code?: string;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<ApiEnvelope<T>> {
  const res = await fetch(path, {
    ...init,
    credentials: 'include',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers || {})
    }
  });

  const json = (await res.json().catch(() => ({}))) as ApiEnvelope<T>;
  if (res.status === 401 && typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
    window.dispatchEvent(new CustomEvent('mv:unauthorized'));
    throw new Error(json.error || 'Session expired');
  }
  if (!res.ok || !json.success) {
    throw new Error(json.error || `Request failed (${res.status})`);
  }
  return json;
}

export async function downloadProtectedPdf(url: string, fallbackFilename: string) {
  const res = await fetch(url, { credentials: 'include', cache: 'no-store' });
  if (res.status === 401 && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('mv:unauthorized'));
    return;
  }
  if (!res.ok) {
    const errJson = await res.json().catch(() => ({}));
    throw new Error(errJson.error || `PDF download failed (${res.status})`);
  }
  const blob = await res.blob();
  const disposition = res.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="([^"]+)"/i);
  const filename = match?.[1] || fallbackFilename;

  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objectUrl);
}

export const mvApi = {
  // Auth
  login: (body: { identifier: string; password: string; pin?: string }) =>
    request<{ user: MvUser }>('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  logout: () => request<{ loggedOut: boolean }>('/api/auth/logout', { method: 'POST' }),
  me: () => request<{ user: MvUser }>('/api/auth/me'),
  getUsers: () => request<MvUser[]>('/api/auth/users'),
  createUser: (body: Record<string, unknown>) =>
    request<MvUser>('/api/auth/users', { method: 'POST', body: JSON.stringify(body) }),
  updateUser: (id: string, body: Record<string, unknown>) =>
    request<MvUser>(`/api/auth/users/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(body) }),

  // Settings
  getSettings: () => request<MvSettings>('/api/settings'),
  updateSettings: (body: MvSettings) =>
    request<MvSettings>('/api/settings', { method: 'PUT', body: JSON.stringify(body) }),

  // Bookings & Calendar
  getCalendar: (month: string) =>
    request<{ month: string; days: Record<string, { count: number; activeCount: number; hasHardOverlap: boolean; hasCityWarning: boolean; bookings: MvBooking[] }>; tbdBookings: MvBooking[] }>(
      `/api/bookings/calendar?month=${encodeURIComponent(month)}`
    ),
  listBookings: (params: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') qs.set(k, String(v));
    });
    return request<MvBooking[]>(`/api/bookings?${qs.toString()}`);
  },
  checkConflicts: (body: Record<string, unknown>) =>
    request<{ hasHardOverlap: boolean; hasCityWarning: boolean; conflicts: NonNullable<MvBooking['conflictSummary']>['conflicts'] }>(
      '/api/bookings/check-conflicts',
      { method: 'POST', body: JSON.stringify(body) }
    ),
  getBooking: (id: string) => request<MvBooking>(`/api/bookings/${encodeURIComponent(id)}`),
  createBooking: (body: Record<string, unknown>) =>
    request<MvBooking>('/api/bookings', { method: 'POST', body: JSON.stringify(body) }),
  updateBooking: (id: string, body: Record<string, unknown>) =>
    request<MvBooking>(`/api/bookings/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteBooking: (id: string) =>
    request<{ deleted: boolean }>(`/api/bookings/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Installments & Follow-ups
  addPayment: (bookingId: string, body: Record<string, unknown>) =>
    request<MvBooking>(`/api/bookings/${encodeURIComponent(bookingId)}/payments`, {
      method: 'POST',
      body: JSON.stringify(body)
    }),
  deletePayment: (bookingId: string, paymentId: string) =>
    request<MvBooking>(`/api/bookings/${encodeURIComponent(bookingId)}/payments/${encodeURIComponent(paymentId)}`, {
      method: 'DELETE'
    }),
  addFollowUp: (bookingId: string, body: { date?: string; note: string; nextFollowUpDate?: string }) =>
    request<MvBooking>(`/api/bookings/${encodeURIComponent(bookingId)}/follow-ups`, {
      method: 'POST',
      body: JSON.stringify(body)
    }),
  logMessage: (bookingId: string, body: { stage: string; language: string; targetPhone: string }) =>
    request<MvBooking>(`/api/bookings/${encodeURIComponent(bookingId)}/message-logs`, {
      method: 'POST',
      body: JSON.stringify(body)
    }),
  getFinanceSummary: (params: Record<string, string | undefined> = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) qs.set(k, v);
    });
    return request<FinanceSummary>(`/api/bookings/finance-summary?${qs.toString()}`);
  },

  // wa.me Preview
  previewMessage: (bookingId: string, body: { stage: string; language: 'gu' | 'en' | 'hi'; bankAccountId?: string; includePhotoLink?: boolean }) =>
    request<{ stage: string; language: string; text: string; clientPhone: string; officePhone: string; clientWaUrl: string; officeWaUrl: string }>(
      `/api/messaging/preview/${encodeURIComponent(bookingId)}`,
      { method: 'POST', body: JSON.stringify(body) }
    ),

  // Invoices
  listInvoices: (params: Record<string, string | undefined> = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) qs.set(k, v);
    });
    return request<MvInvoice[]>(`/api/invoices?${qs.toString()}`);
  },
  createInvoice: (body: Record<string, unknown>) =>
    request<MvInvoice>('/api/invoices', { method: 'POST', body: JSON.stringify(body) }),
  updateInvoiceStatus: (id: string, status: 'ISSUED' | 'PAID' | 'CANCELLED') =>
    request<MvInvoice>(`/api/invoices/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    })
};
