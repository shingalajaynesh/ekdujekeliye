import { apiClient } from '../apiClient';
import {
  FreeSeatLinkItem,
  FreeSeatStats,
  FreeSeatRegistrationItem,
  FreeSeatResolvedLink,
  FreeSeatLinkType,
  FreeSeatStatus
} from '../../types/freeSeats';

export interface FreeSeatsApiResponse {
  success: boolean;
  links: FreeSeatLinkItem[];
  stats: FreeSeatStats;
  error?: string;
}

export interface SingleFreeSeatApiResponse {
  success: boolean;
  link: FreeSeatLinkItem;
  message?: string;
  error?: string;
}

export interface FreeSeatRegistrationsApiResponse {
  success: boolean;
  link: FreeSeatLinkItem;
  registrations: FreeSeatRegistrationItem[];
  error?: string;
}

export const freeSeatsApi = {
  /**
   * Fetches all free seat links and metrics for super admin
   */
  async getLinks(programId = 'all', includeClosed = false): Promise<FreeSeatsApiResponse> {
    const params = new URLSearchParams();
    if (programId && programId !== 'all') params.set('programId', programId);
    if (includeClosed) params.set('includeClosed', 'true');
    const query = params.toString() ? `?${params.toString()}` : '';
    return apiClient<FreeSeatsApiResponse>(`/api/admin/free-seats${query}`, {
      skipCache: true
    });
  },

  /**
   * Creates a new free seat link
   */
  async createLink(data: {
    name: string;
    code?: string;
    programId: string;
    linkType?: FreeSeatLinkType;
    targetZoneId?: string;
    allowAnyTier?: boolean;
    allowedTiers?: string[];
    maxSeats?: number;
    notes?: string;
  }): Promise<SingleFreeSeatApiResponse> {
    return apiClient<SingleFreeSeatApiResponse>('/api/admin/free-seats', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  /**
   * Batch creates up to 50 Special VVIP Guest invitation links
   */
  async createBatchVvipLinks(data: {
    programId?: string;
    count?: number;
  }): Promise<{ success: boolean; message: string; links: FreeSeatLinkItem[] }> {
    return apiClient('/api/admin/free-seats/batch-vvip', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  /**
   * Updates an existing free seat link
   */
  async updateLink(id: string, data: {
    name?: string;
    status?: FreeSeatStatus;
    maxSeats?: number;
    notes?: string;
    targetZoneId?: string;
    linkType?: FreeSeatLinkType;
    allowAnyTier?: boolean;
    allowedTiers?: string[];
  }): Promise<SingleFreeSeatApiResponse> {
    return apiClient<SingleFreeSeatApiResponse>(`/api/admin/free-seats/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  },

  /**
   * Deletes a free seat link
   */
  async deleteLink(id: string): Promise<{ success: boolean; message?: string; error?: string }> {
    return apiClient<{ success: boolean; message?: string; error?: string }>(`/api/admin/free-seats/${id}`, {
      method: 'DELETE'
    });
  },

  /**
   * Fetches couples registered through this free seat link
   */
  async getLinkRegistrations(id: string): Promise<FreeSeatRegistrationsApiResponse> {
    return apiClient<FreeSeatRegistrationsApiResponse>(`/api/admin/free-seats/${id}/registrations`, {
      skipCache: true
    });
  },

  /**
   * Public: Resolves free seat link code for registration form
   */
  async resolveLink(code: string): Promise<FreeSeatResolvedLink> {
    return apiClient<FreeSeatResolvedLink>(`/api/free-seats/resolve?code=${encodeURIComponent(code)}`, {
      skipCache: true
    });
  }
};
