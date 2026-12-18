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
import { buildDynamicTierOptions } from '../../../utils/eventTiers';
import { BulkTransferBar } from './components/BulkTransferBar';
import { RegistrationsTable } from './components/RegistrationsTable';
import { RegistrationsCardsList } from './components/RegistrationsCardsList';
import { RegistrationsPagination } from './components/RegistrationsPagination';
import { PhotoLightboxModal } from './components/PhotoLightboxModal';
import { ArchivedDriveModal } from './components/ArchivedDriveModal';
import { RegistrationsOverviewRibbon } from './components/RegistrationsOverviewRibbon';
import { RegistrationFunnelPanel } from './components/RegistrationFunnelPanel';
import type { RegistrationFunnel } from '../../../services/admin/dashboardApi';
import { PhotoLinksModal } from './components/PhotoLinksModal';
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
  const [showPhotoLinksModal, setShowPhotoLinksModal] = React.useState(false);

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
  const tierOptions = React.useMemo(
    () => buildDynamicTierOptions(selectedEvent, submissions),
    [selectedEvent, submissions]
  );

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

  const [funnel, setFunnel] = React.useState<RegistrationFunnel | null>(null);
  const [showFunnelDrawer, setShowFunnelDrawer] = React.useState(false);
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
      setFunnel(data?.funnel || null);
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
          {/* Slim Mobile & Desktop Ribbon (single compact pill row on < md, 5 cards on md+) */}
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
            funnel={funnel}
            onFilterChange={(filters) => {
              setStatusFilter(filters.status);
              setAttendanceFilter(filters.attendance);
            }}
          />

          {/* Compact Collapsible Funnel Summary Toggle (collapsed by default so mobile stays fast) */}
          {!isStaff && funnel && funnel.total > 0 && (
            <div className="space-y-2">
              <div className="bg-white border border-stone-200/90 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs shadow-2xs">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
                  <span className="font-extrabold text-stone-800 whitespace-nowrap">Desk Breakdown:</span>
                  <span className="font-mono font-bold text-emerald-700 whitespace-nowrap">
                    {funnel.status.paid} paid
                  </span>
                  <span className="text-stone-300">·</span>
                  <span className="font-mono text-amber-800 whitespace-nowrap">
                    {funnel.waiting ?? (funnel.status.inquiry + funnel.status.reserved + funnel.status.unpaid)} waiting
                    {funnel.status.reserved > 0 ? ` (${funnel.status.reserved} live)` : ''}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowFunnelDrawer((prev) => !prev)}
                  className="text-[11px] font-extrabold text-[#881337] hover:underline shrink-0 whitespace-nowrap min-h-[32px] px-1 cursor-pointer"
                >
                  {showFunnelDrawer ? 'Hide Details ↑' : 'Expand ↓'}
                </button>
              </div>
              {showFunnelDrawer && (
                <RegistrationFunnelPanel
                  funnel={funnel}
                  variant="drawer"
                  onDrillDown={(filters) => {
                    if (filters.status !== undefined) setStatusFilter(filters.status);
                    if (filters.payment !== undefined) setPaymentFilter(filters.payment);
                    if (filters.entryType !== undefined) setEntryTypeFilter(filters.entryType);
                    if (filters.tier !== undefined) setTierFilter(filters.tier);
                    if (filters.photo !== undefined) setPhotoFilter(filters.photo);
                    if (filters.attendance !== undefined) setAttendanceFilter(filters.attendance);
                  }}
                />
              )}
            </div>
          )}

          {/* Filter & Search Bar with Direct Export Actions */}
          <RegistrationsFilterBar
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            onOpenAddModal={() => setShowAddModal(true)}
            onOpenExportModal={() => setShowExportModal(true)}
            onOpenPhotoLinksModal={() => setShowPhotoLinksModal(true)}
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

          {listError && (
            <div role="alert" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-amber-900">Could not load registrations · રજીસ્ટ્રેશન લોડ થયા નથી</p>
                <p className="text-xs text-amber-800 mt-0.5">
                  {submissions.length > 0 ? 'The list below may be out of date.' : 'This does not mean there are no registrations.'}{' '}
                  <span className="text-amber-700">({listError})</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => fetchList(currentPage)}
                disabled={loading}
                className="shrink-0 min-h-[40px] px-4 rounded-xl bg-white border border-amber-300 text-amber-900 text-xs font-bold hover:bg-amber-100 disabled:opacity-60 cursor-pointer"
              >
                {loading ? 'Retrying…' : 'Retry'}
              </button>
            </div>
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

      {/* Missing Couple Photo Upload Links Modal */}
      <PhotoLinksModal
        isOpen={showPhotoLinksModal}
        onClose={() => setShowPhotoLinksModal(false)}
        programId={selectedProgramId}
        programs={programs}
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
