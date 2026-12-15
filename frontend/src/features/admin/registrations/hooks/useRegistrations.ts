'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useAdmin } from '../../context/AdminContext';
import { registrationsApi } from '../../../../services/admin/registrationsApi';
import { mediaApi } from '../../../../services/admin/mediaApi';
import { Submission } from '../../../../types';
import toast from 'react-hot-toast';
import {
  ViewMode,
  EntryTypeFilter,
  ArchivedViewerState,
  INITIAL_ARCHIVED_VIEWER
} from '../types';

export interface UseRegistrationsOptions {
  initialStatusFilter?: string;
  initialAttendanceFilter?: string;
  initialTierFilter?: string;
  initialPhotoFilter?: string;
}

const consumeRegistrationHandoff = () => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem('edkl_admin_reg_handoff');
    if (raw) {
      sessionStorage.removeItem('edkl_admin_reg_handoff');
      return JSON.parse(raw) as {
        search?: string;
        status?: string;
        payment?: string;
        attendance?: string;
        photo?: string;
        tier?: string;
        entryType?: EntryTypeFilter;
        resetOthers?: boolean;
      };
    }
  } catch {
    // Ignore malformed handoff JSON
  }
  return null;
};

export function useRegistrations(options?: UseRegistrationsOptions) {
  const { selectedProgramId, programs, loadingPrograms, role, activeSection } = useAdmin();

  const initialHandoffRef = useRef<ReturnType<typeof consumeRegistrationHandoff> | undefined>(undefined);
  if (initialHandoffRef.current === undefined) {
    initialHandoffRef.current = consumeRegistrationHandoff();
  }
  const initialHandoff = initialHandoffRef.current;

  const [viewMode, setViewMode] = useState<ViewMode>('all');
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState(() => {
    if (typeof window !== 'undefined') {
      const s = sessionStorage.getItem('edkl_admin_reg_search');
      if (s) {
        sessionStorage.removeItem('edkl_admin_reg_search');
        return s;
      }
    }
    return initialHandoff?.search || '';
  });
  const [statusFilter, setStatusFilter] = useState(() => initialHandoff?.status || options?.initialStatusFilter || 'all');
  const [paymentFilter, setPaymentFilter] = useState(() => initialHandoff?.payment || 'all');
  const [attendanceFilter, setAttendanceFilter] = useState(() => initialHandoff?.attendance || options?.initialAttendanceFilter || 'all');
  const [tierFilter, setTierFilter] = useState(() => initialHandoff?.tier || options?.initialTierFilter || 'all');
  const [photoFilter, setPhotoFilter] = useState(() => initialHandoff?.photo || options?.initialPhotoFilter || 'all');
  const [dateRangeFilter, setDateRangeFilter] = useState('all');
  const [startDateFilter, setStartDateFilter] = useState('');
  const [endDateFilter, setEndDateFilter] = useState('');
  const [entryTypeFilter, setEntryTypeFilter] = useState<EntryTypeFilter>(() => {
    if (typeof window !== 'undefined') {
      const t = sessionStorage.getItem('edkl_admin_reg_entry_type');
      if (t) {
        sessionStorage.removeItem('edkl_admin_reg_entry_type');
        return t as EntryTypeFilter;
      }
    }
    return initialHandoff?.entryType || 'all';
  });

  // Cross-section navigation listener (e.g. from Overview KPIs, Team 100 tab, or Live Intake Feed)
  useEffect(() => {
    if (activeSection === 'registrations' && typeof window !== 'undefined') {
      const handoff = consumeRegistrationHandoff();
      const s = sessionStorage.getItem('edkl_admin_reg_search');
      const t = sessionStorage.getItem('edkl_admin_reg_entry_type');
      let changed = false;

      if (handoff) {
        changed = true;
        if (handoff.resetOthers) {
          setSearchQuery(handoff.search || '');
          setStatusFilter(handoff.status || 'all');
          setPaymentFilter(handoff.payment || 'all');
          setAttendanceFilter(handoff.attendance || 'all');
          setTierFilter(handoff.tier || 'all');
          setPhotoFilter(handoff.photo || 'all');
          setEntryTypeFilter(handoff.entryType || 'all');
        } else {
          if (handoff.search !== undefined) setSearchQuery(handoff.search);
          if (handoff.status !== undefined) setStatusFilter(handoff.status);
          if (handoff.payment !== undefined) setPaymentFilter(handoff.payment);
          if (handoff.attendance !== undefined) setAttendanceFilter(handoff.attendance);
          if (handoff.tier !== undefined) setTierFilter(handoff.tier);
          if (handoff.photo !== undefined) setPhotoFilter(handoff.photo);
          if (handoff.entryType !== undefined) setEntryTypeFilter(handoff.entryType);
        }
      }
      if (s) {
        sessionStorage.removeItem('edkl_admin_reg_search');
        setSearchQuery(s);
        changed = true;
      }
      if (t) {
        sessionStorage.removeItem('edkl_admin_reg_entry_type');
        setEntryTypeFilter(t as EntryTypeFilter);
        changed = true;
      }
      if (changed) {
        setCurrentPage(1);
      }
    }
  }, [activeSection]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalSubmissions, setTotalSubmissions] = useState(0);
  const [pageSize, setPageSize] = useState(50);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingSubmission, setEditingSubmission] = useState<Submission | null>(null);

  // Archived Original Google Drive Viewer State
  const [archivedViewer, setArchivedViewer] = useState<ArchivedViewerState>(INITIAL_ARCHIVED_VIEWER);

  const handleOpenArchivedOriginal = async (registrationId: string, directDriveUrl?: string) => {
    const fallbackDriveUrl = directDriveUrl || '';
    setArchivedViewer({
      isOpen: true,
      loading: !fallbackDriveUrl,
      viewerUrl: fallbackDriveUrl,
      filename: `Photo ${registrationId}`,
      registrationId,
      driveUrl: fallbackDriveUrl,
      isAppsScriptConfigured: false,
      error: null
    });

    try {
      const res = await mediaApi.getViewToken(registrationId);
      const resolvedDriveUrl = res.driveUrl || (res.fileId ? `https://drive.google.com/open?id=${res.fileId}` : fallbackDriveUrl);
      setArchivedViewer({
        isOpen: true,
        loading: false,
        viewerUrl: res.viewerUrl || resolvedDriveUrl,
        filename: res.filename || `Archived Photo ${registrationId}`,
        registrationId,
        fileId: res.fileId,
        driveUrl: resolvedDriveUrl,
        isAppsScriptConfigured: Boolean(res.isAppsScriptConfigured),
        error: null
      });
    } catch (err: any) {
      if (fallbackDriveUrl) {
        setArchivedViewer((prev) => ({ ...prev, loading: false, driveUrl: fallbackDriveUrl }));
      } else {
        setArchivedViewer({
          isOpen: true,
          loading: false,
          viewerUrl: '',
          filename: '',
          registrationId,
          error: err.message || 'Archived original unavailable in Google Drive.'
        });
      }
    }
  };

  const hasPrograms = programs.length > 0;
  const firstProgramId = programs[0]?.id || '';

  const fetchSeqRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  const fetchList = useCallback(async (page = 1, options: { silent?: boolean } = {}) => {
    // If staff has no events assigned, strictly return 0 registrations
    if (role === 'staff' && !hasPrograms) {
      setSubmissions([]);
      setTotalPages(1);
      setTotalSubmissions(0);
      setLoading(false);
      setIsSearching(false);
      return;
    }

    const effectiveProgramId = (role === 'staff' && (!selectedProgramId || selectedProgramId === 'all'))
      ? firstProgramId
      : selectedProgramId;

    if (role === 'staff' && !effectiveProgramId) {
      setSubmissions([]);
      setTotalPages(1);
      setTotalSubmissions(0);
      setLoading(false);
      setIsSearching(false);
      return;
    }

    // Cancel any previous in-flight list/search request to prevent server overload & stale races
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const currentSeq = ++fetchSeqRef.current;
    try {
      if (options.silent) {
        setIsSearching(true);
      } else {
        setLoading(true);
      }
      const isVipParam = entryTypeFilter === 'vip' ? 'true' : entryTypeFilter === 'regular' ? 'false' : entryTypeFilter === 'team100' ? 'team100' : undefined;
      const res = await registrationsApi.getSubmissions({
        page,
        limit: pageSize,
        search: searchQuery,
        status: statusFilter,
        paymentStatus: paymentFilter,
        programId: effectiveProgramId,
        attendance: attendanceFilter,
        tier: tierFilter,
        photo: photoFilter,
        dateRange: dateRangeFilter,
        startDate: startDateFilter,
        endDate: endDateFilter,
        signal: controller.signal,
        ...(isVipParam !== undefined ? { isVip: isVipParam } : {})
      });

      if (currentSeq !== fetchSeqRef.current) return;

      setSubmissions(res.submissions || []);
      setTotalPages(res.totalPages || 1);
      setTotalSubmissions(res.totalSubmissions || res.total || 0);
      setCurrentPage(res.currentPage || page);
      setListError(null);
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      if (currentSeq === fetchSeqRef.current) {
        console.error('Failed to load registrations:', err);
        setListError(err?.message || 'Could not load registrations.');
      }
    } finally {
      if (currentSeq === fetchSeqRef.current) {
        setLoading(false);
        setIsSearching(false);
      }
    }
  }, [pageSize, searchQuery, statusFilter, paymentFilter, selectedProgramId, attendanceFilter, tierFilter, photoFilter, dateRangeFilter, startDateFilter, endDateFilter, entryTypeFilter, role, hasPrograms, firstProgramId]);

  const hasInitiallyLoadedRef = useRef(false);

  // Initial load and filter changes (except searchQuery which is handled by debounced effect)
  useEffect(() => {
    if (!hasInitiallyLoadedRef.current) {
      if (loadingPrograms && !selectedProgramId) return;
      hasInitiallyLoadedRef.current = true;
      setCurrentPage(1);
      fetchList(1);
      return;
    }

    if (viewMode === 'all') {
      setCurrentPage(1);
      fetchList(1);
    }
  }, [selectedProgramId, statusFilter, paymentFilter, attendanceFilter, tierFilter, photoFilter, dateRangeFilter, startDateFilter, endDateFilter, entryTypeFilter, viewMode, pageSize]);

  // Fallback for initial load once programs finish loading on launch
  useEffect(() => {
    if (!hasInitiallyLoadedRef.current && !loadingPrograms) {
      hasInitiallyLoadedRef.current = true;
      if (viewMode === 'all') {
        setCurrentPage(1);
        fetchList(1);
      }
    }
  }, [loadingPrograms, viewMode]);

  // Search effect (debounced at input bar; keeps existing rows visible while searching)
  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (viewMode === 'all') {
      setCurrentPage(1);
      fetchList(1, { silent: true });
    }
  }, [searchQuery]);

  // Silent 20-second live polling for gate attendance synchronization across devices
  const isPollingRef = useRef(false);

  useEffect(() => {
    if (viewMode !== 'all') return;
    const interval = setInterval(async () => {
      if (
        activeSection === 'registrations' &&
        typeof document !== 'undefined' &&
        document.visibilityState === 'visible' &&
        !searchQuery &&
        !editingSubmission &&
        !showAddModal &&
        !showExportModal
      ) {
        if (isPollingRef.current) return;
        isPollingRef.current = true;

        const isVipParam = entryTypeFilter === 'vip' ? 'true' : entryTypeFilter === 'regular' ? 'false' : entryTypeFilter === 'team100' ? 'team100' : undefined;
        const effectiveProgramId = (role === 'staff' && (!selectedProgramId || selectedProgramId === 'all'))
          ? firstProgramId
          : selectedProgramId;

        try {
          const res = await registrationsApi.getSubmissions({
            page: currentPage,
            limit: pageSize,
            search: '',
            status: statusFilter,
            paymentStatus: paymentFilter,
            programId: effectiveProgramId,
            attendance: attendanceFilter,
            tier: tierFilter,
            photo: photoFilter,
            dateRange: dateRangeFilter,
            startDate: startDateFilter,
            endDate: endDateFilter,
            ...(isVipParam !== undefined ? { isVip: isVipParam } : {})
          });

          if (res?.submissions) {
            setSubmissions(prev => {
              // Deep compare key attributes to prevent re-rendering when nothing changed
              if (prev.length !== res.submissions.length) {
                return res.submissions;
              }
              const hasChanged = res.submissions.some((newSub, idx) => {
                const oldSub = prev[idx];
                return (
                  !oldSub ||
                  oldSub.inquiryId !== newSub.inquiryId ||
                  oldSub.status !== newSub.status ||
                  oldSub.attendance !== newSub.attendance ||
                  oldSub.payment?.status !== newSub.payment?.status ||
                  oldSub.zoneId !== newSub.zoneId ||
                  oldSub.zoneName !== newSub.zoneName ||
                  oldSub.couplePhoto !== newSub.couplePhoto ||
                  oldSub.photoThumbnailUrl !== newSub.photoThumbnailUrl
                );
              });
              return hasChanged ? res.submissions : prev;
            });
            setTotalSubmissions(res.totalSubmissions || res.total || 0);
          }
        } catch {
          // Silent catch for background polling
        } finally {
          isPollingRef.current = false;
        }
      }
    }, 20000);

    return () => clearInterval(interval);
  }, [activeSection, currentPage, selectedProgramId, statusFilter, paymentFilter, attendanceFilter, tierFilter, photoFilter, entryTypeFilter, dateRangeFilter, startDateFilter, endDateFilter, viewMode, pageSize, searchQuery, role, firstProgramId, editingSubmission, showAddModal, showExportModal]);

  const copyPaymentLink = (inquiryId: string) => {
    const url = `https://www.ekdujekeliye.in/payment/${inquiryId}`;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(url);
      setCopiedId(inquiryId);
      toast.success(`Payment link copied for ${inquiryId}!`);
      setTimeout(() => setCopiedId(null), 2500);
    }
  };

  const handleApprove = async (inquiryId: string) => {
    const sub = submissions.find((s) => s.inquiryId === inquiryId);
    const isAlreadyPaid = sub?.payment?.status === 'captured' || sub?.isVip;
    let utr: string | undefined = undefined;
    const isSuperAdmin = role === 'superadmin';

    if (!isAlreadyPaid && (sub?.payment?.amount || sub?.zonePrice || 0) > 0) {
      const priceStr = sub?.zonePrice || sub?.payment?.amount;
      const enteredUtr = prompt(
        `Registration ${inquiryId} is currently UNPAID (₹${priceStr}).\n\nEnter the 10-22 character UPI UTR / Bank Reference Number from the client's payment:`
      );
      if (enteredUtr === null) return; // Cancelled
      const cleanInput = enteredUtr.trim().toUpperCase();
      if (cleanInput) {
        if (!/^[A-Z0-9]{10,22}$/i.test(cleanInput)) {
          toast.error('Invalid UTR format. Please enter a valid 10-22 character UPI reference number.');
          return;
        }
        utr = cleanInput;
      } else {
        if (!isSuperAdmin) {
          toast.error('Karna and Vidura cannot approve unpaid registrations without a valid verified UTR.');
          return;
        }
        const proceedWithout = confirm(
          `[Krishna Manual Override] No UTR was entered. Are you sure you want to approve ${inquiryId} as an unverified manual override?`
        );
        if (!proceedWithout) return;
      }
    }

    try {
      const res = await registrationsApi.approveSubmission(inquiryId, utr ? { utr } : undefined);
      setSubmissions((prev) =>
        prev.map((s) =>
          s.inquiryId === inquiryId
            ? {
                ...s,
                status: 'approved',
                payment: {
                  ...s.payment,
                  status: 'captured',
                  provider: utr ? 'phonepe' : s.payment?.provider || (isSuperAdmin ? 'super_admin_manual' : 'manual'),
                  utr: utr || s.payment?.utr
                }
              }
            : s
        )
      );
      toast.success(
        utr
          ? `Registration ${inquiryId} approved with verified UTR ${utr}!`
          : `Registration ${inquiryId} approved!`
      );
    } catch (err: any) {
      toast.error(err.message || 'Failed to approve submission.');
    }
  };

  const handleReject = async (inquiryId: string) => {
    const reason = prompt('Enter reason for rejection:');
    if (reason === null) return;
    try {
      await registrationsApi.rejectSubmission(inquiryId, reason);
      setSubmissions((prev) =>
        prev.map((s) => (s.inquiryId === inquiryId ? { ...s, status: 'rejected' } : s))
      );
      toast.success(`Registration ${inquiryId} marked as rejected.`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to reject submission.');
    }
  };

  const handleAttendance = async (inquiryId: string, att: 'present' | 'absent' | 'unmarked') => {
    try {
      await registrationsApi.markAttendance(inquiryId, att);
      setSubmissions((prev) =>
        prev.map((s) => (s.inquiryId === inquiryId ? { ...s, attendance: att } : s))
      );
      toast.success(`Attendance marked as ${att.toUpperCase()} for ${inquiryId}`);
    } catch {
      toast.error('Failed to update attendance.');
    }
  };

  const handleDelete = async (inquiryId: string) => {
    if (!confirm('Move submission to trash?')) return;
    try {
      await registrationsApi.softDelete(inquiryId);
      toast.success(`Registration ${inquiryId} moved to trash.`);
      fetchList(currentPage);
    } catch {
      toast.error('Failed to delete submission.');
    }
  };

  const handlePageChange = useCallback((page: number) => {
    setCurrentPage(page);
    fetchList(page);
  }, [fetchList]);

  return {
    selectedProgramId,
    programs,
    loadingPrograms,
    viewMode,
    setViewMode,
    submissions,
    setSubmissions,
    loading,
    listError,
    isSearching,
    showExportModal,
    setShowExportModal,
    showAddModal,
    setShowAddModal,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    paymentFilter,
    setPaymentFilter,
    attendanceFilter,
    setAttendanceFilter,
    tierFilter,
    setTierFilter,
    photoFilter,
    setPhotoFilter,
    dateRangeFilter,
    setDateRangeFilter,
    startDateFilter,
    setStartDateFilter,
    endDateFilter,
    setEndDateFilter,
    entryTypeFilter,
    setEntryTypeFilter,
    currentPage,
    setCurrentPage,
    totalPages,
    totalSubmissions,
    setTotalSubmissions,
    pageSize,
    setPageSize,
    selectedImage,
    setSelectedImage,
    copiedId,
    editingSubmission,
    setEditingSubmission,
    archivedViewer,
    setArchivedViewer,
    handleOpenArchivedOriginal,
    fetchList,
    handlePageChange,
    copyPaymentLink,
    handleApprove,
    handleReject,
    handleAttendance,
    handleDelete
  };
}
