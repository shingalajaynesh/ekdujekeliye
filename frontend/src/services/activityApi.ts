import { apiClient, clearApiClientCache } from './apiClient';
import type { CouplePortalSettings } from './attendeeApi';
export type ActivityType = 'TASK' | 'TIMER' | 'DATE' | 'APPRECIATION' | 'MEMORY' | 'CHOICE' | 'JOURNEY' | 'REFLECTION';
export type ActivityState = 'IN_PROGRESS' | 'PAUSED' | 'SKIPPED' | 'COMPLETED';
export interface ActivityProgress {
  state: ActivityState;
  responses: string[];
  checkedSteps: number[];
  choice: number | null;
  planDate: string;
  elapsedSeconds: number;
  revision: number;
  completedAt?: string | null;
  isCompleted?: boolean;
  activityVersion?: number;
  activitySnapshot?: ActivityItem;
}
export interface ActivityTranslation {
  title?: string;
  description?: string;
  mentorNote?: string;
  steps?: string[];
  options?: string[];
  promptQuestions?: string[];
}
export interface ActivityItem {
  id: string;
  title: string;
  description: string;
  targetAudience: 'COUPLE' | 'HUSBAND' | 'WIFE';
  category: 'PRE_SEMINAR' | 'WORKSHOP_STAGE' | 'POST_SEMINAR_7DAY' | 'DAILY_BONDING';
  estimatedMinutes: number;
  mentorNote: string;
  eventId: string;
  type: ActivityType;
  steps: string[];
  options: string[];
  promptQuestions: string[];
  publicationStatus: 'DRAFT' | 'PUBLISHED' | 'PAUSED' | 'ARCHIVED';
  availableFrom?: string | null;
  availableUntil?: string | null;
  version: number;
  isActive: boolean;
  sortOrder: number;
  isCompleted?: boolean;
  userResponse?: ActivityProgress | null;
  totalCompletions?: number;
  translations?: {
    gu?: ActivityTranslation;
    hi?: ActivityTranslation;
  };
}
export interface ActivityListResponse { success: boolean; activities: ActivityItem[]; count: number; hasMore: boolean; page: number }
export interface ActivityHistoryItem { id: string; title: string; state: string; responses: string[]; completedAt: string | null; legacy: boolean }
const json = (method: string, body: unknown) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
export const activityApi = {
  getPortalSettings: () => apiClient<{ success: boolean; data: CouplePortalSettings }>('/api/activities/admin/portal-settings', { skipCache: true }),
  savePortalSettings: async (body: CouplePortalSettings) => {
    const res = await apiClient<{ success: boolean; data: CouplePortalSettings }>('/api/activities/admin/portal-settings', json('PUT', body));
    clearApiClientCache();
    return res;
  },
  getActivities: (inquiryId: string, page = 1) => apiClient<ActivityListResponse>(`/api/activities?inquiryId=${encodeURIComponent(inquiryId)}&page=${page}`),
  getHistory: (inquiryId: string, page = 1) => apiClient<{ success: boolean; data: ActivityHistoryItem[]; hasMore: boolean }>(`/api/activities/history?inquiryId=${encodeURIComponent(inquiryId)}&page=${page}`),
  respondActivity: async (body: ActivityProgress & { activityId: string; inquiryId: string }) => {
    const res = await apiClient<{ success: boolean; response: ActivityProgress }>('/api/activities/respond', json('POST', body));
    clearApiClientCache();
    return res;
  },
  getAdminActivities: (eventId = 'all', page = 1) => apiClient<ActivityListResponse>(`/api/activities/admin?eventId=${encodeURIComponent(eventId)}&page=${page}`, { skipCache: true }),
  createActivity: async (body: Partial<ActivityItem>) => {
    const res = await apiClient<{ success: boolean; activity: ActivityItem }>('/api/activities/admin', json('POST', body));
    clearApiClientCache();
    return res;
  },
  updateActivity: async (id: string, body: Partial<ActivityItem>) => {
    const res = await apiClient<{ success: boolean; activity: ActivityItem }>(`/api/activities/admin/${encodeURIComponent(id)}`, json('PUT', body));
    clearApiClientCache();
    return res;
  },
  toggleActivity: async (id: string, publicationStatus: 'PUBLISHED' | 'PAUSED', version: number) => {
    const res = await apiClient(`/api/activities/admin/${encodeURIComponent(id)}/toggle`, json('PATCH', { publicationStatus, version }));
    clearApiClientCache();
    return res;
  },
  deleteActivity: async (id: string, version: number) => {
    const res = await apiClient(`/api/activities/admin/${encodeURIComponent(id)}`, json('DELETE', { version }));
    clearApiClientCache();
    return res;
  }
};
