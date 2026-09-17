import { apiClient } from '../apiClient';
import {
  AdminPromoCode,
  PromoCodesApiResponse,
  SinglePromoApiResponse,
  PromoCodeFormData
} from '../../types/promo';

export const promoApi = {
  /**
   * Fetches all dynamic promo codes and usage metrics
   */
  async getPromoCodes(): Promise<PromoCodesApiResponse> {
    return apiClient<PromoCodesApiResponse>('/api/admin/promo-codes', {
      skipCache: true
    });
  },

  /**
   * Creates a new dynamic coupon and dual-syncs to both databases
   */
  async createPromoCode(data: PromoCodeFormData): Promise<SinglePromoApiResponse> {
    return apiClient<SinglePromoApiResponse>('/api/admin/promo-codes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
  },

  /**
   * Updates an existing coupon and dual-syncs to both databases
   */
  async updatePromoCode(id: string, data: Partial<PromoCodeFormData>): Promise<SinglePromoApiResponse> {
    return apiClient<SinglePromoApiResponse>(`/api/admin/promo-codes/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
  },

  /**
   * Toggles coupon active status (live enable / pause)
   */
  async togglePromoCode(id: string): Promise<SinglePromoApiResponse> {
    return apiClient<SinglePromoApiResponse>(`/api/admin/promo-codes/${id}/toggle`, {
      method: 'PATCH'
    });
  },

  /**
   * Deletes coupon permanently from both databases
   */
  async deletePromoCode(id: string): Promise<{ success: boolean; message: string }> {
    return apiClient<{ success: boolean; message: string }>(`/api/admin/promo-codes/${id}`, {
      method: 'DELETE'
    });
  }
};
