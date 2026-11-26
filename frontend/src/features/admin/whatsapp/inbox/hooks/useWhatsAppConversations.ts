import { useState, useEffect, useCallback, useRef } from 'react';
import {
  whatsappApi,
  WhatsappConversationItem
} from '@/services/admin/whatsappApi';
import toast from 'react-hot-toast';

export interface ConversationsFilterState {
  search: string;
  filter: 'all' | 'unread' | 'inbound' | 'open' | 'window_open' | 'window_expired' | 'window_expiring_soon' | 'unassigned' | 'closed';
  selectedEventId: string;
}

export function useWhatsAppConversations() {
  const [conversations, setConversations] = useState<WhatsappConversationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [stats, setStats] = useState({
    totalConversations: 0,
    openCount: 0,
    unreadCount: 0,
    unassignedCount: 0,
    windowExpiringSoonCount: 0
  });

  const [pagination, setPagination] = useState({
    page: 1,
    limit: 50,
    total: 0,
    totalPages: 1
  });

  const [filters, setFilters] = useState<ConversationsFilterState>({
    search: '',
    filter: 'all',
    selectedEventId: 'all'
  });
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(filters.search.trim()), 280);
    return () => clearTimeout(t);
  }, [filters.search]);

  const prevSignatureRef = useRef<string>('');

  const fetchStats = useCallback(async () => {
    try {
      const data = await whatsappApi.getConversationStats();
      const s = data.stats || ({} as any);
      const nextStats = {
        totalConversations: s.totalConversations || 0,
        openCount: s.openCount || 0,
        unreadCount: s.unreadCount || 0,
        unassignedCount: s.unassignedCount || 0,
        windowExpiringSoonCount: s.windowExpiringSoonCount || 0
      };
      setStats(nextStats);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('whatsapp-inbox-stats-updated', { detail: nextStats }));
      }
    } catch (_) {
      // Quiet fail on polling stats
    }
  }, []);

  const fetchConversations = useCallback(async (
    targetPage = 1,
    isQuietPoll = false,
    isAppend = false
  ) => {
    if (!isQuietPoll && !isAppend) setLoading(true);
    if (isAppend) setLoadingMore(true);

    try {
      const res = await whatsappApi.getConversations({
        page: targetPage,
        limit: pagination.limit,
        filter: filters.filter,
        eventId: filters.selectedEventId !== 'all' ? filters.selectedEventId : undefined,
        search: debouncedSearch || undefined
      });

      const newConvs = res.conversations || [];
      const currentSignature = newConvs
        .map(c => `${c._id}:${c.unreadCount}:${c.lastMessageAt}:${c.lastMessageStatus || ''}:${c.lastMessageDirection || ''}:${c.status}`)
        .join('|');

      if (isAppend) {
        setConversations(prev => {
          const existingIds = new Set(prev.map(p => p._id));
          const filteredNew = newConvs.filter(c => !existingIds.has(c._id));
          return [...prev, ...filteredNew];
        });
      } else if (!isQuietPoll || currentSignature !== prevSignatureRef.current) {
        prevSignatureRef.current = currentSignature;
        setConversations(newConvs);
      }

      if (res.pagination) {
        setPagination({
          page: res.pagination.page,
          limit: res.pagination.limit,
          total: res.pagination.total,
          totalPages: res.pagination.totalPages
        });
      }
    } catch (err: any) {
      if (!isQuietPoll) {
        console.error('Error fetching conversations:', err);
        toast.error('Failed to load conversations.');
      }
    } finally {
      if (!isQuietPoll && !isAppend) setLoading(false);
      if (isAppend) setLoadingMore(false);
    }
  }, [filters.filter, filters.selectedEventId, debouncedSearch, pagination.limit]);

  // Initial load & when search / filters change
  useEffect(() => {
    fetchStats();
    fetchConversations(1, false, false);
  }, [fetchStats, fetchConversations]);

  // Visibility-aware background sync every 8 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        fetchStats();
        fetchConversations(1, true, false);
      }
    }, 8000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchStats();
        fetchConversations(1, true, false);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [fetchStats, fetchConversations]);

  const markAllRead = useCallback(async (opts: { olderThanHours?: number; eventId?: string; closeOld?: boolean } = {}) => {
    const toastId = 'wa-mark-all-read';
    try {
      toast.loading('Clearing unread counters...', { id: toastId });
      const res = await whatsappApi.markAllConversationsRead({
        ...opts,
        eventId: opts.eventId ?? (filters.selectedEventId !== 'all' ? filters.selectedEventId : undefined)
      });
      if (res.success) {
        toast.success(`Marked ${res.modifiedCount || 0} conversations read.`, { id: toastId });
        prevSignatureRef.current = '';
        await Promise.all([fetchStats(), fetchConversations(1, false, false)]);
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to mark conversations read.', { id: toastId });
    }
  }, [filters.selectedEventId, fetchStats, fetchConversations]);

  // Load next page of historical chats
  const loadMore = useCallback(() => {
    if (loadingMore || pagination.page >= pagination.totalPages) return;
    fetchConversations(pagination.page + 1, false, true);
  }, [loadingMore, pagination.page, pagination.totalPages, fetchConversations]);

  // Sync historical conversations
  const syncHistorical = useCallback(async () => {
    try {
      setSyncing(true);
      toast.loading('Syncing historical messages from ledger...', { id: 'sync-hist' });
      const res = await whatsappApi.syncConversations();
      if (res.success) {
        toast.success(
          `Sync Complete: ${res.summary?.totalPhones || 0} contacts linked!`,
          { id: 'sync-hist' }
        );
        fetchStats();
        fetchConversations(1, false, false);
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to sync historical messages.', { id: 'sync-hist' });
    } finally {
      setSyncing(false);
    }
  }, [fetchStats, fetchConversations]);

  const checkOrCreatePhone = useCallback(async (phone: string, inquiryId?: string) => {
    const res = await whatsappApi.checkOrCreateConversation({
      phone: phone.trim(),
      inquiryId: inquiryId ? inquiryId.trim() : undefined
    });
    if (res.success && res.conversationId) {
      fetchStats();
      fetchConversations(1, false, false);
      return res.conversationId;
    }
    throw new Error((res as any).error || 'Unable to open conversation for this contact.');
  }, [fetchStats, fetchConversations]);

  return {
    conversations,
    loading,
    loadingMore,
    hasMore: pagination.page < pagination.totalPages,
    syncing,
    stats,
    pagination,
    filters,
    setFilters,
    setPagination,
    loadMore,
    refresh: () => {
      fetchStats();
      fetchConversations(1, false, false);
    },
    syncHistorical,
    checkOrCreatePhone,
    markAllRead
  };
}
