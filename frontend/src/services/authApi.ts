import { apiClient } from './apiClient';
import { safeLocalStorage, safeSessionStorage } from '../utils/safeStorage';

export interface SendOtpResponse {
  success: boolean;
  message: string;
  expiresInSeconds: number;
  mockOtp?: string;
  error?: string;
}

export interface VerifyOtpResponse {
  success: boolean;
  token: string;
  role: string;
  user: {
    identifier: string;
    phone: string;
    name: string;
    email: string;
    totalEvents: number;
    picture?: string;
    ip?: string;
    location?: string;
  };
  expiresAt: string;
  error?: string;
}

export interface SessionResponse {
  authenticated: boolean;
  user?: {
    role: string;
    identifier: string;
    phone: string;
    email: string;
    name: string;
    inquiryId: string;
    iat: number;
    exp: number;
    ip?: string;
    location?: string;
  };
  error?: string;
}

const ATTENDEE_TOKEN_KEY = 'edkl_attendee_token';
const ATTENDEE_USER_KEY = 'edkl_attendee_user';

function savePortalSession(role: string, token: string, user?: any) {
  if (role === 'SUPER_ADMIN') {
    safeLocalStorage.setItem('edkl_krishna_token', token);
    safeSessionStorage.setItem('edkl_krishna_token', token);
    safeLocalStorage.setItem('edkl_superadmin_token', token);
    safeSessionStorage.setItem('edkl_superadmin_token', token);
  } else if (role === 'EVENT_ADMIN') {
    safeLocalStorage.setItem('edkl_vidura_token', token);
    safeSessionStorage.setItem('edkl_vidura_token', token);
    safeLocalStorage.setItem('edkl_admin_token', token);
    safeSessionStorage.setItem('edkl_admin_token', token);
  } else if (role === 'STAFF') {
    safeLocalStorage.setItem('edkl_karna_token', token);
    safeSessionStorage.setItem('edkl_karna_token', token);
    safeLocalStorage.setItem('edkl_staff_token', token);
    safeSessionStorage.setItem('edkl_staff_token', token);
  }

  if (user?.phone) {
    safeLocalStorage.setItem('edkl_karna_phone', user.phone);
    safeLocalStorage.setItem('edkl_staff_phone', user.phone);
  }
  if (user?.name) {
    safeLocalStorage.setItem('edkl_karna_name', user.name);
    safeLocalStorage.setItem('edkl_staff_name', user.name);
  }
  safeLocalStorage.setItem('edkl_karna_role', role);
  safeLocalStorage.setItem('edkl_staff_role', role);
  if (user) {
    safeLocalStorage.setItem('edkl_current_user', JSON.stringify(user));
    safeSessionStorage.setItem('edkl_current_user', JSON.stringify(user));
  }
}

