import { apiClient } from '../apiClient';
import {
  Team100Member,
  Team100Stats,
  PublicScoreboardResponse,
  Team100PromoCode,
  Team100MemberRegistrationsResponse
} from '../../types/team100';

export interface Team100ApiResponse {
  success: boolean;
  members: Team100Member[];
  stats: Team100Stats;
}

export interface SingleTeam100ApiResponse {
  success: boolean;
  member: Team100Member;
  message?: string;
}

export const team100Api = {
  /**
   * Fetches all Team 100 members and live stats for admin
   */
  async getMembers(programId?: string): Promise<Team100ApiResponse> {
    const query = programId && programId !== 'all' ? `?programId=${encodeURIComponent(programId)}` : '';
    return apiClient<Team100ApiResponse>(`/api/admin/team100/members${query}`, {
      skipCache: true
    });
  },

  /**
   * Fetches all registered couples & revenue for a specific Team 100 member
   */
  async getMemberRegistrations(id: string): Promise<Team100MemberRegistrationsResponse> {
    return apiClient<Team100MemberRegistrationsResponse>(`/api/admin/team100/members/${id}/registrations`, {
      skipCache: true
    });
  },

  /**
   * Creates a new Team 100 member and auto-generates tier promo codes
   */
  async createMember(data: {
    name: string;
    phone: string;
    programId: string;
    targetCount?: number;
    allocatedSeats?: number;
    notes?: string;
  }): Promise<SingleTeam100ApiResponse> {
    return apiClient<SingleTeam100ApiResponse>('/api/admin/team100/members', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
  },

  /**
   * Updates an existing Team 100 member
   */
  async updateMember(
    id: string,
    data: {
      name?: string;
      phone?: string;
      targetCount?: number;
      allocatedSeats?: number;
      status?: 'ACTIVE' | 'INACTIVE';
      notes?: string;
      promoCodes?: Team100PromoCode[];
    }
  ): Promise<SingleTeam100ApiResponse> {
    return apiClient<SingleTeam100ApiResponse>(`/api/admin/team100/members/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
  },

  /**
   * Deletes a Team 100 member
   */
  async deleteMember(id: string): Promise<{ success: boolean; message: string }> {
    return apiClient<{ success: boolean; message: string }>(`/api/admin/team100/members/${id}`, {
      method: 'DELETE'
    });
  },

  /**
   * Public: Fetches live scoreboard race leaderboard
   */
  async getPublicScoreboard(programId?: string): Promise<PublicScoreboardResponse> {
    const query = programId ? `?programId=${encodeURIComponent(programId)}` : '';
    return apiClient<PublicScoreboardResponse>(`/api/team100/scoreboard${query}`, {
      skipCache: true
    });
  }
};
