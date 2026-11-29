import { apiClient, resolveStoredAuthToken } from '../apiClient';
import { API_BASE_URL } from '../../config';

export interface AuditLogEntry {
  id: string;
  userId: string;
  actorUserId?: string | null;
  actorName: string;
  actorPhone: string;
  actorEmail?: string;
  role: string;
  category: string;
  action: string;
  entityType: string;
  entityId: string;
  eventId?: string | null;
  summary: string;
  method?: string;
  path?: string;
  status: 'SUCCESS' | 'FAILED' | 'DENIED';
  location?: string;
  ip?: string;
  userAgent?: string;
  requestId?: string;
  durationMs?: number | null;
  metadata?: Record<string, any>;
  createdAt: string;
}

export interface AuditLogsSummary {
  totalActions: number;
  exportsCount: number;
  registrationsCount: number;
  passesWhatsappCount: number;
  bookOrdersCount: number;
  scannerCount: number;
  authCount: number;
  deniedFailedCount: number;
}

export interface GetAuditLogsParams {
  staffUserId?: string;
  actorKey?: string;
  category?: string;
  action?: string;
  status?: string;
  eventId?: string;
  search?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}

export interface GetAuditLogsResponse {
  success: boolean;
  logs: AuditLogEntry[];
  total: number;
  page: number;
  limit: number;
  pages: number;
  summary: AuditLogsSummary;
}

export const auditApi = {
  /**
   * Fire-and-forget micro-activity tracker for client-side exports & wa.me pass sends.
   */
  trackAction: async (payload: {
    category: string;
    action: string;
    entityType: string;
    entityId?: string;
    eventId?: string;
    summary: string;
    metadata?: Record<string, any>;
  }): Promise<void> => {
    try {
      await apiClient('/api/admin/audit/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } catch {
      // Never disrupt user export/download if telemetry fails
    }
  },

  getUserLogs: async (params: GetAuditLogsParams = {}): Promise<GetAuditLogsResponse> => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        qs.set(k, String(v));
      }
    });
    const queryStr = qs.toString();
    return apiClient<GetAuditLogsResponse>(`/api/admin/audit/logs${queryStr ? `?${queryStr}` : ''}`, {
      skipCache: true
    });
  },

  downloadLogsCsv: async (params: GetAuditLogsParams = {}): Promise<Blob> => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        qs.set(k, String(v));
      }
    });
    const token = resolveStoredAuthToken();
    const res = await fetch(`${API_BASE_URL}/api/admin/audit/logs/export?${qs.toString()}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    if (!res.ok) {
      throw new Error('Failed to export audit logs CSV.');
    }
    return res.blob();
  }
};
