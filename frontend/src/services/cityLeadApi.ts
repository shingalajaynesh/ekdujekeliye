import { apiClient } from './apiClient';
import {
  PublicCityLeadOptions,
  SubmitCityLeadPayload,
  SubmitCityLeadResponse
} from '../types/cityLeads';

export const cityLeadApi = {
  async getOptions(): Promise<{ success: boolean } & PublicCityLeadOptions> {
    return apiClient('/api/city-leads/options');
  },

  async submitLead(payload: SubmitCityLeadPayload): Promise<SubmitCityLeadResponse> {
    return apiClient('/api/city-leads', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }
};
