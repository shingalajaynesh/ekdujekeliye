'use client';

import React from 'react';
import { useEvents } from './hooks/useEvents';
import { EventsHeader } from './components/EventsHeader';
import { EventsFilterBar } from './components/EventsFilterBar';
import { EventList } from './components/EventList';
import { EventFormDrawer } from './components/EventFormDrawer';

export const EventsPage: React.FC = () => {
  const {
    programs,
    isSuperAdmin,
    canExportPdf,
    activeSection,
    setActiveSection,
    isModalOpen,
    setIsModalOpen,
    editingProgram,
    mobileOpenSections,
    uploadingField,
    formData,
    setFormData,
    error,
    submitting,
    duplicatingId,
    exportingPdfId,
    categoryFilter,
    setCategoryFilter,
    searchQuery,
    setSearchQuery,
    fileInputHeroRef,
    fileInputPosterRef,
    fileInputSpeakerRef,
    fileInputCardRef,
    handleOpenCreate,
    handleStartEdit,
    toggleMobileSection,
    handleExportCheckInPdf,
    handleDuplicate,
    handleDelete,
    handleDirectAssetUpload,
    handleSubmit,
    filteredPrograms,
    upcomingCount,
    tbdCount,
    completedCount,
    goToNextSection,
    goToPrevSection
  } = useEvents();

  const todayStr = new Date().toISOString().split('T')[0];

  return (
    <div className="space-y-6">
      {/* Top Banner & Command Action */}
      <EventsHeader
        totalSlots={programs.length}
        onCreateNew={handleOpenCreate}
      />

      {/* Filter & Search Bar */}
      <EventsFilterBar
        categoryFilter={categoryFilter}
        setCategoryFilter={setCategoryFilter}
        totalCount={programs.length}
        upcomingCount={upcomingCount}
        tbdCount={tbdCount}
        completedCount={completedCount}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
      />

      {/* Event Cards Grid */}
      <EventList
        filteredPrograms={filteredPrograms}
        todayStr={todayStr}
        duplicatingId={duplicatingId}
        exportingPdfId={exportingPdfId}
        isSuperAdmin={isSuperAdmin}
        canExportPdf={canExportPdf}
        onStartEdit={handleStartEdit}
        onDuplicate={handleDuplicate}
        onExportCheckInPdf={handleExportCheckInPdf}
        onDelete={handleDelete}
        onCreateNew={handleOpenCreate}
      />

      {/* Redesigned Modal Form Drawer */}
      <EventFormDrawer
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        editingProgram={editingProgram}
        activeSection={activeSection}
        setActiveSection={setActiveSection}
        mobileOpenSections={mobileOpenSections}
        toggleMobileSection={toggleMobileSection}
        formData={formData}
        setFormData={setFormData}
        uploadingField={uploadingField}
        error={error}
        submitting={submitting}
        exportingPdfId={exportingPdfId}
        canExportPdf={canExportPdf}
        fileInputHeroRef={fileInputHeroRef}
        fileInputPosterRef={fileInputPosterRef}
        fileInputSpeakerRef={fileInputSpeakerRef}
        fileInputCardRef={fileInputCardRef}
        onDirectAssetUpload={handleDirectAssetUpload}
        onExportCheckInPdf={handleExportCheckInPdf}
        onSubmit={handleSubmit}
        goToNextSection={goToNextSection}
        goToPrevSection={goToPrevSection}
      />
    </div>
  );
};

export default EventsPage;
