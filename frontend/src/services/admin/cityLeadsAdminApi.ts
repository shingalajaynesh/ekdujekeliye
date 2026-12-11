import { apiClient, resolveStoredAuthToken } from '../apiClient';
import { API_BASE_URL } from '../../config';
import {
  AdminCityLeadsOverviewResponse,
  CityLeadRecord,
  CityLeadStatus
} from '../../types/cityLeads';

export interface CityLeadsFilterParams {
  state?: string;
  city?: string;
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export const cityLeadsAdminApi = {
  async getOverview(params: CityLeadsFilterParams = {}): Promise<AdminCityLeadsOverviewResponse> {
    const query = new URLSearchParams();
    if (params.state && params.state !== 'all') query.set('state', params.state);
    if (params.city && params.city !== 'all') query.set('city', params.city);
    if (params.status && params.status !== 'all') query.set('status', params.status);
    if (params.search && params.search.trim()) query.set('search', params.search.trim());
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    const qs = query.toString();

    return apiClient(`/api/admin/city-leads${qs ? `?${qs}` : ''}`, {
      skipCache: true
    });
  },

  async updateLead(
    id: string,
    payload: { status?: CityLeadStatus; adminNotes?: string; matchedEventId?: string | null }
  ): Promise<{ success: boolean; message?: string; lead: CityLeadRecord }> {
    return apiClient(`/api/admin/city-leads/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  },

  async deleteLead(id: string): Promise<{ success: boolean; message?: string }> {
    return apiClient(`/api/super-admin/city-leads/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
  },

  async exportCsv(params: Omit<CityLeadsFilterParams, 'page' | 'limit'> = {}): Promise<Blob> {
    const query = new URLSearchParams();
    if (params.state && params.state !== 'all') query.set('state', params.state);
    if (params.city && params.city !== 'all') query.set('city', params.city);
    if (params.status && params.status !== 'all') query.set('status', params.status);
    if (params.search && params.search.trim()) query.set('search', params.search.trim());
    const qs = query.toString();

    const token = resolveStoredAuthToken();
    const headers: Record<string, string> = { Accept: 'text/csv' };
    if (token) {
      headers['Authorization'] = token.startsWith('Bearer ') ? token : `Bearer ${token}`;
    }

    const res = await fetch(`${API_BASE_URL}/api/admin/city-leads/export${qs ? `?${qs}` : ''}`, {
      headers
    });
    if (!res.ok) {
      throw new Error(`Export failed with status ${res.status}`);
    }
    return res.blob();
  }
};
