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

export interface DashboardSummary {
  stats: {
    total: number;
    approved: number;
    pending: number;
    inquiry?: number;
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
  }
};
