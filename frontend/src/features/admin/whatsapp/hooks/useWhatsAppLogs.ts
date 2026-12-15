import { useState, useEffect, useCallback, useMemo } from 'react';
import { whatsappApi } from '../../../../services/admin/whatsappApi';
import { WhatsappLogItem } from '../types';

// eventId: the event picked in the top bar; admins limited to some events must send one.
export const useWhatsAppLogs = (isActive: boolean, eventId?: string) => {
  const [logs, setLogs] = useState<WhatsappLogItem[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [logStatusFilter, setLogStatusFilter] = useState('ALL');
  const [logSearch, setLogSearch] = useState('');
  const [logsError, setLogsError] = useState<string | null>(null);

  const fetchLogs = useCallback(async () => {
    try {
      setLoadingLogs(true);
      const res = await whatsappApi.getLogs(100, eventId);
      if (res && res.logs) {
        setLogs(res.logs);
        setLogsError(null);
      }
    } catch (err) {
      console.error('Failed to refresh logs:', err);
      setLogsError(err instanceof Error && err.message ? err.message : 'Could not load.');
    } finally {
      setLoadingLogs(false);
    }
  }, [eventId]);

  useEffect(() => {
    if (isActive) {
      fetchLogs();
    }
  }, [isActive, fetchLogs]);

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      if (logStatusFilter !== 'ALL' && log.status !== logStatusFilter) return false;
      if (logSearch) {
        const q = logSearch.toLowerCase();
        return (
          log.recipientPhone?.toLowerCase().includes(q) ||
          log.inquiryId?.toLowerCase().includes(q) ||
          log.templateName?.toLowerCase().includes(q) ||
          log.providerMessageId?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [logs, logStatusFilter, logSearch]);

  return {
    logs,
    loadingLogs,
    logsError,
    logStatusFilter,
    setLogStatusFilter,
    logSearch,
    setLogSearch,
    fetchLogs,
    filteredLogs
  };
};
