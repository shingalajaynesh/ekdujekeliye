import { apiClient } from './apiClient';
import { BioLinkProfile, BioLinkPublicData } from '../types/bioLink';

export const bioLinkApi = {
  async getPublicLinks(): Promise<BioLinkPublicData> {
    const res = await apiClient<{ success: boolean; data: BioLinkPublicData }>('/api/bio-links', {
      skipCache: true
    });
    return res.data;
  },

  async getAdminConfig(): Promise<BioLinkProfile> {
    const res = await apiClient<{ success: boolean; config: BioLinkProfile }>('/api/admin/bio-links', {
      skipCache: true
    });
    return res.config;
  },

  async updateAdminConfig(payload: Partial<BioLinkProfile>): Promise<BioLinkProfile> {
    const res = await apiClient<{ success: boolean; config: BioLinkProfile; message?: string }>('/api/admin/bio-links', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    return res.config;
  },

  async syncLiveEvents(): Promise<{ addedCount: number; totalLinks: number; config: BioLinkProfile }> {
    const res = await apiClient<{ success: boolean; addedCount: number; totalLinks: number; config: BioLinkProfile }>(
      '/api/admin/bio-links/sync-events',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      }
    );
    return res;
  },

  async uploadImage(dataUrl: string, fileName?: string): Promise<{ success: boolean; url: string; message?: string }> {
    return apiClient<{ success: boolean; url: string; message?: string }>('/api/admin/bio-links/upload-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl, fileName })
    });
  },

  async recordClick(linkId: string): Promise<void> {
    try {
      await fetch(`/api/bio-links/${encodeURIComponent(linkId)}/click`, {
        method: 'POST',
        keepalive: true
      });
    } catch {
      // Ignore click record failures silently
    }
  }
};
