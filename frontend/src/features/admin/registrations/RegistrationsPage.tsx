'use client';

import React from 'react';
import { DuplicateSubmissionsView } from './DuplicateSubmissionsView';
import { TrashSubmissionsView } from './TrashSubmissionsView';
import { BatchExportModal } from '../reports/BatchExportModal';
import { EditRegistrationModal } from './EditRegistrationModal';
import { AddRegistrationModal } from './AddRegistrationModal';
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
import { useAdmin } from '../context/AdminContext';

export const RegistrationsPage = ({ isEmbedded = false }: { isEmbedded?: boolean }) => {
  const { role } = useAdmin();
  const isStaff = role === 'staff';

  const {
    selectedProgramId,
    programs,
    viewMode,
    setViewMode,
    submissions,
    setSubmissions,
    loading,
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
    copyPaymentLink,
    handleApprove,
    handleReject,
    handleAttendance,
    handleDelete
  } = useRegistrations();

  const {
    selectedIds,
    targetProgramId,
    setTargetProgramId,
    toggleSelect,
    toggleSelectAll,
    clearSelection,
    handleBulkMove
  } = useRegistrationSelection();

  // Protect staff from viewing trash or duplicates
  React.useEffect(() => {
    if (isStaff && viewMode !== 'all') {
      setViewMode('all');
    }
  }, [isStaff, viewMode, setViewMode]);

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
            pageSize={pageSize}
            setPageSize={setPageSize}
            isStaff={isStaff}
          />

          {/* Bulk Transfer Action Bar (Admin/Super Admin only) */}
          {!isStaff && (
            <BulkTransferBar
              selectedCount={selectedIds.length}
              targetProgramId={targetProgramId}
              setTargetProgramId={setTargetProgramId}
              programs={programs}
              onBulkMove={() => handleBulkMove(() => fetchList(currentPage))}
              onClear={clearSelection}
            />
          )}

          {/* Registrations List Container */}
          <div className="bg-white border border-slate-200 shadow-xs rounded-2xl overflow-hidden">
            {/* Desktop Table View */}
            <RegistrationsTable
              submissions={submissions}
              loading={loading}
              selectedIds={selectedIds}
              onToggleSelect={toggleSelect}
              onToggleSelectAll={() => toggleSelectAll(submissions)}
              programs={programs}
              copiedId={copiedId}
              onCopyPaymentLink={copyPaymentLink}
              onApprove={handleApprove}
              onReject={handleReject}
              onAttendance={handleAttendance}
              onDelete={isStaff ? undefined : handleDelete}
              onOpenArchivedOriginal={handleOpenArchivedOriginal}
              onSelectImage={(url) => setSelectedImage(url)}
              onEditSubmission={(sub) => setEditingSubmission(sub)}
            />

            {/* Mobile & Tablet Card View */}
            <RegistrationsCardsList
              submissions={submissions}
              loading={loading}
              selectedIds={selectedIds}
              onToggleSelect={toggleSelect}
              programs={programs}
              copiedId={copiedId}
              onCopyPaymentLink={copyPaymentLink}
              onApprove={handleApprove}
              onReject={handleReject}
              onAttendance={handleAttendance}
              onDelete={isStaff ? undefined : handleDelete}
              onOpenArchivedOriginal={handleOpenArchivedOriginal}
              onSelectImage={(url) => setSelectedImage(url)}
              onEditSubmission={(sub) => setEditingSubmission(sub)}
            />

            {/* Pagination Controls */}
            <RegistrationsPagination
              currentCount={submissions.length}
              totalSubmissions={totalSubmissions}
              currentPage={currentPage}
              totalPages={totalPages}
              loading={loading}
              onPageChange={(page) => fetchList(page)}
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

      {/* Dynamic Data Export Center Modal (Admin/Super Admin only) */}
      {!isStaff && (
        <BatchExportModal
          isOpen={showExportModal}
          onClose={() => setShowExportModal(false)}
          defaultProgramId={selectedProgramId}
        />
      )}

      {/* Add New Registration Modal */}
      <AddRegistrationModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        programs={programs}
        defaultProgramId={selectedProgramId}
        onSuccess={(newSub) => {
          setSubmissions((prev) => [newSub, ...prev]);
          setTotalSubmissions((prev) => prev + 1);
          fetchList(1);
        }}
      />

      {/* Edit Registration Details Modal */}
      <EditRegistrationModal
        submission={editingSubmission}
        programs={programs}
        isOpen={!!editingSubmission}
        onClose={() => setEditingSubmission(null)}
        onSuccess={(updatedSub) => {
          setSubmissions((prev) =>
            prev.map((s) => (s.inquiryId === updatedSub.inquiryId ? updatedSub : s))
          );
          fetchList(currentPage);
        }}
      />
    </div>
  );
};

export default RegistrationsPage;
