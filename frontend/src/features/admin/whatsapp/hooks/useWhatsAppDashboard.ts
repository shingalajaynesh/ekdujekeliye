import { useState, useEffect, useCallback } from 'react';
import { useAdmin } from '../../context/AdminContext';
import { eventsApi } from '../../../../services/admin/eventsApi';
import {
  whatsappApi,
  EventCommunicationDashboardResponse,
  RegistrationCommunicationRow
} from '../../../../services/admin/whatsappApi';
import { Program } from '../../../../types/event';
import { formatToDDMMYYYY } from '../../../../utils/dateFormat';
import toast from 'react-hot-toast';

export const useWhatsAppDashboard = (isActive = true) => {
  const {
    selectedProgramId: globalProgramId,
    setSelectedProgramId: setGlobalProgramId,
    programs: globalPrograms
  } = useAdmin();

  // Events & Selected Event (syncs with global admin event selector)
  const [events, setEvents] = useState<Program[]>(globalPrograms || []);
  const [selectedEventId, setSelectedEventId] = useState<string>(globalProgramId || 'all');

  // Sync with global topbar event selector
  useEffect(() => {
    if (globalProgramId !== undefined && globalProgramId !== null) {
      setSelectedEventId(globalProgramId || 'all');
    }
  }, [globalProgramId]);

  // Sync with global programs list
  useEffect(() => {
    if (globalPrograms && globalPrograms.length > 0) {
      setEvents(globalPrograms);
    }
  }, [globalPrograms]);

  const handleSelectEvent = (val: string) => {
    setSelectedEventId(val);
    if (setGlobalProgramId) {
      setGlobalProgramId(val);
    }
  };

  // Dashboard Overview & Registration List State
  const [dashboardData, setDashboardData] = useState<EventCommunicationDashboardResponse | null>(null);
  const [registrations, setRegistrations] = useState<RegistrationCommunicationRow[]>([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 25, totalPages: 1 });
  const [loadingDashboard, setLoadingDashboard] = useState(false);
  const [loadingRegistrations, setLoadingRegistrations] = useState(false);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [healthFilter, setHealthFilter] = useState('ALL');

  // Queue Worker Trigger State
  const [runningWorker, setRunningWorker] = useState(false);
  // Retry All Failed Dispatches Trigger State
  const [retryingFailed, setRetryingFailed] = useState(false);

  // Initial Load: Events if needed
  useEffect(() => {
    const init = async () => {
      try {
        const evts = await eventsApi.getEvents();
        if (evts && evts.length > 0) {
          setEvents(evts);
          if (!globalProgramId) {
            setSelectedEventId('all');
          }
        }
      } catch (err) {
        console.error('Failed to load events in whatsapp dashboard:', err);
      }
    };
    if (!globalPrograms || globalPrograms.length === 0) {
      init();
    }
  }, [globalProgramId, globalPrograms]);

  // Load failures stay visible (never shown as zero); cleared on the next good load.
  const [loadError, setLoadError] = useState<string | null>(null);

  // Fetch Event Dashboard Data
  const fetchDashboardData = useCallback(async (eventId: string) => {
    if (!eventId) return;
    try {
      setLoadingDashboard(true);
      const res = await whatsappApi.getEventDashboard(eventId);
      if (res && res.summary) {
        setDashboardData(res);
        setLoadError(null);
      }
    } catch (err) {
      console.error('Error fetching dashboard overview:', err);
      setLoadError(err instanceof Error && err.message ? err.message : 'Could not load.');
    } finally {
      setLoadingDashboard(false);
    }
  }, []);

  // Fetch Event Registrations Table
  const fetchRegistrations = useCallback(
    async (eventId: string, pageNum = 1) => {
      if (!eventId) return;
      try {
        setLoadingRegistrations(true);
        const res = await whatsappApi.getEventRegistrations(eventId, {
          page: pageNum,
          limit: pagination.limit,
          search: searchQuery,
          paymentStatus: paymentFilter,
          health: healthFilter
        });
        if (res && res.rows) {
          setRegistrations(res.rows);
          setPagination(res.pagination);
        }
      } catch (err) {
        console.error('Error fetching registrations communication:', err);
        setLoadError(err instanceof Error && err.message ? err.message : 'Could not load.');
      } finally {
        setLoadingRegistrations(false);
      }
    },
    [pagination.limit, searchQuery, paymentFilter, healthFilter]
  );

  // Trigger heavy dashboard + registrations fetches only when Dashboard tab is active
  useEffect(() => {
    if (isActive && selectedEventId) {
      fetchDashboardData(selectedEventId);
      fetchRegistrations(selectedEventId, 1);
    }
  }, [isActive, selectedEventId, paymentFilter, healthFilter, fetchDashboardData, fetchRegistrations]);

  // Debounced search trigger
  useEffect(() => {
    if (!isActive) return;
    const timer = setTimeout(() => {
      if (selectedEventId) {
        fetchRegistrations(selectedEventId, 1);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [isActive, searchQuery, selectedEventId, fetchRegistrations]);

  const summary = dashboardData?.summary;

  const handleRunWorker = async () => {
    setRunningWorker(true);
    try {
      const isScoped = selectedEventId && selectedEventId !== 'all';
      const res = await whatsappApi.runWorker({
        eventId: isScoped ? selectedEventId : undefined
      });
      if (res?.success) {
        const sum = res.summary || {};
        const isAlreadyRunning = (res as any)?.alreadyRunning || sum.reason === 'CONCURRENCY_LOCK_ACTIVE';
        if (isAlreadyRunning) {
          toast('Queue worker is already actively processing in the background! Deliveries are in progress.', {
            duration: 4000
          });
        } else {
          const eventLabel = isScoped ? 'selected seminar slot' : 'all seminar slots';
          toast.success(
            `Queue worker dispatched for ${eventLabel}. Due: ${sum.totalDue ?? 0}, Sent: ${sum.sent ?? 0}, Processed: ${sum.processed ?? 0}`
          );
        }
        await Promise.all([
          fetchDashboardData(selectedEventId),
          fetchRegistrations(selectedEventId, pagination.page)
        ]);
      } else {
        toast.error(res?.error || 'Worker execution failed');
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to trigger worker');
    } finally {
      setRunningWorker(false);
    }
  };

  const handleRetryAllFailed = async () => {
    const failedCount = summary?.actionNeededCount || summary?.totalMessagesFailed || 0;
    if (
      !confirm(
        `Are you sure you want to re-queue and dispatch the ${
          failedCount > 0 ? failedCount : ''
        } failed WhatsApp messages for this seminar slot?`
      )
    )
      return;

    try {
      setRetryingFailed(true);
      const res = await whatsappApi.retryFailedMessages(selectedEventId);
      if (res.success) {
        toast.success(res.message || `Re-queued ${res.requeuedCount} failed messages.`);
        await Promise.all([
          fetchDashboardData(selectedEventId),
          fetchRegistrations(selectedEventId, pagination.page)
        ]);
      } else {
        toast.error(res.message || 'Failed to re-queue messages.');
      }
    } catch (err: any) {
      toast.error(err.message || 'Error retrying failed messages.');
    } finally {
      setRetryingFailed(false);
    }
  };

  const selectedEvent = events.find(
    (e) => e.id === selectedEventId || (e as any)._id === selectedEventId || e.slug === selectedEventId
  );
  const selectedEventName =
    selectedEventId === 'all'
      ? 'All Events (Global Ledger)'
      : selectedEvent
        ? `${selectedEvent.name} (${formatToDDMMYYYY(selectedEvent.date) || 'TBD'})`
        : 'Selected Seminar Slot';

  return {
    loadError,
    events,
    selectedEventId,
    handleSelectEvent,
    dashboardData,
    summary,
    registrations,
    pagination,
    loadingDashboard,
    loadingRegistrations,
    searchQuery,
    setSearchQuery,
    paymentFilter,
    setPaymentFilter,
    healthFilter,
    setHealthFilter,
    runningWorker,
    handleRunWorker,
    retryingFailed,
    handleRetryAllFailed,
    fetchDashboardData,
    fetchRegistrations,
    selectedEvent,
    selectedEventName
  };
};
