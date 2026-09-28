import { apiClient } from '../apiClient';

export interface StaffUserItem {
  id: string;
  name: string;
  phone: string;
  email?: string;
  role: 'STAFF' | 'EVENT_ADMIN' | 'SUPER_ADMIN';
  status: 'ACTIVE' | 'SUSPENDED';
  assignedEvents: string[];
  features: {
    scanner: boolean;
    registrations: boolean;
    vip_passes: boolean;
    whatsapp: boolean;
    whatsapp_inbox: boolean;
    whatsapp_broadcast: boolean;
    finance: boolean;
    feedback: boolean;
    activities: boolean;
    settings: boolean;
    [key: string]: boolean;
  };
  hasQuickPin?: boolean;
  passkeyCount?: number;
  lastLoginAt?: string;
  lastUnlockedAt?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export const staffUsersApi = {
  getStaffUsers: async (): Promise<{ success: boolean; users: StaffUserItem[]; count: number }> => {
    return apiClient('/api/admin/staff-users', { skipCache: true });
  },

  createStaffUser: async (payload: {
    name: string;
    phone: string;
    email?: string;
    role: 'STAFF' | 'EVENT_ADMIN';
    assignedEvents?: string[];
    features?: Partial<StaffUserItem['features']>;
    notes?: string;
  }): Promise<{ success: boolean; user: StaffUserItem; message: string }> => {
    return apiClient('/api/admin/staff-users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  },

  toggleFeature: async (
    userId: string,
    featureKey: string,
    enabled: boolean
  ): Promise<{ success: boolean; features: StaffUserItem['features']; message: string }> => {
    return apiClient(`/api/admin/staff-users/${encodeURIComponent(userId)}/features`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ [featureKey]: enabled })
    });
  },

  updateAssignedEvents: async (
    userId: string,
    assignedEvents: string[]
  ): Promise<{ success: boolean; assignedEvents: string[]; message: string }> => {
    return apiClient(`/api/admin/staff-users/${encodeURIComponent(userId)}/events`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ assignedEvents })
    });
  },

  updateStatus: async (
    userId: string,
    status: 'ACTIVE' | 'SUSPENDED'
  ): Promise<{ success: boolean; status: string; message: string }> => {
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
  }
};
