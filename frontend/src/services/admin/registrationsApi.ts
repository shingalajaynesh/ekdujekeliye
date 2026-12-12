import { apiClient } from '../apiClient';
import { Submission, SubmissionsResponse, DuplicateGroup } from '../../types/registration';

export interface GetSubmissionsParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  paymentStatus?: string;
  programId?: string;
  attendance?: string;
  isVip?: string;
  frameExportStatus?: string;
  sortBy?: string;
  sortOrder?: string;
  tier?: string;
  photo?: string;
  dateRange?: string;
  startDate?: string;
  endDate?: string;
  view?: 'frame_review';
  _t?: number;
  signal?: AbortSignal;
}

export interface FrameExportLogEntry {
  id: string;
  batchNumber: number | null;
  action: 'FRAME_BATCH_EXPORT' | 'FRAME_BATCH_RESET' | string;
  eventId: string | null;
  status: 'EXPORTED' | 'NOT_EXPORTED' | string;
  filename: string | null;
  format: string | null;
  exportedCount: number;
  totalAttempted: number;
  modifiedCount: number;
  failedIds: string[];
  inquiryIds: string[];
  note: string | null;
  actor: string;
  createdAt: string;
}

export interface FrameDuplicateEntry {
  inquiryId: string;
  husbandName?: string;
  wifeName?: string;
  surname?: string;
  couplePhoto?: string;
  photoThumbnailUrl?: string;
  frameExportStatus?: string;
  frameExportedAt?: string | null;
  frameExportBatch?: number | null;
  frameAdjusted?: boolean;
  latestBatchNumber?: number | null;
  latestFilename?: string | null;
  latestExportedAt?: string | null;
  latestActor?: string | null;
  exportCount: number;
}

export interface CheckFrameDuplicatesResponse {
  success: boolean;
  totalChecked: number;
  duplicatesCount: number;
  freshCount: number;
  freshIds: string[];
  duplicates: FrameDuplicateEntry[];
}

