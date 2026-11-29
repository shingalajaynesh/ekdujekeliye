'use client';

import React from 'react';
import { DuplicateSubmissionsView } from './DuplicateSubmissionsView';
import { TrashSubmissionsView } from './TrashSubmissionsView';
import { BatchExportModal } from '../reports/BatchExportModal';
import { EditRegistrationModal } from './EditRegistrationModal';
import { AddRegistrationModal } from './AddRegistrationModal';
import { AdminUpgradeTierModal } from './components/AdminUpgradeTierModal';
import { useRegistrations } from './hooks/useRegistrations';
import { useRegistrationSelection } from './hooks/useRegistrationSelection';
import { ViewModeSwitcher } from './components/ViewModeSwitcher';
import { RegistrationsFilterBar } from './components/RegistrationsFilterBar';
import { BulkTransferBar } from './components/BulkTransferBar';
import { RegistrationsTable } from './components/RegistrationsTable';
import { RegistrationsCardsList } from './components/RegistrationsCardsList';
import { RegistrationsPagination } from './components/RegistrationsPagination';
import { PhotoLightboxModal } from './components/PhotoLightboxModal';
import { ArchivedDriveModal } from './components/ArchivedDriveModal';
import { RegistrationsOverviewRibbon } from './components/RegistrationsOverviewRibbon';
import { dashboardApi } from '../../../services/admin/dashboardApi';
import { useAdmin } from '../context/AdminContext';

export interface RegistrationsPageProps {
  isEmbedded?: boolean;
  externalStatusFilter?: string;
  externalAttendanceFilter?: string;
  externalTierFilter?: string;
  externalPhotoFilter?: string;
  onFilterChange?: (filters: { status: string; attendance: string; tier: string; photo: string }) => void;
}

