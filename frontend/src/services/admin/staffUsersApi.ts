import { apiClient } from '../apiClient';

export interface FeatureCatalogItem {
  key: string;
  label: string;
  gujaratiLabel?: string;
  category: string;
  kind: 'module' | 'action';
  icon?: string;
  description?: string;
  defaultByRole?: {
    STAFF?: boolean;
    EVENT_ADMIN?: boolean;
    SUPER_ADMIN?: boolean;
  };
  sensitive?: boolean;
  isCustom?: boolean;
}

export interface LoginMethodCatalogItem {
  key: string;
  label: string;
  description: string;
}

export interface AllowedLoginMethods {
  whatsappOtp: boolean;
  emailOtp: boolean;
  googleOAuth: boolean;
  emailPassword: boolean;
  quickPin: boolean;
  passkey: boolean;
  [key: string]: boolean;
}

export interface StaffUserWindowStatus {
  allowed: boolean;
  reason: string;
  message?: string;
  startsAt?: string;
  expiredAt?: string;
  remainingMs?: number | null;
}

export interface StaffUserItem {
  id: string;
  name: string;
  phone: string;
  email?: string;
  role: 'STAFF' | 'EVENT_ADMIN' | 'SUPER_ADMIN';
  status: 'ACTIVE' | 'SUSPENDED';
  eventAccessMode?: 'ALL' | 'SELECTED';
  assignedEvents: string[];
  features: Record<string, boolean>;
  effectiveFeatures?: Record<string, boolean>;
  activeTempFeatures?: Record<string, string>;
  featureExpiries?: Record<string, string>;
  accessMode?: 'PERMANENT' | 'TEMPORARY';
  accessStartsAt?: string | null;
  accessExpiresAt?: string | null;
  accessExpiryNote?: string;
  windowStatus?: StaffUserWindowStatus;
  allowedLoginMethods?: AllowedLoginMethods;
  tokenVersion?: number;
  hasQuickPin?: boolean;
  passkeyCount?: number;
  lastLoginAt?: string | null;
  lastLoginIp?: string | null;
  lastLoginLocation?: string | null;
  lastUnlockedAt?: string | null;
  lastActiveAt?: string | null;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StaffUsersListResponse {
  success: boolean;
  users: StaffUserItem[];
  count: number;
  featureCatalog: FeatureCatalogItem[];
  loginMethods: LoginMethodCatalogItem[];
  globalFeatureFlags: Record<string, boolean>;
  roleFeatureTemplates: Record<string, Record<string, boolean>>;
  customFeatureDefinitions: FeatureCatalogItem[];
}

export const staffUsersApi = {
  getStaffUsers: async (): Promise<StaffUsersListResponse> => {
    return apiClient<StaffUsersListResponse>('/api/admin/staff-users', { skipCache: true });
  },

  createStaffUser: async (payload: {
    name: string;
    phone: string;
    email?: string;
    role: 'STAFF' | 'EVENT_ADMIN';
    eventAccessMode?: 'ALL' | 'SELECTED';
    assignedEvents?: string[];
    features?: Record<string, boolean>;
    featureExpiries?: Record<string, string>;
    accessMode?: 'PERMANENT' | 'TEMPORARY';
    accessStartsAt?: string | null;
    accessExpiresAt?: string | null;
    accessExpiryNote?: string;
    allowedLoginMethods?: Partial<AllowedLoginMethods>;
    notes?: string;
  }): Promise<{ success: boolean; user: StaffUserItem; message: string }> => {
    return apiClient('/api/admin/staff-users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  },

  updateStaffUser: async (
    userId: string,
    payload: {
      name?: string;
      phone?: string;
      email?: string;
      role?: 'STAFF' | 'EVENT_ADMIN';
      status?: 'ACTIVE' | 'SUSPENDED';
      eventAccessMode?: 'ALL' | 'SELECTED';
      assignedEvents?: string[];
      features?: Record<string, boolean>;
      featureExpiries?: Record<string, string | null>;
      accessMode?: 'PERMANENT' | 'TEMPORARY';
      accessStartsAt?: string | null;
      accessExpiresAt?: string | null;
      accessExpiryNote?: string;
      allowedLoginMethods?: Partial<AllowedLoginMethods>;
      notes?: string;
      resetQuickPin?: boolean;
      clearPasskeys?: boolean;
      revokeSessions?: boolean;
    }
  ): Promise<{ success: boolean; user: StaffUserItem; message: string }> => {
    return apiClient(`/api/admin/staff-users/${encodeURIComponent(userId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  },

  toggleFeature: async (
    userId: string,
    featureKey: string,
    enabled: boolean,
    options?: { expiresInMinutes?: number; expiresAt?: string; clearExpiry?: boolean }
  ): Promise<{
    success: boolean;
    features: Record<string, boolean>;
    effectiveFeatures?: Record<string, boolean>;
    activeTempFeatures?: Record<string, string>;
    featureExpiries?: Record<string, string>;
    user?: StaffUserItem;
    message: string;
  }> => {
    const body = options
      ? { featureKey, enabled, ...options }
      : { [featureKey]: enabled };
    return apiClient(`/api/admin/staff-users/${encodeURIComponent(userId)}/features`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
  },

  updateAssignedEvents: async (
    userId: string,
    payload: string[] | { eventAccessMode: 'ALL' | 'SELECTED'; assignedEvents: string[] }
  ): Promise<{
    success: boolean;
    eventAccessMode?: 'ALL' | 'SELECTED';
    assignedEvents: string[];
    user?: StaffUserItem;
    message: string;
  }> => {
    const body = Array.isArray(payload) ? { assignedEvents: payload } : payload;
    return apiClient(`/api/admin/staff-users/${encodeURIComponent(userId)}/events`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
  },

  updateAccessTiming: async (
    userId: string,
    payload: {
      accessMode?: 'PERMANENT' | 'TEMPORARY';
      accessStartsAt?: string | null;
      accessExpiresAt?: string | null;
      accessExpiryNote?: string;
      presetMinutes?: number;
      extendMinutes?: number;
      revokeSessions?: boolean;
    }
  ): Promise<{ success: boolean; user: StaffUserItem; message: string }> => {
    return apiClient(`/api/admin/staff-users/${encodeURIComponent(userId)}/access-timing`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  },

  revokeSessions: async (
    userId: string,
    options: { clearPin?: boolean; clearPasskeys?: boolean } = {}
  ): Promise<{ success: boolean; user: StaffUserItem; tokenVersion: number; message: string }> => {
    return apiClient(`/api/admin/staff-users/${encodeURIComponent(userId)}/revoke-sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options)
    });
  },

  updateStatus: async (
    userId: string,
    status: 'ACTIVE' | 'SUSPENDED'
  ): Promise<{ success: boolean; status: string; user?: StaffUserItem; message: string }> => {
    return apiClient(`/api/admin/staff-users/${encodeURIComponent(userId)}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    });
  },

  deleteStaffUser: async (userId: string): Promise<{ success: boolean; message: string }> => {
    return apiClient(`/api/admin/staff-users/${encodeURIComponent(userId)}`, {
      method: 'DELETE'
    });
  },

  getFeatureConfig: async (): Promise<{
    success: boolean;
    catalog: FeatureCatalogItem[];
    loginMethods: LoginMethodCatalogItem[];
    globalFeatureFlags: Record<string, boolean>;
    roleFeatureTemplates: Record<string, Record<string, boolean>>;
    customFeatureDefinitions: FeatureCatalogItem[];
  }> => {
    return apiClient('/api/admin/feature-config', { skipCache: true });
  },

  updateFeatureConfig: async (payload: {
    globalFeatureFlags?: Record<string, boolean>;
    roleFeatureTemplates?: Record<string, Record<string, boolean>>;
    customFeatureDefinitions?: FeatureCatalogItem[];
  }): Promise<{
    success: boolean;
    catalog: FeatureCatalogItem[];
    globalFeatureFlags: Record<string, boolean>;
    roleFeatureTemplates: Record<string, Record<string, boolean>>;
    customFeatureDefinitions: FeatureCatalogItem[];
    message: string;
  }> => {
    return apiClient('/api/admin/feature-config', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  }
};