export const registrationsApi = {
  async getSubmissions(params: GetSubmissionsParams = {}): Promise<SubmissionsResponse> {
    const query = new URLSearchParams();
    if (params.page) query.append('page', String(params.page));
    if (params.limit) query.append('limit', String(params.limit));
    if (params.search) query.append('search', params.search);
    if (params.status && params.status !== 'all') query.append('status', params.status);
    if (params.paymentStatus && params.paymentStatus !== 'all') query.append('paymentStatus', params.paymentStatus);
    if (params.programId && params.programId !== 'all') query.append('programId', params.programId);
    if (params.attendance && params.attendance !== 'all') query.append('attendance', params.attendance);
    if (params.isVip) query.append('isVip', params.isVip);
    if (params.frameExportStatus && params.frameExportStatus !== 'all') query.append('frameExportStatus', params.frameExportStatus);
    if (params.sortBy) query.append('sortBy', params.sortBy);
    if (params.sortOrder) query.append('sortOrder', params.sortOrder);
    if (params.tier && params.tier !== 'all') query.append('tier', params.tier);
    if (params.photo && params.photo !== 'all') query.append('photo', params.photo);
    if (params.dateRange && params.dateRange !== 'all') query.append('dateRange', params.dateRange);
    if (params.startDate) query.append('startDate', params.startDate);
    if (params.endDate) query.append('endDate', params.endDate);
    if (params.view) query.append('view', params.view);
    if (params._t) query.append('_t', String(params._t));

    const queryString = query.toString();
    return apiClient<SubmissionsResponse>(`/api/submissions${queryString ? `?${queryString}` : ''}`, {
      skipCache: true,
      signal: params.signal
    });
  },

  async getDuplicates(): Promise<DuplicateGroup[]> {
    return apiClient<DuplicateGroup[]>('/api/submissions/duplicates');
  },

  async getTrash(page: number = 1, limit: number = 10): Promise<SubmissionsResponse> {
    return apiClient<SubmissionsResponse>(`/api/submissions/trash?page=${page}&limit=${limit}`);
  },

  async approveSubmission(inquiryId: string, data?: { utr?: string }): Promise<{ success: boolean; submission: Submission }> {
    return apiClient(`/api/submissions/${inquiryId}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data || {})
    });
  },

  async rejectSubmission(inquiryId: string, reason?: string): Promise<{ success: boolean; submission: Submission }> {
    return apiClient(`/api/submissions/${inquiryId}/reject`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason })
    });
  },

  async markAttendance(inquiryId: string, attendance: 'present' | 'absent' | 'unmarked'): Promise<{ success: boolean }> {
    return apiClient(`/api/submissions/${inquiryId}/attendance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ attendance })
    });
  },

  async bulkUpdateAttendance(inquiryIds: string[], attendance: 'present' | 'absent' | 'unmarked'): Promise<{ success: boolean }> {
    return apiClient('/api/submissions/bulk-attendance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inquiryIds, attendance })
    });
  },

  async attendanceByAbsentees(programId: string, absentInquiryIds: string[]): Promise<{ success: boolean }> {
    return apiClient('/api/submissions/attendance-by-absentees', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ programId, absentInquiryIds })
    });
  },

  async bulkMove(inquiryIds: string[], targetProgramId: string): Promise<{ success: boolean; message: string }> {
    return apiClient('/api/submissions/bulk-move', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inquiryIds, targetProgramId })
    });
  },

  async softDelete(inquiryId: string): Promise<{ success: boolean }> {
    return apiClient(`/api/submissions/${inquiryId}`, { method: 'DELETE' });
  },

  async bulkDelete(inquiryIds: string[]): Promise<{ success: boolean }> {
    return apiClient('/api/submissions/bulk-delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inquiryIds })
    });
  },

  async restoreSubmission(inquiryId: string): Promise<{ success: boolean }> {
    return apiClient(`/api/submissions/${inquiryId}/restore`, { method: 'POST' });
  },

  async permanentDelete(inquiryId: string): Promise<{ success: boolean }> {
    return apiClient(`/api/submissions/${inquiryId}/permanent`, { method: 'DELETE' });
  },

  async updateSubmission(inquiryId: string, updateData: any, photoFile?: File | null): Promise<{ success: boolean; submission: Submission }> {
    if (photoFile) {
      const formData = new FormData();
      Object.keys(updateData).forEach((key) => {
        if (updateData[key] !== undefined && updateData[key] !== null) {
          formData.append(key, typeof updateData[key] === 'object' ? JSON.stringify(updateData[key]) : String(updateData[key]));
        }
      });
      formData.append('couplePhoto', photoFile);
      return apiClient(`/api/submissions/${inquiryId}`, {
        method: 'PUT',
        body: formData
      });
    }

    return apiClient(`/api/submissions/${inquiryId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updateData)
    });
  },

  async markFramesExported(
    inquiryIds: string[],
    batchNumber?: number,
    status: 'EXPORTED' | 'NOT_EXPORTED' = 'EXPORTED',
    meta?: {
      filename?: string;
      programId?: string;
      format?: string;
      failedIds?: string[];
      totalAttempted?: number;
      note?: string;
      reexportedIds?: string[];
      duplicateOverrideConfirmed?: boolean;
    }
  ): Promise<{ success: boolean; modifiedCount: number; batchNumber?: number; exportedAt: string; logId?: string | null }> {
    return apiClient('/api/submissions/mark-frame-exported', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inquiryIds, batchNumber, status, ...(meta || {}) })
    });
  },

  async checkFrameDuplicates(inquiryIds: string[]): Promise<CheckFrameDuplicatesResponse> {
    return apiClient('/api/submissions/check-frame-duplicates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inquiryIds }),
      skipCache: true
    });
  },

  async getFrameExportLogs(programId?: string, limit: number = 25): Promise<{ success: boolean; logs: FrameExportLogEntry[] }> {
    const query = new URLSearchParams();
    if (programId && programId !== 'all') query.append('programId', programId);
    if (limit) query.append('limit', String(limit));
    const qs = query.toString();
    return apiClient(`/api/submissions/frame-export-logs${qs ? `?${qs}` : ''}`, { skipCache: true });
  },

  async bulkUpdateFrameAlignments(alignments: Array<{ inquiryId: string; photoZoom: number; photoOffsetX: number; photoOffsetY: number; photoRotate?: number }>): Promise<{ success: boolean; modifiedCount: number }> {
    return apiClient('/api/submissions/bulk-alignments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ alignments })
    });
  },

  async ensureInvitationCardsBatch(
    inquiryIds: string[],
    skipMissingPhotos = true
  ): Promise<{
    success: boolean;
    cards: Array<{ inquiryId: string; invitationCardUrl: string; coupleName?: string }>;
    missingPhotoIds: string[];
    failedIds: string[];
  }> {
    return apiClient('/api/invitations/ensure-batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inquiryIds, skipMissingPhotos }),
      skipCache: true
    });
  },

  async createAdminRegistration(
    formData: FormData
  ): Promise<{ success: boolean; data: Submission; inquiryId: string; paymentUrl: string }> {
    return apiClient('/api/submissions/admin-create', {
      method: 'POST',
      body: formData
    });
  },

  async getUpgradeOptions(inquiryId: string): Promise<any> {
    return apiClient(`/api/submissions/${inquiryId}/upgrade-options`, { skipCache: true });
  },

  async adminUpgradeTier(
    inquiryId: string,
    data: {
      targetZoneId: string;
      paymentMode?: 'cash' | 'direct_upi' | 'complimentary' | 'other';
      utr?: string;
      adminNotes?: string;
      waiveDelta?: boolean;
      forceCapacityOverride?: boolean;
    }
  ): Promise<{ success: boolean; submission: Submission; message: string; deltaAmount: number }> {
    return apiClient(`/api/submissions/${inquiryId}/upgrade`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
  },

  async syncTierCode(
    inquiryId: string
  ): Promise<{
    success: boolean;
    migrated: boolean;
    oldInquiryId: string;
    newInquiryId: string;
    submission: Submission;
    message: string;
  }> {
    return apiClient(`/api/submissions/${inquiryId}/sync-tier-code`, {
      method: 'POST'
    });
  },

  async createUpgradeOrder(
    inquiryId: string,
    targetZoneId: string
  ): Promise<{
    success: boolean;
    orderId: string;
    amount: number;
    deltaAmount: number;
    currency: string;
    keyId: string;
    inquiryId: string;
    coupleName: string;
    fromTier: string;
    toTier: string;
  }> {
    return apiClient(`/api/payments/upgrade/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inquiryId, targetZoneId })
    });
  },

  async verifyUpgradePayment(data: {
    inquiryId: string;
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
    targetZoneId?: string;
  }): Promise<{
    success: boolean;
    inquiryId: string;
    oldInquiryId?: string | null;
    zoneId: string;
    zoneName: string;
    gate?: string;
    deltaAmount: number;
    totalAmount: number;
    submission?: Submission;
  }> {
    return apiClient(`/api/payments/upgrade/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
  },

  async updateUnpaidTier(
    inquiryId: string,
    targetZoneId: string
  ): Promise<{
    success: boolean;
    inquiryId: string;
    zoneId: string;
    zoneName: string;
    amount: number;
    gate?: string;
  }> {
    return apiClient(`/api/payments/upgrade/update-unpaid-tier`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inquiryId, targetZoneId })
    });
  }
};


