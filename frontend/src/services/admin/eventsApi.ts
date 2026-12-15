import { apiClient } from '../apiClient';
import { Program } from '../../types/event';

export const eventsApi = {
  async getEvents(): Promise<Program[]> {
    return apiClient<Program[]>('/api/programs');
  },

  async getEventOptions(): Promise<Program[]> {
    return apiClient<Program[]>('/api/admin/events/options');
  },

  async getEventsSummary(): Promise<Program[]> {
    return apiClient<Program[]>('/api/admin/events/summary', { skipCache: true });
  },

  async createEvent(eventData: Partial<Program>): Promise<Program> {
    return apiClient<Program>('/api/programs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(eventData)
    });
  },

  async updateEvent(id: string, eventData: Partial<Program>): Promise<Program> {
    return apiClient<Program>(`/api/programs/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(eventData)
    });
  },

  async duplicateEvent(id: string): Promise<{ success: boolean; message: string; program: Program }> {
    return apiClient<{ success: boolean; message: string; program: Program }>(`/api/programs/${id}/duplicate`, {
      method: 'POST'
    });
  },

  async uploadCardTemplate(id: string, file: File): Promise<{ success: boolean; message: string; cardTemplate: string; program: Program }> {
    const formData = new FormData();
    formData.append('templateFile', file);
    return apiClient<{ success: boolean; message: string; cardTemplate: string; program: Program }>(`/api/programs/${id}/upload-template`, {
      method: 'POST',
      body: formData
    });
  },

  async uploadEventAsset(
    id: string | undefined,
    file: File,
    assetType: 'heroImage' | 'posterImage' | 'speakerImage' | 'cardTemplate'
  ): Promise<{
    success: boolean;
    message: string;
    url: string;
    assetType: string;
    detectedMetrics?: {
      heartX: number;
      heartY: number;
      heartWidth: number;
      heartHeight: number;
      photoShape: 'heart' | 'circle' | 'rectangle';
      idBoxX: number | null;
      idBoxY: number | null;
      idBoxWidth: number | null;
      idBoxHeight: number | null;
    } | null;
  }> {
    const formData = new FormData();
    formData.append('assetFile', file);
    formData.append('assetType', assetType);
    const endpoint = id && id !== 'new' ? `/api/programs/${id}/upload-asset` : '/api/programs/upload-asset';
    return apiClient<{
      success: boolean;
      message: string;
      url: string;
      assetType: string;
      detectedMetrics?: {
        heartX: number;
        heartY: number;
        heartWidth: number;
        heartHeight: number;
        photoShape: 'heart' | 'circle' | 'rectangle';
        idBoxX: number | null;
        idBoxY: number | null;
        idBoxWidth: number | null;
        idBoxHeight: number | null;
      } | null;
    }>(endpoint, {
      method: 'POST',
      body: formData
    });
  },

  /** Server-drawn invitation card (exactly what couples receive) from unsaved editor settings. Nothing is saved. */
  async previewCard(id: string, settings: Partial<Program> & { inquiryId?: string }): Promise<{ image: string; couple: string }> {
    return apiClient<{ image: string; couple: string }>(`/api/programs/${id}/card-preview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings)
    });
  },

  async updateEventVisibility(id: string, visibility: { visibleToStaff?: boolean; visibleToAdmin?: boolean; visibleToPublic?: boolean }): Promise<{ success: boolean; message: string; event: any }> {
    return apiClient<{ success: boolean; message: string; event: any }>(`/api/events/${id}/visibility`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(visibility)
    });
  },

  async deleteEvent(id: string): Promise<{ success: boolean; message: string }> {
    return apiClient<{ success: boolean; message: string }>(`/api/programs/${id}`, {
      method: 'DELETE'
    });
  }
};
