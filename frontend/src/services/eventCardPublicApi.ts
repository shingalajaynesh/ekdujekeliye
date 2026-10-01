import { EventCardData } from '../types/eventCard';

export const eventCardPublicApi = {
  /**
   * Fetch public card by slug and optionally count page view
   */
  async fetchCardBySlug(slug: string, trackView: boolean = true): Promise<EventCardData | null> {
    try {
      const cleanSlug = encodeURIComponent(String(slug).trim().toLowerCase());
      const res = await fetch(`/api/event-cards/${cleanSlug}?view=${trackView ? '1' : '0'}`, {
        cache: 'no-store'
      });
      if (!res.ok) {
        return null;
      }
      const data = await res.json();
      return data.success ? data.data : null;
    } catch (err) {
      console.error('[EventCard Public API] Error fetching card by slug:', err);
      return null;
    }
  },

  /**
   * Fetch the default active event card
   */
  async fetchDefaultCard(): Promise<EventCardData | null> {
    try {
      const res = await fetch('/api/event-cards/default', {
        cache: 'no-store'
      });
      if (!res.ok) return null;
      const data = await res.json();
      return data.success ? data.data : null;
    } catch (err) {
      console.error('[EventCard Public API] Error fetching default card:', err);
      return null;
    }
  },

  /**
   * Fire-and-forget record download analytics
   */
  async recordDownload(slug: string): Promise<void> {
    try {
      const cleanSlug = encodeURIComponent(String(slug).trim().toLowerCase());
      await fetch(`/api/event-cards/${cleanSlug}/download`, {
        method: 'POST',
        keepalive: true
      });
    } catch (err) {
      console.warn('[EventCard Public API] Download tracking ping failed:', err);
    }
  },

  /**
   * Fire-and-forget record share analytics
   */
  async recordShare(slug: string): Promise<void> {
    try {
      const cleanSlug = encodeURIComponent(String(slug).trim().toLowerCase());
      await fetch(`/api/event-cards/${cleanSlug}/share`, {
        method: 'POST',
        keepalive: true
      });
    } catch (err) {
      console.warn('[EventCard Public API] Share tracking ping failed:', err);
    }
  }
};
