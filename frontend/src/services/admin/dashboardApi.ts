import { apiClient } from '../apiClient';

export interface TierStat {
  id: string;
  name: string;
  price?: number;
  capacity?: number;
  total: number;
  approved: number;
  pending: number;
  rejected: number;
  present: number;
  fillPercentage: number;
  attendanceRate: number;
  isHighestDemand?: boolean;
}

export type FunnelStatusKey = 'inquiry' | 'reserved' | 'unpaid' | 'paid' | 'freeSeat' | 'vip' | 'complimentary' | 'rejected';

export interface RegistrationFunnelTier {
  zoneId: string;
  name: string;
  code: string;
  price?: number;
  capacity: number;
  seatsUsed: number;
  paid?: number;
  freeSeat?: number;
  vip?: number;
  complimentary?: number;
  reserved: number;
  unpaid: number;
  rejected?: number;
  present?: number;
  missingPhoto?: number;
  total?: number;
}

export interface RegistrationFunnelSource extends Record<FunnelStatusKey, number> {
  key: string;
  label: string;
  total: number;
  approved: number;
  waiting?: number;
  present?: number;
  missingPhoto?: number;
}

/** Registration Desk funnel: every registration counted once by status, once by source. */
export interface RegistrationFunnel {
  total: number;
  approved: number;
  waiting?: number;
  present?: number;
  missingPhoto?: number;
  status: Record<FunnelStatusKey, number>;
  sources: RegistrationFunnelSource[];
  tiers: RegistrationFunnelTier[];
}

export interface DashboardSummary {
  funnel?: RegistrationFunnel;
  stats: {
    total: number;
    approved: number;
    pending: number;
    inquiry?: number;
    waiting?: number;
    rejected: number;
    present: number;
    attendanceRate: number;
    regularTotal?: number;
    vipTotal?: number;
    regularApproved?: number;
    vipApproved?: number;
    photosUploaded?: number;
    photosMissing?: number;
    tierStats?: TierStat[];
    timeline?: Array<{ date: string; total: number; approved: number }>;
    cityStats?: Array<{ city: string; count: number; percentage: number }>;
    capacity?: number;
    availableSlots?: number;
    isHousefull?: boolean;
    status?: string;
    isClosed?: boolean;
  };
  selectedEvent?: {
    id?: string;
    name: string;
    date: string;
    time?: string;
    venue?: string;
    capacity?: number;
    status?: string;
    isHousefull?: boolean;
    isClosed?: boolean;
    hasZones?: boolean;
    zones?: Array<{
      id: string;
      name: string;
      price: number;
      capacity: number;
      bookedCouples?: number;
      gate?: string;
      badge?: string;
    }>;
  };
  recentSubmissions?: Array<{
    inquiryId: string;
    coupleName?: string;
    partner1Name?: string;
    partner2Name?: string;
    husbandName?: string;
    wifeName?: string;
    surname?: string;
    phoneNumber: string;
    city: string;
    status: string;
    paymentStatus: string;
    attendance: string;
    createdAt: string;
    programId: string;
    isVip?: boolean;
    zoneName?: string;
    couplePhoto?: string;
  }>;
  activeEvents: Array<{
    id: string;
    name: string;
    shortName: string;
    date: string;
    time: string;
    status: string;
    city: string;
    venue: string;
    capacity: number;
  }>;
}

export interface DashboardFilterParams {
  eventId?: string;
  dateRange?: string;
  startDate?: string;
  endDate?: string;
}

export interface PassViewAuditLog {
  id: string;
  viewerPhone: string;
  viewerEmail: string | null;
  inquiryId: string;
  coupleName: string;
  registeredPhone: string;
  eventId: string;
  ip: string;
  userAgent: string;
  createdAt: string;
}

export interface PassViewAuditResponse {
  success: boolean;
  logs: PassViewAuditLog[];
  total: number;
  page: number;
  pages: number;
}

export const dashboardApi = {
  async getAdminDashboard(params?: string | DashboardFilterParams): Promise<DashboardSummary> {
    let query = '';
    if (typeof params === 'string') {
      if (params && params !== 'all') {
        query = `?eventId=${encodeURIComponent(params)}`;
      }
    } else if (params) {
      const q = new URLSearchParams();
      if (params.eventId && params.eventId !== 'all') q.set('eventId', params.eventId);
      if (params.dateRange && params.dateRange !== 'all') q.set('dateRange', params.dateRange);
      if (params.startDate) q.set('startDate', params.startDate);
      if (params.endDate) q.set('endDate', params.endDate);
      const str = q.toString();
      if (str) query = `?${str}`;
    }
    return apiClient<DashboardSummary>(`/api/admin/dashboard${query}`);
  },

  async getSuperAdminDashboard(): Promise<any> {
    return apiClient<any>('/api/super-admin/dashboard');
  },

  async getPassViewAuditLogs(params?: {
    eventId?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<PassViewAuditResponse> {
    const q = new URLSearchParams();
    if (params?.eventId && params.eventId !== 'all') q.set('eventId', params.eventId);
    if (params?.search) q.set('search', params.search);
    if (params?.page) q.set('page', String(params.page));
    if (params?.limit) q.set('limit', String(params.limit));
    const str = q.toString();
    return apiClient<PassViewAuditResponse>(`/api/admin/audit/pass-views${str ? `?${str}` : ''}`);
  }
};
