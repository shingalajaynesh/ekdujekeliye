'use client';

import React from 'react';
import { useAdmin } from '../context/AdminContext';
import { useScannerStats } from './hooks/useScannerStats';
import { useScannerCamera } from './hooks/useScannerCamera';
import { useScanProcessor } from './hooks/useScanProcessor';
import { useRecentAdmissions } from './hooks/useRecentAdmissions';
import { ScannerMeshHeader } from './components/ScannerMeshHeader';
import { CameraViewport } from './components/CameraViewport';
import { ScanResultCard } from './components/ScanResultCard';
import { ExpandedPhotoModal } from './components/ExpandedPhotoModal';
import { ManualEntryForm } from './components/ManualEntryForm';
import { OfflineSyncPanel } from './components/OfflineSyncPanel';
import { RecentAdmissionsCard } from './components/RecentAdmissionsCard';

export const ScannerPage: React.FC = () => {
  const { programs, selectedProgramId, setSelectedProgramId } = useAdmin();

  const activeEventId = selectedProgramId !== 'all' ? selectedProgramId : programs[0]?.id || '';
  const currentProgram = programs.find((p) => p.id === activeEventId) || programs[0];

  // 1. Scanner Network & Offline Stats Hook
  const {
    deviceId,
    isOnline,
    preparedEvent,
    isPrepping,
    prepSuccessMessage,
    pendingCount,
    syncedCount,
    conflictCount,
    isSyncing,
    serverStats,
    resetNonce,
    setServerStats,
    refreshLocalStats,
    fetchServerStats,
    handlePrepareOffline,
    handleSyncScans
  } = useScannerStats(activeEventId);

  const { recentScans, prependAdmission } = useRecentAdmissions({
    activeEventId,
    isOnline,
    resetNonce,
    serverStats,
    pendingCount
  });

  // Dynamic Gate Station State derived from active event zones (persisted per browser)
  const eventGateNames = React.useMemo(() => {
    const zones = currentProgram?.zones || [];
    return Array.from(
      new Set(
        zones
          .map((z) => String(z.gate || '').trim())
          .filter((g) => g && g !== 'All Gates' && g !== 'Gate Other')
      )
    );
  }, [currentProgram]);

  const [selectedGate, setSelectedGate] = React.useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('edkl_scanner_gate') || 'All Gates';
    }
    return 'All Gates';
  });

  React.useEffect(() => {
    if (eventGateNames.length === 0) {
      if (selectedGate !== 'All Gates') setSelectedGate('All Gates');
      return;
    }
    const allowedSet = new Set(['All Gates', ...eventGateNames]);
    if (!allowedSet.has(selectedGate)) {
      setSelectedGate('All Gates');
    }
  }, [eventGateNames, selectedGate]);

  const handleSelectGate = (gate: string) => {
    setSelectedGate(gate);
    if (typeof window !== 'undefined') {
      localStorage.setItem('edkl_scanner_gate', gate);
    }
  };

  // 2. Scan Processor Hook
  const {
    latestResult,
    setLatestResult,
    photoError,
    setPhotoError,
    showPhotoModal,
    setShowPhotoModal,
    manualCode,
    setManualCode,
    manualLoading,
    handleQrDetected,
    handleManualSubmit
  } = useScanProcessor({
    activeEventId,
    deviceId,
    selectedGate,
    isOnline,
    currentProgram,
    preparedEvent,
    refreshLocalStats,
    fetchServerStats,
    setServerStats,
    recordAdmittedPass: (passId: string) => camera.recordAdmittedPass(passId),
    onPassAdmitted: (_, res) => {
      if (res) prependAdmission(res);
    },
    resetNonce
  });

  // 3. Camera Engine Hook (Keep camera active while result card is shown for rapid back-to-back QR scanning)
  const camera = useScannerCamera({
    onQrDetected: handleQrDetected,
    isBlocked: Boolean(showPhotoModal)
  });

  return (
    <div className="space-y-4 max-w-xl mx-auto w-full pb-16 font-sans">
      {/* 1. Header & Multi-Device Live Gate Mesh Network Bar */}
      <ScannerMeshHeader
        isOnline={isOnline}
        deviceId={deviceId}
        activeEventId={activeEventId}
        onSelectEvent={(val) => setSelectedProgramId(val)}
        programs={programs}
        serverStats={serverStats}
        selectedGate={selectedGate}
        onSelectGate={handleSelectGate}
      />

      {/* 2. Precision Auto-Capture Camera Viewport */}
      <CameraViewport
        videoRef={camera.videoRef}
        canvasRef={camera.canvasRef}
        fileInputRef={camera.fileInputRef}
        cameraActive={camera.cameraActive}
        cameraError={camera.cameraError}
        facingMode={camera.facingMode}
        torchSupported={camera.torchSupported}
        torchOn={camera.torchOn}
        zoom={camera.zoom}
        digitalZoom={camera.digitalZoom}
        zoomSupported={camera.zoomSupported}
        onSetZoom={camera.applyZoom}
        isScanningCooldown={camera.isScanningCooldown}
        onToggleFacingMode={camera.handleToggleFacingMode}
        onToggleTorch={camera.toggleTorch}
        onImageFileSelected={camera.handleImageFileSelected}
        onStartCamera={camera.startCamera}
        onStopCamera={camera.stopCamera}
      />

      {/* 3. Real-Time Attendee Verification Card with Couple Photo & Auto-Dismiss */}
      {latestResult && (
        <ScanResultCard
          latestResult={latestResult}
          photoError={photoError}
          setPhotoError={setPhotoError}
          onShowPhotoModal={() => setShowPhotoModal(true)}
          onDismiss={() => setLatestResult(null)}
          deviceId={deviceId}
        />
      )}

      {/* Expanded Couple Photo Modal */}
      <ExpandedPhotoModal
        isOpen={showPhotoModal}
        couplePhoto={latestResult?.couplePhoto}
        coupleName={latestResult?.coupleName}
        inquiryId={latestResult?.inquiryId}
        passId={latestResult?.passId}
        photoError={photoError}
        onClose={() => setShowPhotoModal(false)}
      />

      {/* 4. Manual Fallback Input Form */}
      <ManualEntryForm
        manualCode={manualCode}
        setManualCode={setManualCode}
        manualLoading={manualLoading}
        onSubmit={handleManualSubmit}
      />

      {/* 5. Offline Gate Readiness & Batch Synchronization */}
      <OfflineSyncPanel
        preparedEvent={preparedEvent}
        isPrepping={isPrepping}
        isOnline={isOnline}
        prepSuccessMessage={prepSuccessMessage}
        pendingCount={pendingCount}
        syncedCount={syncedCount}
        conflictCount={conflictCount}
        isSyncing={isSyncing}
        onPrepareOffline={handlePrepareOffline}
        onSyncScans={handleSyncScans}
      />

      {/* 6. Recent Gate Admissions (Auto-clears on Super Admin reset) */}
      <RecentAdmissionsCard recentScans={recentScans} />

      {/* Hardware-accelerated CSS Keyframe Animations */}
      <style jsx global>{`
        @keyframes shrinkProgress {
          0% {
            width: 100%;
          }
          100% {
            width: 0%;
          }
        }
      `}</style>
    </div>
  );
};

export default ScannerPage;