export const RegistrationsPage: React.FC<RegistrationsPageProps> = ({
  isEmbedded = false,
  externalStatusFilter,
  externalAttendanceFilter,
  externalTierFilter,
  externalPhotoFilter,
  onFilterChange
}) => {
  const { role, hasFeature } = useAdmin();
  const canExport = hasFeature('export_data');
  const canEditReg = hasFeature('registrations_edit');
  const canApproveReg = hasFeature('registrations_approve');
  const canDeleteReg = hasFeature('registrations_delete');
  const canSendPass = hasFeature('send_pass');
  const isStaff = role === 'staff';

  const {
    selectedProgramId,
    programs,
    viewMode,
    setViewMode,
    submissions,
    setSubmissions,
    loading,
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
  } = useRegistrations({
    initialStatusFilter: externalStatusFilter,
    initialAttendanceFilter: externalAttendanceFilter,
    initialTierFilter: externalTierFilter,
    initialPhotoFilter: externalPhotoFilter
  });

  const {
    selectedIds,
    targetProgramId,
    setTargetProgramId,
    toggleSelect,
    toggleSelectAll,
    clearSelection,
    handleBulkMove
  } = useRegistrationSelection();

  const [upgradingSubmission, setUpgradingSubmission] = React.useState<any>(null);

  // Responsive device view check: conditionally mount Table on desktop or Cards on mobile
  const [isDesktop, setIsDesktop] = React.useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth >= 1024;
    }
    return true;
  });

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const mql = window.matchMedia('(min-width: 1024px)');
    const update = (e: MediaQueryListEvent | MediaQueryList) => setIsDesktop(e.matches);
    setIsDesktop(mql.matches);
    if (mql.addEventListener) {
      mql.addEventListener('change', update);
      return () => mql.removeEventListener('change', update);
    } else {
      mql.addListener(update);
      return () => mql.removeListener(update);
    }
  }, []);

  // Protect staff from viewing trash or duplicates
  React.useEffect(() => {
    if (isStaff && viewMode !== 'all') {
      setViewMode('all');
    }
  }, [isStaff, viewMode, setViewMode]);

  // Synchronize incoming external filter changes from Overview dashboard
  React.useEffect(() => {
    if (externalStatusFilter !== undefined && externalStatusFilter !== statusFilter) {
      setStatusFilter(externalStatusFilter);
    }
  }, [externalStatusFilter]);

  React.useEffect(() => {
    if (externalAttendanceFilter !== undefined && externalAttendanceFilter !== attendanceFilter) {
      setAttendanceFilter(externalAttendanceFilter);
    }
  }, [externalAttendanceFilter]);

  React.useEffect(() => {
    if (externalTierFilter !== undefined && externalTierFilter !== tierFilter) {
      setTierFilter(externalTierFilter);
    }
  }, [externalTierFilter]);

  React.useEffect(() => {
    if (externalPhotoFilter !== undefined && externalPhotoFilter !== photoFilter) {
      setPhotoFilter(externalPhotoFilter);
    }
  }, [externalPhotoFilter]);

  // Notify parent of filter changes if callback provided
  React.useEffect(() => {
    onFilterChange?.({
      status: statusFilter,
      attendance: attendanceFilter,
      tier: tierFilter,
      photo: photoFilter
    });
  }, [statusFilter, attendanceFilter, tierFilter, photoFilter, onFilterChange]);

  // Dynamically compute available Ticket Tier / Zone options based on active event
  const selectedEvent = programs.find((p) => p.id === selectedProgramId || p.slug === selectedProgramId);
  const tierOptions = React.useMemo(() => {
    const options: Array<{ value: string; label: string; badge?: string }> = [
      { value: 'all', label: 'All Tiers / Zones', badge: 'ALL' }
    ];

    if (selectedEvent?.zones && selectedEvent.zones.length > 0) {
      selectedEvent.zones.forEach((z) => {
        options.push({
          value: z.name || z.id,
          label: z.name,
          badge: z.badge || (z.price ? `₹${z.price}` : undefined)
        });
      });
    } else {
      options.push({ value: 'General', label: 'General / Standard', badge: 'STD' });
    }

    // Also include any zoneName found in current submissions that isn't in options yet
    submissions.forEach((s) => {
      if (s.zoneName && !options.some((o) => o.value.toLowerCase() === s.zoneName!.toLowerCase())) {
        options.push({
          value: s.zoneName,
          label: s.zoneName,
          badge: s.zonePrice ? `₹${s.zonePrice}` : undefined
        });
      }
    });

    return options;
  }, [selectedEvent, submissions]);

  // Overview metrics state for the 5 interactive control cards
  const [overviewStats, setOverviewStats] = React.useState<{
    total: number;
    approved: number;
    present: number;
    pending: number;
    rejected: number;
    regularTotal: number;
    vipTotal: number;
  }>({
    total: 0,
    approved: 0,
    present: 0,
    pending: 0,
    rejected: 0,
    regularTotal: 0,
    vipTotal: 0
  });

  const overviewSeqRef = React.useRef(0);

  const fetchOverviewStats = React.useCallback(async () => {
    const seq = ++overviewSeqRef.current;
    try {
      const effectiveProgramId = (isStaff && (!selectedProgramId || selectedProgramId === 'all') && programs.length > 0)
        ? programs[0].id
        : selectedProgramId;
      const data = await dashboardApi.getAdminDashboard({
        eventId: effectiveProgramId,
        dateRange: dateRangeFilter,
        startDate: startDateFilter,
        endDate: endDateFilter
      });
      if (seq !== overviewSeqRef.current) return;
      if (data?.stats) {
        setOverviewStats({
          total: data.stats.total || 0,
          approved: data.stats.approved || 0,
          present: data.stats.present || 0,
          pending: data.stats.pending || 0,
          rejected: data.stats.rejected || 0,
          regularTotal: data.stats.regularTotal || 0,
          vipTotal: data.stats.vipTotal || 0
        });
      }
    } catch (err) {
      if (seq === overviewSeqRef.current) {
        console.error('Failed to load overview counts in RegistrationsPage:', err);
      }
    }
  }, [selectedProgramId, isStaff, programs, dateRangeFilter, startDateFilter, endDateFilter]);

  React.useEffect(() => {
    fetchOverviewStats();
  }, [fetchOverviewStats]);

  const onApproveWithRefresh = async (inquiryId: string) => {
    await handleApprove(inquiryId);
    fetchOverviewStats();
  };

  const onRejectWithRefresh = async (inquiryId: string) => {
    await handleReject(inquiryId);
    fetchOverviewStats();
  };

  const onAttendanceWithRefresh = async (inquiryId: string, att: 'present' | 'absent' | 'unmarked') => {
    await handleAttendance(inquiryId, att);
    fetchOverviewStats();
  };

  const onDeleteWithRefresh = async (inquiryId: string) => {
    await handleDelete(inquiryId);
    fetchOverviewStats();
  };

  return (
    <div className="space-y-6">
      {/* Top View Mode Switcher (Admin/Super Admin only) */}
      {!isEmbedded && !isStaff && (
        <ViewModeSwitcher
          viewMode={viewMode}
          setViewMode={setViewMode}
          totalSubmissions={totalSubmissions}
        />
      )}

      {viewMode === 'duplicates' && !isStaff ? (
        <DuplicateSubmissionsView />
      ) : viewMode === 'trash' && !isStaff ? (
        <TrashSubmissionsView />
      ) : (
        <div className="space-y-4">
          {/* 5 Interactive Metric Overview Cards (Transferred to Registrations Tab for Staff, Admin, Super Admin) */}
          <RegistrationsOverviewRibbon
            total={overviewStats.total}
            approved={overviewStats.approved}
            present={overviewStats.present}
            pending={overviewStats.pending}
            rejected={overviewStats.rejected}
            regularTotal={overviewStats.regularTotal}
            vipTotal={overviewStats.vipTotal}
            statusFilter={statusFilter}
            attendanceFilter={attendanceFilter}
            onFilterChange={(filters) => {
              setStatusFilter(filters.status);
              setAttendanceFilter(filters.attendance);
            }}
          />

          {/* Filter & Search Bar with Direct Export Actions */}
          <RegistrationsFilterBar
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            onOpenAddModal={() => setShowAddModal(true)}
            onOpenExportModal={() => setShowExportModal(true)}
            entryTypeFilter={entryTypeFilter}
            setEntryTypeFilter={setEntryTypeFilter}
            statusFilter={statusFilter}
            setStatusFilter={setStatusFilter}
            paymentFilter={paymentFilter}
            setPaymentFilter={setPaymentFilter}
            attendanceFilter={attendanceFilter}
            setAttendanceFilter={setAttendanceFilter}
            tierFilter={tierFilter}
            setTierFilter={setTierFilter}
            tierOptions={tierOptions}
            photoFilter={photoFilter}
            setPhotoFilter={setPhotoFilter}
            dateRangeFilter={dateRangeFilter}
            setDateRangeFilter={setDateRangeFilter}
            startDateFilter={startDateFilter}
            setStartDateFilter={setStartDateFilter}
            endDateFilter={endDateFilter}
            setEndDateFilter={setEndDateFilter}
            pageSize={pageSize}
            setPageSize={setPageSize}
            isStaff={isStaff}
            canExport={canExport}
            canAdd={canEditReg}
            isSearching={isSearching}
          />

          {/* Bulk Transfer Action Bar (Permission-based) */}
          {hasFeature('registrations_transfer') && (
            <BulkTransferBar
              selectedCount={selectedIds.length}
              targetProgramId={targetProgramId}
              setTargetProgramId={setTargetProgramId}
              programs={programs}
              onBulkMove={() => handleBulkMove(() => {
                fetchList(currentPage);
                fetchOverviewStats();
              })}
              onClear={clearSelection}
            />
          )}

          {/* Registrations List Container */}
          <div id="registrations-content-container" className="bg-white border border-stone-200 shadow-xs rounded-2xl overflow-visible scroll-mt-20 relative">
            {loading && submissions.length > 0 && (
              <div className="h-0.5 w-full bg-rose-100 overflow-hidden rounded-t-2xl">
                <div className="h-full w-1/3 bg-[#881337] animate-pulse rounded-full" />
              </div>
            )}
            {/* Responsive View: Desktop Table View vs Mobile & Tablet Card View */}
            {isDesktop ? (
              <RegistrationsTable
                submissions={submissions}
                loading={loading}
                selectedIds={selectedIds}
                onToggleSelect={toggleSelect}
                onToggleSelectAll={() => toggleSelectAll(submissions)}
                programs={programs}
                copiedId={copiedId}
                onCopyPaymentLink={copyPaymentLink}
                onApprove={onApproveWithRefresh}
                onReject={onRejectWithRefresh}
                onAttendance={onAttendanceWithRefresh}
                onDelete={canDeleteReg ? onDeleteWithRefresh : undefined}
                onOpenArchivedOriginal={handleOpenArchivedOriginal}
                onSelectImage={(url) => setSelectedImage(url)}
                onEditSubmission={(sub) => setEditingSubmission(sub)}
                onUpgradeSubmission={canEditReg ? (sub) => setUpgradingSubmission(sub) : undefined}
                canApprove={canApproveReg}
                canEdit={canEditReg}
                canSendPass={canSendPass}
              />
            ) : (
              <RegistrationsCardsList
                submissions={submissions}
                loading={loading}
                selectedIds={selectedIds}
                onToggleSelect={toggleSelect}
                programs={programs}
                copiedId={copiedId}
                onCopyPaymentLink={copyPaymentLink}
                onApprove={onApproveWithRefresh}
                onReject={onRejectWithRefresh}
                onAttendance={onAttendanceWithRefresh}
                onDelete={canDeleteReg ? onDeleteWithRefresh : undefined}
                onOpenArchivedOriginal={handleOpenArchivedOriginal}
                onSelectImage={(url) => setSelectedImage(url)}
                onEditSubmission={(sub) => setEditingSubmission(sub)}
                onUpgradeSubmission={canEditReg ? (sub) => setUpgradingSubmission(sub) : undefined}
                canApprove={canApproveReg}
                canEdit={canEditReg}
                canSendPass={canSendPass}
              />
            )}

            {/* Pagination Controls */}
            <RegistrationsPagination
              currentCount={submissions.length}
              totalSubmissions={totalSubmissions}
              currentPage={currentPage}
              totalPages={totalPages}
              pageSize={pageSize}
              loading={loading}
              onPageChange={(page) => {
                handlePageChange(page);
                if (typeof window !== 'undefined') {
                  const el = document.getElementById('registrations-content-container');
                  if (el) {
                    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }
                }
              }}
            />
          </div>
        </div>
      )}

      {/* Image Preview Modal */}
      <PhotoLightboxModal
        selectedImage={selectedImage}
        onClose={() => setSelectedImage(null)}
      />

      {/* Archived Google Drive Original Photo Modal */}
      <ArchivedDriveModal
        archivedViewer={archivedViewer}
        onClose={() => setArchivedViewer((prev) => ({ ...prev, isOpen: false }))}
      />

      {/* Dynamic Data Export Center Modal (Permission-based) */}
      {canExport && (
        <BatchExportModal
          isOpen={showExportModal}
          onClose={() => setShowExportModal(false)}
          defaultProgramId={selectedProgramId}
          defaultStatus={statusFilter}
          defaultPaymentStatus={paymentFilter}
          defaultAttendance={attendanceFilter}
          defaultType={entryTypeFilter as any}
        />
      )}

      {/* Add New Registration Modal */}
      {canEditReg && (
        <AddRegistrationModal
          isOpen={showAddModal}
          onClose={() => setShowAddModal(false)}
          programs={programs}
          defaultProgramId={selectedProgramId}
          onSuccess={(newSub) => {
            setSubmissions((prev) => [newSub, ...prev]);
            setTotalSubmissions((prev) => prev + 1);
            fetchList(1);
            fetchOverviewStats();
          }}
        />
      )}

      {/* Edit Registration Details Modal */}
      {canEditReg && (
        <EditRegistrationModal
        submission={editingSubmission}
        programs={programs}
        isOpen={!!editingSubmission}
        onClose={() => setEditingSubmission(null)}
        onOpenUpgradeModal={(sub) => {
          setEditingSubmission(null);
          setUpgradingSubmission(sub);
        }}
        onSuccess={(updatedSub) => {
          setSubmissions((prev) =>
            prev.map((s) =>
              s._id === updatedSub._id ||
              s.inquiryId === updatedSub.inquiryId ||
              (updatedSub.previousInquiryId && s.inquiryId === updatedSub.previousInquiryId)
                ? updatedSub
                : s
            )
          );
          fetchList(currentPage);
          fetchOverviewStats();
        }}
        />
      )}

      {/* Admin Ticket Tier Upgrade Modal */}
      {canEditReg && (
        <AdminUpgradeTierModal
          submission={upgradingSubmission}
          isOpen={!!upgradingSubmission}
          onClose={() => setUpgradingSubmission(null)}
          isSuperAdmin={role === 'superadmin'}
          onSuccess={(updatedSub) => {
            setSubmissions((prev) =>
              prev.map((s) =>
                s._id === updatedSub._id ||
                s.inquiryId === updatedSub.inquiryId ||
                (updatedSub.previousInquiryId && s.inquiryId === updatedSub.previousInquiryId)
                  ? updatedSub
                  : s
              )
            );
            fetchList(currentPage);
            fetchOverviewStats();
          }}
        />
      )}
    </div>
  );
};

export default RegistrationsPage;
