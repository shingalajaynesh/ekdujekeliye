import { apiClient } from '../apiClient';
import { EventCardAdminResponse, EventCardData } from '../../types/eventCard';

export const eventCardAdminApi = {
  /**
   * Fetch all event cards + aggregated analytics for Admin & Super Admin
   */
  async getEventCards(authPassword?: string): Promise<EventCardAdminResponse> {
    return apiClient<EventCardAdminResponse>('/api/admin/event-cards', {
      authPassword,
      skipCache: true
    });
  },

  /**
   * Upload custom frame image (PNG)
   */
  async uploadFrameImage(
    dataUrl: string,
    fileName?: string,
    authPassword?: string
  ): Promise<{
    success: boolean;
    url: string;
    frameWidth?: number;
    frameHeight?: number;
    archGeometry?: EventCardData['archGeometry'];
    message: string;
  }> {
    return apiClient<{
      success: boolean;
      url: string;
      frameWidth?: number;
      frameHeight?: number;
      archGeometry?: EventCardData['archGeometry'];
      message: string;
    }>('/api/admin/event-cards/upload-frame', {
      method: 'POST',
      authPassword,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl, fileName })
    });
  },

  /**
   * Create a new event card
   */
  async createEventCard(data: Partial<EventCardData>, authPassword?: string): Promise<{ success: boolean; card: EventCardData; message: string }> {
    return apiClient<{ success: boolean; card: EventCardData; message: string }>('/api/admin/event-cards', {
      method: 'POST',
      authPassword,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
  },

  /**
   * Update an existing event card
   */
  async updateEventCard(id: string, data: Partial<EventCardData>, authPassword?: string): Promise<{ success: boolean; card: EventCardData; message: string }> {
    return apiClient<{ success: boolean; card: EventCardData; message: string }>(`/api/admin/event-cards/${id}`, {
      method: 'PUT',
      authPassword,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
  },

  /**
   * Delete an event card
   */
  async deleteEventCard(id: string, authPassword?: string): Promise<{ success: boolean; message: string }> {
    return apiClient<{ success: boolean; message: string }>(`/api/admin/event-cards/${id}`, {
      method: 'DELETE',
      authPassword
    });
  }
};
