import { apiClient } from '../apiClient';
import {
  InfluencerFormData,
  InfluencersApiResponse,
  SingleInfluencerApiResponse,
  WorkflowStage,
  PostStatus,
  ShootStatus,
  EditingStatus
} from '../../types/influencer';

export interface GetInfluencersParams {
  eventId?: string;
  stage?: WorkflowStage | 'ALL';
  postStatus?: PostStatus | 'ALL';
  search?: string;
  page?: number;
  limit?: number;
}

export const influencerApi = {
  /**
   * Fetches paginated influencer videos and workflow metrics
   */
  async getInfluencers(params: GetInfluencersParams = {}): Promise<InfluencersApiResponse> {
    const query = new URLSearchParams();
    if (params.eventId && params.eventId !== 'all') {
      query.append('eventId', params.eventId);
    }
    if (params.stage && params.stage !== 'ALL') {
      query.append('stage', params.stage);
    }
    if (params.postStatus && params.postStatus !== 'ALL') {
      query.append('postStatus', params.postStatus);
    }
    if (params.search && params.search.trim()) {
      query.append('search', params.search.trim());
    }
    if (params.page) {
      query.append('page', String(params.page));
    }
    if (params.limit) {
      query.append('limit', String(params.limit));
    }

    const qs = query.toString();
    const endpoint = `/api/super-admin/influencers${qs ? `?${qs}` : ''}`;

    return apiClient<InfluencersApiResponse>(endpoint, {
      skipCache: true
    });
  },

  /**
   * Fetches pipeline KPI statistics
   */
  async getStats(eventId?: string): Promise<{ success: boolean; data: any }> {
    const query = eventId && eventId !== 'all' ? `?eventId=${encodeURIComponent(eventId)}` : '';
    return apiClient(`/api/super-admin/influencers/stats${query}`, {
      skipCache: true
    });
  },

  /**
   * Creates a new influencer invitation video record
   */
  async createInfluencer(data: InfluencerFormData): Promise<SingleInfluencerApiResponse> {
    return apiClient<SingleInfluencerApiResponse>('/api/super-admin/influencers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
  },

  /**
   * Updates an existing influencer invitation record
   */
  async updateInfluencer(id: string, data: Partial<InfluencerFormData>): Promise<SingleInfluencerApiResponse> {
    return apiClient<SingleInfluencerApiResponse>(`/api/super-admin/influencers/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
  },

  /**
   * Fast status updater for inline table actions
   */
  async quickUpdateStatus(
    id: string,
    updates: {
      shootStatus?: ShootStatus;
      editingStatus?: EditingStatus;
      postStatus?: PostStatus;
      videoLink?: string;
    }
  ): Promise<SingleInfluencerApiResponse> {
    return apiClient<SingleInfluencerApiResponse>(`/api/super-admin/influencers/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    });
  },

  /**
   * Deletes an influencer record
   */
  async deleteInfluencer(id: string): Promise<{ success: boolean; message: string }> {
    return apiClient<{ success: boolean; message: string }>(`/api/super-admin/influencers/${id}`, {
      method: 'DELETE'
    });
  }
};
