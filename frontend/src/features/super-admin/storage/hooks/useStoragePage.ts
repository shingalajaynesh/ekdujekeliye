'use client';

import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { useAdmin } from '@/features/admin/context/AdminContext';
import { archiveApi } from '@/services/admin/archiveApi';
import { backupsApi } from '@/services/admin/backupsApi';
import { resourcesApi } from '@/services/admin/resourcesApi';
import { settingsApi } from '@/services/admin/settingsApi';
import {
  ArchiveCandidate,
  MediaArchiveJob,
  BackupRecordItem,
  DatabaseStats,
  MediaStorageSummary
} from '@/types';

export function useStoragePage() {
  const { selectedProgramId } = useAdmin();

  const [tab, setTab] = useState<'photos' | 'candidates' | 'jobs' | 'backups'>(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const sub = (urlParams.get('subtab') || urlParams.get('subTab') || urlParams.get('storageTab') || '').toLowerCase().trim();
      if (sub === 'candidates') return 'candidates';
      if (sub === 'jobs') return 'jobs';
      if (sub === 'backups') return 'backups';
      if (sub === 'photos' || sub === 'vault') return 'photos';
    }
    return 'photos';
  });

  // Telemetry
  const [resources, setResources] = useState<any | null>(null);
  const [dbStats, setDbStats] = useState<DatabaseStats | null>(null);

  // Candidates
  const [candidates, setCandidates] = useState<ArchiveCandidate[]>([]);
  const [mediaSummary, setMediaSummary] = useState<MediaStorageSummary | null>(null);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [queuingEventId, setQueuingEventId] = useState<string | null>(null);
  const [operatingEventId, setOperatingEventId] = useState<string | null>(null);

  // Jobs
  const [jobs, setJobs] = useState<MediaArchiveJob[]>([]);
  const [totalJobs, setTotalJobs] = useState(0);
  const [jobsPage, setJobsPage] = useState(1);
  const [jobsTotalPages, setJobsTotalPages] = useState(1);
  const [jobStatusFilter, setJobStatusFilter] = useState('all');
  const [loadingJobs, setLoadingJobs] = useState(false);
  const [jobsSummary, setJobsSummary] = useState<any>({
    QUEUED: 0,
    COPYING: 0,
    VERIFIED: 0,
    FAILED: 0
  });

  // Backups
  const [backups, setBackups] = useState<BackupRecordItem[]>([]);
  const [totalBackups, setTotalBackups] = useState(0);
  const [loadingBackups, setLoadingBackups] = useState(false);
  const [runningBackup, setRunningBackup] = useState(false);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);

  const fetchTelemetry = async () => {
    try {
      const [res, db] = await Promise.all([
        resourcesApi.getSystemResources().catch(() => null),
        settingsApi.getDbStatus().catch(() => null)
      ]);
      if (res) setResources(res);
      if (db) setDbStats(db);
    } catch (e) {
      console.error('Failed to load storage telemetry:', e);
    }
  };

  const fetchCandidates = async () => {
    try {
      setLoadingCandidates(true);
      const res = await archiveApi.getCandidatesWithSummary();
      setCandidates(res.candidates);
      if (res.summary) setMediaSummary(res.summary);
    } catch (err) {
      console.error('Failed to fetch candidates:', err);
    } finally {
      setLoadingCandidates(false);
    }
  };

  const fetchJobs = async (page = 1) => {
    try {
      setLoadingJobs(true);
      const res = await archiveApi.getJobs({
        page,
        limit: 25,
        status: jobStatusFilter,
        eventId: selectedProgramId !== 'all' ? selectedProgramId : undefined
      });
      setJobs(res.jobs || []);
      setTotalJobs(res.total || 0);
      setJobsTotalPages(res.totalPages || 1);
      setJobsPage(res.page || page);
      if (res.summary) setJobsSummary(res.summary);
    } catch (err) {
      console.error('Failed to fetch jobs:', err);
    } finally {
      setLoadingJobs(false);
    }
  };

  const fetchBackups = async () => {
    try {
      setLoadingBackups(true);
      const res = await backupsApi.getBackups({ limit: 20 });
      setBackups(res.backups || []);
      setTotalBackups(res.total || 0);
    } catch (err) {
      console.error('Failed to fetch backups:', err);
    } finally {
      setLoadingBackups(false);
    }
  };

  useEffect(() => {
    fetchTelemetry();
    fetchCandidates();
    fetchJobs(1);
    fetchBackups();

    const interval = setInterval(() => {
      fetchCandidates();
      fetchTelemetry();
      fetchJobs(1);
    }, 20000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (tab === 'jobs') fetchJobs(1);
    if (tab === 'backups') fetchBackups();
  }, [tab, jobStatusFilter, selectedProgramId]);

  const handleStartArchive = async (eventId: string) => {
    if (
      !confirm(
        'Start automatic Google Drive archive for this completed event? The worker will process batches automatically.'
      )
    )
      return;
    try {
      setOperatingEventId(eventId);
      const res = await archiveApi.startEventArchive(eventId);
      toast.success(res.message);
      fetchCandidates();
      fetchJobs(1);
    } catch (err: any) {
      toast.error(err.message || 'Failed to start archive.');
    } finally {
      setOperatingEventId(null);
    }
  };

  const handlePauseArchive = async (eventId: string) => {
    try {
      setOperatingEventId(eventId);
      const res = await archiveApi.pauseEventArchive(eventId);
      toast.success(res.message);
      fetchCandidates();
    } catch (err: any) {
      toast.error(err.message || 'Failed to pause archive.');
    } finally {
      setOperatingEventId(null);
    }
  };

  const handleResumeArchive = async (eventId: string) => {
    try {
      setOperatingEventId(eventId);
      const res = await archiveApi.resumeEventArchive(eventId);
      toast.success(res.message);
      fetchCandidates();
    } catch (err: any) {
      toast.error(err.message || 'Failed to resume archive.');
    } finally {
      setOperatingEventId(null);
    }
  };

  const handleRetryEventFailed = async (eventId: string) => {
    try {
      setOperatingEventId(eventId);
      const res = await archiveApi.retryEventFailed(eventId);
      toast.success(res.message);
      fetchCandidates();
      fetchJobs(1);
    } catch (err: any) {
      toast.error(err.message || 'Failed to retry failed jobs.');
    } finally {
      setOperatingEventId(null);
    }
  };

  const handleQueueEvent = async (eventId: string) => {
    if (
      !confirm(
        'Queue couple photos from this event for direct Cloudinary -> Google Drive archiving?'
      )
    )
      return;
    try {
      setQueuingEventId(eventId);
      const res = await archiveApi.queueEventArchive(eventId);
      toast.success(res.message);
      fetchCandidates();
      fetchJobs(1);
    } catch (err: any) {
      toast.error(err.message || 'Failed to queue event for archive.');
    } finally {
      setQueuingEventId(null);
    }
  };

  const handleRetryFailed = async () => {
    try {
      const res = await archiveApi.retryFailed(
        selectedProgramId !== 'all' ? selectedProgramId : undefined
      );
      toast.success(res.message);
      fetchJobs(1);
    } catch (err: any) {
      toast.error(err.message || 'Failed to retry jobs.');
    }
  };

  const handleRunBackup = async () => {
    if (runningBackup) return;
    if (
      !confirm(
        'Generate an immediate compressed database snapshot with SHA-256 integrity verification?'
      )
    )
      return;
    try {
      setRunningBackup(true);
      setBackupNotice(null);
      await backupsApi.runBackupNow('manual');
      setBackupNotice('Created — waiting for Drive sync');
      toast.success('Database backup created successfully!');
      fetchBackups();
    } catch (err: any) {
      toast.error(err.message || 'Backup failed.');
    } finally {
      setRunningBackup(false);
    }
  };

  return {
    tab,
    setTab,
    resources,
    dbStats,
    candidates,
    mediaSummary,
    loadingCandidates,
    queuingEventId,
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
    fetchTelemetry,
    fetchCandidates,
    fetchJobs,
    fetchBackups,
    handleStartArchive,
    handlePauseArchive,
    handleResumeArchive,
    handleRetryEventFailed,
    handleQueueEvent,
    handleRetryFailed,
    handleRunBackup
  };
}
