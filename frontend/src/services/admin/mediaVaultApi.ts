import { apiClient } from '../apiClient';

export interface MediaVaultStats {
  totalPhotos: number;
  r2Active: number;
  cloudinaryLegacy: number;
  driveArchived: number;
  driveQueued: number;
  overallR2Percent: number;
  pendingMigrationCount: number;
}

export interface MediaVaultEventBreakdown {
  eventId: string;
  eventName: string;
  totalRegistrations: number;
  photosCount: number;
  r2Count: number;
  cloudinaryCount: number;
  driveCount: number;
  migrationPercent: number;
}

export interface MediaVaultOverviewResponse {
  success: boolean;
  stats: MediaVaultStats;
  events: MediaVaultEventBreakdown[];
}

export interface VaultCouplePhotoItem {
  id: string;
  inquiryId: string;
  coupleName: string;
  phone: string;
  eventId: string;
  eventName: string;
  eventDate?: string;
  provider: 'R2' | 'CLOUDINARY' | 'DRIVE_ARCHIVE';
  thumbnailUrl: string;
  viewUrl: string;
  rawPhoto: string;
  isR2Migrated: boolean;
  hasDriveBackup: boolean;
  driveFileId?: string | null;
  createdAt?: string;
}

export interface VaultPhotosResponse {
  success: boolean;
  photos: VaultCouplePhotoItem[];
  total: number;
  page: number;
  totalPages: number;
  limit: number;
}

export interface BatchMigrationResult {
  success: boolean;
  totalFound: number;
  successCount: number;
  failedCount: number;
  remainingCount: number;
  details: Array<{ inquiryId: string; status: string; error?: string }>;
}

export const mediaVaultApi = {
  /**
   * Get media vault overview and live storage breakdown
   */
  async getOverview(authPassword?: string): Promise<MediaVaultOverviewResponse> {
    return apiClient<MediaVaultOverviewResponse>('/api/super-admin/media/vault/overview', {
      authPassword,
      skipCache: true
    });
  },

  /**
   * Query unified couple photos across all past & present events
   */
  async getPhotos(
    params: {
      page?: number;
      limit?: number;
      eventId?: string;
      provider?: string;
      search?: string;
    } = {},
    authPassword?: string
  ): Promise<VaultPhotosResponse> {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.eventId && params.eventId !== 'all') query.set('eventId', params.eventId);
    if (params.provider && params.provider !== 'all') query.set('provider', params.provider);
    if (params.search && params.search.trim()) query.set('search', params.search.trim());

    return apiClient<VaultPhotosResponse>(`/api/super-admin/media/vault/photos?${query.toString()}`, {
      authPassword,
      skipCache: true
    });
  },

  /**
   * Migrate a single couple photo from Cloudinary / Drive to Cloudflare R2
   */
  async migrateOne(inquiryId: string, authPassword?: string): Promise<{ success: boolean; message: string }> {
    return apiClient<{ success: boolean; message: string }>(
      `/api/super-admin/media/vault/migrate-one/${encodeURIComponent(inquiryId)}`,
      {
        method: 'POST',
        authPassword
      }
    );
  },

  /**
   * Execute batch migration of Cloudinary / Drive photos to Cloudflare R2
   */
  async migrateBatch(
    payload: { limit?: number; eventId?: string } = {},
    authPassword?: string
  ): Promise<BatchMigrationResult> {
    return apiClient<BatchMigrationResult>('/api/super-admin/media/vault/migrate-batch', {
      method: 'POST',
      authPassword,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  }
};
