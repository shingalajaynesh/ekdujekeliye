import { apiClient } from '../apiClient';
import {
  TrackingLink,
  TrackingLinkStats,
  TrackingRegistrationItem,
  PublicTrackingPartner,
  ResolvedTrackingInfo
} from '../../types/tracking';

export interface TrackingLinksApiResponse {
  success: boolean;
  links: TrackingLink[];
  stats: TrackingLinkStats;
}

export interface SingleTrackingLinkApiResponse {
  success: boolean;
  link: TrackingLink;
  message?: string;
}

export interface TrackingRegistrationsResponse {
  success: boolean;
  link: TrackingLink;
  registrations: TrackingRegistrationItem[];
}

export const trackingLinkApi = {
  /**
   * Fetches all tracking links and aggregated stats for admin
   */
  async getLinks(programId = 'prog-25oct-mega-seminar-2026'): Promise<TrackingLinksApiResponse> {
    return apiClient<TrackingLinksApiResponse>(`/api/admin/tracking-links?programId=${encodeURIComponent(programId)}`, {
      skipCache: true
    });
  },

  /**
   * Fetches registered couples for a specific tracking link
   */
  async getLinkRegistrations(id: string): Promise<TrackingRegistrationsResponse> {
    return apiClient<TrackingRegistrationsResponse>(`/api/admin/tracking-links/${id}/registrations`, {
      skipCache: true
    });
  },

  /**
   * Creates a new tracking link
   */
  async createLink(data: {
    name: string;
    code: string;
    phone?: string;
    programId?: string;
    targetZoneId?: string;
    allowedTiers?: string[];
    notes?: string;
  }): Promise<SingleTrackingLinkApiResponse> {
    return apiClient<SingleTrackingLinkApiResponse>('/api/admin/tracking-links', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      skipCache: true
    });
  },

  /**
   * Updates an existing tracking link
   */
  async updateLink(
    id: string,
    data: {
      name?: string;
      phone?: string;
      status?: 'ACTIVE' | 'INACTIVE';
      notes?: string;
      targetZoneId?: string;
      allowedTiers?: string[];
    }
  ): Promise<SingleTrackingLinkApiResponse> {
    return apiClient<SingleTrackingLinkApiResponse>(`/api/admin/tracking-links/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      skipCache: true
    });
  },

  /**
   * Deletes a tracking link
   */
  async deleteLink(id: string): Promise<{ success: boolean; message: string }> {
    return apiClient<{ success: boolean; message: string }>(`/api/admin/tracking-links/${id}`, {
      method: 'DELETE',
      skipCache: true
    });
  },

  /**
   * Public: Resolve tracking code during registration form load
   */
  async resolveTrackingCode(code: string): Promise<{
    success: boolean;
    isTrackingLink: boolean;
    trackingLink?: ResolvedTrackingInfo;
    error?: string;
  }> {
    const res = await fetch(`/api/public/tracking/resolve?code=${encodeURIComponent(code)}`);
    return res.json();
  },

  /**
   * Public: Get public partner tracking stats for live scoreboard
   */
  async getPublicStats(code: string): Promise<{
    success: boolean;
    partner?: PublicTrackingPartner;
    error?: string;
  }> {
    const res = await fetch(`/api/public/tracking/${encodeURIComponent(code)}`);
    return res.json();
  }
};
