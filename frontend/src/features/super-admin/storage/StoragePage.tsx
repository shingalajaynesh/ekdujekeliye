'use client';

import React from 'react';
import { useStoragePage } from './hooks/useStoragePage';
import { StorageHeader } from './components/StorageHeader';
import { StorageMetrics } from './components/StorageMetrics';
import { StorageMediaEngineMonitor } from './components/StorageMediaEngineMonitor';
import { ArchiveCandidatesTab } from './components/ArchiveCandidatesTab';
import { LiveQueueTab } from './components/LiveQueueTab';
import { DatabaseBackupsTab } from './components/DatabaseBackupsTab';
import { CouplePhotosVaultTab } from './components/CouplePhotosVaultTab';

export const StoragePage = () => {
  const {
    tab,
    setTab,
    resources,
    dbStats,
    candidates,
    mediaSummary,
    loadingCandidates,
    operatingEventId,
    jobs,
    totalJobs,
    jobsPage,
    jobsTotalPages,
    jobStatusFilter,
    setJobStatusFilter,
    loadingJobs,
    jobsSummary,
    backups,
    totalBackups,
    loadingBackups,
    runningBackup,
    backupNotice,
    fetchCandidates,
    fetchJobs,
    fetchBackups,
    handleStartArchive,
    handlePauseArchive,
    handleResumeArchive,
    handleRetryFailed,
    handleRunBackup
  } = useStoragePage();

  return (
    <div className="space-y-6">
      {/* Header */}
      <StorageHeader
        backupNotice={backupNotice}
        runningBackup={runningBackup}
        onRunBackup={handleRunBackup}
      />

      {/* Top Storage Metric Cards */}
      <StorageMetrics
        resources={resources}
        dbStats={dbStats}
        jobsSummary={jobsSummary}
      />

      {/* Navigation Tabs */}
      <div className="flex flex-col sm:flex-row bg-slate-200/70 p-1.5 rounded-2xl gap-1.5 shadow-inner">
        <button
          onClick={() => setTab('photos')}
          className={`flex-1 py-2 px-3 text-center rounded-xl text-xs font-bold transition-all cursor-pointer truncate ${
            tab === 'photos'
              ? 'bg-white text-purple-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Couple Photos Vault & R2 Migration
        </button>
        <button
          onClick={() => setTab('candidates')}
          className={`flex-1 py-2 px-3 text-center rounded-xl text-xs font-bold transition-all cursor-pointer truncate ${
            tab === 'candidates'
              ? 'bg-white text-purple-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Archive Candidates ({candidates.length})
        </button>
        <button
          onClick={() => setTab('jobs')}
          className={`flex-1 py-2 px-3 text-center rounded-xl text-xs font-bold transition-all cursor-pointer truncate ${
            tab === 'jobs'
              ? 'bg-white text-purple-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Live Queue ({totalJobs})
        </button>
        <button
          onClick={() => setTab('backups')}
          className={`flex-1 py-2 px-3 text-center rounded-xl text-xs font-bold transition-all cursor-pointer truncate ${
            tab === 'backups'
              ? 'bg-white text-purple-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Database Backups ({totalBackups})
        </button>
      </div>

      {/* Tab 0: Couple Photos Vault */}
      {tab === 'photos' && <CouplePhotosVaultTab />}

      {/* Super Admin Media Storage Engine Monitor (Shown on other tabs) */}
      {tab !== 'photos' && <StorageMediaEngineMonitor mediaSummary={mediaSummary} />}

      {/* Tab 1: Candidates View */}
      {tab === 'candidates' && (
        <ArchiveCandidatesTab
          candidates={candidates}
          loadingCandidates={loadingCandidates}
          operatingEventId={operatingEventId}
          onRefreshCandidates={fetchCandidates}
          onStartArchive={handleStartArchive}
          onPauseArchive={handlePauseArchive}
          onResumeArchive={handleResumeArchive}
        />
      )}

      {/* Tab 2: Live Archive Queue */}
      {tab === 'jobs' && (
        <LiveQueueTab
          jobs={jobs}
          totalJobs={totalJobs}
          jobsPage={jobsPage}
          jobsTotalPages={jobsTotalPages}
          jobStatusFilter={jobStatusFilter}
          onJobStatusFilterChange={setJobStatusFilter}
          loadingJobs={loadingJobs}
          jobsSummary={jobsSummary}
          onRetryFailed={handleRetryFailed}
          onPageChange={fetchJobs}
        />
      )}

      {/* Tab 3: Database Backups Ledger */}
      {tab === 'backups' && (
        <DatabaseBackupsTab
          backups={backups}
          loadingBackups={loadingBackups}
          onRefreshBackups={fetchBackups}
        />
      )}
    </div>
  );
};

export default StoragePage;
