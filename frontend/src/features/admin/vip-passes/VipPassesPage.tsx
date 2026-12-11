'use client';

import React from 'react';
import { XIcon } from '@/components/Icons';
import { resolveDisplayImageUrl } from '@/utils/mediaPresets';
import { BatchExportModal } from '../reports/BatchExportModal';
import { useAdmin } from '@/features/admin/context/AdminContext';
import { EditRegistrationModal } from '../registrations/EditRegistrationModal';
import { useVipPasses } from './hooks/useVipPasses';
import { VipHeader } from './components/VipHeader';
import { VipStatCards } from './components/VipStatCards';
import { VipLinksManager } from './components/VipLinksManager';
import { VipGuestsFilterBar } from './components/VipGuestsFilterBar';
import { VipGuestsTable } from './components/VipGuestsTable';
import { VipLinkModal } from './components/VipLinkModal';
import { ManualVipPassModal } from './components/ManualVipPassModal';

export const VipPassesPage = () => {
  const { hasFeature, role } = useAdmin();
  const canManageVipLinks = role !== 'staff';
  const canExportData = hasFeature('export_data');
  const canApproveVip = hasFeature('registrations_approve');
  const canEditVip = hasFeature('registrations_edit');
  const canDeleteVip = hasFeature('registrations_delete');
  const canSendVipPass = hasFeature('send_pass');
  const {
    programs,
    vipGuests,
    setVipGuests,
    loading,
    searchQuery,
    setSearchQuery,
    selectedProgramId,
    attendanceFilter,
    setAttendanceFilter,
    sponsorFilter,
    setSponsorFilter,
    copiedId,
    setCopiedId,
    selectedImage,
    setSelectedImage,
    showExportModal,
    setShowExportModal,
    editingGuest,
    setEditingGuest,
    approvingId,
    approvalFilter,
    setApprovalFilter,
    vipLinks,
    loadingLinks,
    showLinkModal,
    setShowLinkModal,
    editingLink,
    linkCategory,
    setLinkCategory,
    linkName,
    setLinkName,
    linkSponsorName,
    setLinkSponsorName,
    linkCode,
    setLinkCode,
    linkProgramId,
    setLinkProgramId,
    linkMaxSeats,
    setLinkMaxSeats,
    linkStatus,
    setLinkStatus,
    linkNotes,
    setLinkNotes,
    linkInviterName,
    setLinkInviterName,
    linkInviterPhone,
    setLinkInviterPhone,
    linkTargetZoneId,
    setLinkTargetZoneId,
    linkAllowAnyTier,
    setLinkAllowAnyTier,
    tierFilter,
    setTierFilter,
    savingLink,
    togglingLinkId,
    deletingLinkId,
    copiedLinkCode,
    showIssueModal,
    setShowIssueModal,
    husbandName,
    setHusbandName,
    wifeName,
    setWifeName,
    surname,
    setSurname,
    phoneNumber,
    setPhoneNumber,
    programId,
    setProgramId,
    couplePhotoPreview,
    issuing,
    issueError,
    issueSuccess,
    newPassUrl,
    resendingId,
    handleSelectProgram,
    fetchVipGuests,
    handleAttendance,
    handlePhotoSelect,
    handleIssueSubmit,
    handleResendWhatsApp,
    handleDeleteVip,
    handleApproveVip,
    handleToggleLinkStatus,
    handleDeleteLink,
    handleOpenPresetLinkModal,
    handleOpenCreateLinkModal,
    handleOpenEditLinkModal,
    handleSaveLink,
    handleCopySpecificLink,
    filteredGuests,
    totalVipCount,
    pendingApprovalCount,
    approvedVipCount,
    presentCount,
    pendingCheckinCount
  } = useVipPasses();

  return (
    <div className="space-y-6 w-full min-w-0">
      {/* Top Header */}
      <VipHeader
        canIssue={canEditVip}
        canExport={canExportData}
        onOpenIssueModal={() => {
          setShowIssueModal(true);
          setProgramId(
            selectedProgramId && selectedProgramId !== 'all'
              ? selectedProgramId
              : programs[0]?.id || ''
          );
        }}
        onOpenExportModal={() => setShowExportModal(true)}
      />

      {/* KPI Cards */}
      <VipStatCards
        totalVipCount={totalVipCount}
        presentCount={presentCount}
        pendingCheckinCount={pendingCheckinCount}
      />

      {/* Dynamic Per-Event VIP Links & Multi-Tier Sponsor Dashboard */}
      <VipLinksManager
        programs={programs}
        selectedProgramId={selectedProgramId}
        vipLinks={vipLinks}
        loadingLinks={loadingLinks}
        togglingLinkId={togglingLinkId}
        deletingLinkId={deletingLinkId}
        copiedLinkCode={copiedLinkCode}
        onOpenPresetModal={handleOpenPresetLinkModal}
        onOpenCreateModal={handleOpenCreateLinkModal}
        onOpenEditModal={handleOpenEditLinkModal}
        onToggleStatus={handleToggleLinkStatus}
        onDeleteLink={handleDeleteLink}
        onCopyLink={handleCopySpecificLink}
        canManageLinks={canManageVipLinks}
      />

      {/* Search & Filter Toolbar */}
      <VipGuestsFilterBar
        approvalFilter={approvalFilter}
        setApprovalFilter={setApprovalFilter}
        totalVipCount={totalVipCount}
        approvedVipCount={approvedVipCount}
        pendingApprovalCount={pendingApprovalCount}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        selectedProgramId={selectedProgramId}
        onSelectProgram={handleSelectProgram}
        sponsorFilter={sponsorFilter}
        setSponsorFilter={setSponsorFilter}
        tierFilter={tierFilter}
        setTierFilter={setTierFilter}
        attendanceFilter={attendanceFilter}
        setAttendanceFilter={setAttendanceFilter}
        programs={programs}
        vipLinks={vipLinks}
        vipGuests={vipGuests}
      />

      {/* VIP Passes Container (Table & Mobile Cards) */}
      <VipGuestsTable
        loading={loading}
        filteredGuests={filteredGuests}
        approvingId={approvingId}
        resendingId={resendingId}
        copiedId={copiedId}
        onCopyId={(id) => {
          navigator.clipboard.writeText(id);
          setCopiedId(id);
          setTimeout(() => setCopiedId(null), 2000);
        }}
        onAttendanceChange={handleAttendance}
        onSelectImage={setSelectedImage}
        onApproveVip={handleApproveVip}
        onDeleteVip={handleDeleteVip}
        onResendWhatsApp={handleResendWhatsApp}
        onEditGuest={setEditingGuest}
        canApprove={canApproveVip}
        canEdit={canEditVip}
        canDelete={canDeleteVip}
        canSendPass={canSendVipPass}
        onOpenIssueModal={() => {
          setShowIssueModal(true);
          setProgramId(
            selectedProgramId && selectedProgramId !== 'all'
              ? selectedProgramId
              : programs[0]?.id || ''
          );
        }}
      />

      {/* Modal: Issue New VIP Pass */}
      {canEditVip && (
        <ManualVipPassModal
          isOpen={showIssueModal}
          onClose={() => setShowIssueModal(false)}
          husbandName={husbandName}
          setHusbandName={setHusbandName}
          wifeName={wifeName}
          setWifeName={setWifeName}
          surname={surname}
          setSurname={setSurname}
          phoneNumber={phoneNumber}
          setPhoneNumber={setPhoneNumber}
          programId={programId}
          setProgramId={setProgramId}
          couplePhotoPreview={couplePhotoPreview}
          onPhotoSelect={handlePhotoSelect}
          issuing={issuing}
          issueError={issueError}
          issueSuccess={issueSuccess}
          newPassUrl={newPassUrl}
          programs={programs}
          onSubmit={handleIssueSubmit}
        />
      )}

      {/* Dynamic Batch Export Center Modal */}
      {canExportData && (
        <BatchExportModal
          isOpen={showExportModal}
          onClose={() => setShowExportModal(false)}
          defaultProgramId={selectedProgramId !== 'all' ? selectedProgramId : ''}
          defaultType="vip"
        />
      )}

      {/* Image Preview Lightbox Modal */}
      {selectedImage && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 cursor-pointer"
          onClick={() => setSelectedImage(null)}
        >
          <div className="relative max-w-lg w-full bg-white rounded-3xl overflow-hidden shadow-2xl p-2 animate-in fade-in-50 zoom-in-95">
            <img
              src={resolveDisplayImageUrl(selectedImage, 'large')}
              alt="VIP Couple Full"
              className="w-full h-auto max-h-[80vh] object-contain rounded-2xl"
            />
            <button
              onClick={() => setSelectedImage(null)}
              className="absolute top-4 right-4 bg-slate-900/80 text-white p-2 rounded-full hover:bg-slate-900 transition-colors"
            >
              <XIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Edit VIP Guest Entry Modal */}
      <EditRegistrationModal
        submission={editingGuest}
        programs={programs}
        isOpen={!!editingGuest}
        onClose={() => setEditingGuest(null)}
        onSuccess={(updated) => {
          setVipGuests((prev) =>
            prev.map((item) => (item.inquiryId === updated.inquiryId ? updated : item))
          );
          fetchVipGuests();
        }}
      />

      {/* Create / Edit Specific VIP Link Modal */}
      <VipLinkModal
        isOpen={showLinkModal}
        onClose={() => setShowLinkModal(false)}
        editingLink={editingLink}
        linkCategory={linkCategory}
        setLinkCategory={setLinkCategory}
        linkName={linkName}
        setLinkName={setLinkName}
        linkSponsorName={linkSponsorName}
        setLinkSponsorName={setLinkSponsorName}
        linkInviterName={linkInviterName}
        setLinkInviterName={setLinkInviterName}
        linkInviterPhone={linkInviterPhone}
        setLinkInviterPhone={setLinkInviterPhone}
        linkTargetZoneId={linkTargetZoneId}
        setLinkTargetZoneId={setLinkTargetZoneId}
        linkAllowAnyTier={linkAllowAnyTier}
        setLinkAllowAnyTier={setLinkAllowAnyTier}
        linkCode={linkCode}
        setLinkCode={setLinkCode}
        linkProgramId={linkProgramId}
        setLinkProgramId={setLinkProgramId}
        linkMaxSeats={linkMaxSeats}
        setLinkMaxSeats={setLinkMaxSeats}
        linkStatus={linkStatus}
        setLinkStatus={setLinkStatus}
        linkNotes={linkNotes}
        setLinkNotes={setLinkNotes}
        savingLink={savingLink}
        programs={programs}
        onSave={handleSaveLink}
      />
    </div>
  );
};

export default VipPassesPage;