export const authApi = {
  /**
   * Send 6-Digit OTP to Email or WhatsApp
   */
  async sendOtp(phoneOrEmail: string, purpose: string = 'ATTENDEE_LOGIN'): Promise<SendOtpResponse> {
    const raw = String(phoneOrEmail || '').trim();
    const isEmail = raw.includes('@');
    const body = isEmail ? { email: raw.toLowerCase(), identifier: raw.toLowerCase(), purpose } : { phone: raw, identifier: raw, purpose };
    return apiClient<SendOtpResponse>('/api/auth/otp/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
  },

  /**
   * Verify Email / WhatsApp OTP and receive 21-day signed session
   */
  async verifyOtp(phoneOrEmail: string, otp: string, purpose: string = 'ATTENDEE_LOGIN'): Promise<VerifyOtpResponse> {
    const raw = String(phoneOrEmail || '').trim();
    const isEmail = raw.includes('@');
    const body = isEmail
      ? { email: raw.toLowerCase(), identifier: raw.toLowerCase(), otp, purpose }
      : { phone: raw, identifier: raw, otp, purpose };
    const data = await apiClient<VerifyOtpResponse>('/api/auth/otp/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    if (data.token) {
      if (['STAFF', 'EVENT_ADMIN', 'SUPER_ADMIN'].includes(data.role)) {
        savePortalSession(data.role, data.token, data.user);
      } else {
        safeLocalStorage.setItem(ATTENDEE_TOKEN_KEY, data.token);
        safeLocalStorage.setItem(ATTENDEE_USER_KEY, JSON.stringify(data.user));
      }
    }

    return data;
  },

  /**
   * Google One-Tap / OAuth Sign-In
   */
  async googleLogin(credential: string): Promise<VerifyOtpResponse> {
    const data = await apiClient<VerifyOtpResponse>('/api/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential })
    });

    if (data.token) {
      if (['STAFF', 'EVENT_ADMIN', 'SUPER_ADMIN'].includes(data.role)) {
        savePortalSession(data.role, data.token, data.user);
      } else {
        safeLocalStorage.setItem(ATTENDEE_TOKEN_KEY, data.token);
        safeLocalStorage.setItem(ATTENDEE_USER_KEY, JSON.stringify(data.user));
      }
    }

    return data;
  },

  /**
   * Email & Password Login (Connected with Clerk Backend)
   */
  async emailPasswordLogin(payload: { email: string; password: string }): Promise<VerifyOtpResponse> {
    const data = await apiClient<VerifyOtpResponse>('/api/auth/email-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (data.token) {
      if (['STAFF', 'EVENT_ADMIN', 'SUPER_ADMIN'].includes(data.role)) {
        savePortalSession(data.role, data.token, data.user);
      } else {
        safeLocalStorage.setItem(ATTENDEE_TOKEN_KEY, data.token);
        if (data.user) {
          safeLocalStorage.setItem(ATTENDEE_USER_KEY, JSON.stringify(data.user));
        }
      }
    }

    return data;
  },

  /**
   * Clerk Verified Session Sign-In (Email, Phone, Google, OAuth)
   */
  async clerkLogin(payload: { email?: string; phone?: string; name?: string; clerkId?: string }): Promise<VerifyOtpResponse> {
    const data = await apiClient<VerifyOtpResponse>('/api/auth/clerk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (data.token) {
      if (['STAFF', 'EVENT_ADMIN', 'SUPER_ADMIN'].includes(data.role)) {
        savePortalSession(data.role, data.token, data.user);
      } else {
        safeLocalStorage.setItem(ATTENDEE_TOKEN_KEY, data.token);
        safeLocalStorage.setItem(ATTENDEE_USER_KEY, JSON.stringify(data.user));
      }
    }

    return data;
  },

  /**
   * Validate current session
   */
  async getMe(): Promise<SessionResponse> {
    return apiClient<SessionResponse>('/api/auth/me', {
      method: 'GET',
      skipCache: true
    });
  },

  /**
   * Logout from all devices
   */
  async logout(): Promise<{ success: boolean }> {
    try {
      await apiClient('/api/auth/logout', { method: 'POST' });
    } catch (_) {}
    safeLocalStorage.removeItem('edkl_krishna_token');
    safeSessionStorage.removeItem('edkl_krishna_token');
    safeLocalStorage.removeItem('edkl_vidura_token');
    safeSessionStorage.removeItem('edkl_vidura_token');
    safeLocalStorage.removeItem('edkl_karna_token');
    safeSessionStorage.removeItem('edkl_karna_token');
    safeLocalStorage.removeItem('edkl_superadmin_token');
    safeSessionStorage.removeItem('edkl_superadmin_token');
    safeLocalStorage.removeItem('edkl_admin_token');
    safeSessionStorage.removeItem('edkl_admin_token');
    safeLocalStorage.removeItem('edkl_staff_token');
    safeSessionStorage.removeItem('edkl_staff_token');
    safeLocalStorage.removeItem('edkl_karna_phone');
    safeLocalStorage.removeItem('edkl_karna_name');
    safeLocalStorage.removeItem('edkl_karna_role');
    safeLocalStorage.removeItem('edkl_staff_phone');
    safeLocalStorage.removeItem('edkl_staff_name');
    safeLocalStorage.removeItem('edkl_staff_role');
    safeLocalStorage.removeItem(ATTENDEE_TOKEN_KEY);
    safeLocalStorage.removeItem(ATTENDEE_USER_KEY);
    return { success: true };
  },

  /**
   * Local storage utilities
   */
  getStoredToken(): string | null {
    return safeLocalStorage.getItem(ATTENDEE_TOKEN_KEY);
  },

  getStoredUser(): any | null {
    const userStr = safeLocalStorage.getItem(ATTENDEE_USER_KEY);
    if (!userStr) return null;
    try {
      return JSON.parse(userStr);
    } catch {
      return null;
    }
  }
};
