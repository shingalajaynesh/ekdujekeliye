import { useState, useEffect, useCallback } from 'react';
import { useAdmin } from '../../../context/AdminContext';
import { registrationsApi } from '../../../../../services/admin/registrationsApi';
import { Submission } from '../../../../../types';
import { Program } from '../../../../../types/event';
import { ExportFormat, ExportType } from '../types';
import { auditApi } from '@/services/admin/auditApi';
import {
  generateExcelDownload,
  generatePdfPrintView,
  handleDownloadFramedZip,
  handleDownloadRawZip
} from '../services/exportGenerators';
import toast from 'react-hot-toast';

interface UseBatchExportOptions {
  isOpen: boolean;
  defaultProgramId?: string;
  defaultStatus?: string;
  defaultPaymentStatus?: string;
  defaultAttendance?: string;
  defaultType?: ExportType;
  onClose: () => void;
}

export const useBatchExport = ({
  isOpen,
  defaultProgramId = '',
  defaultStatus = 'all',
  defaultPaymentStatus = 'all',
  defaultAttendance = 'all',
  defaultType = 'all',
  onClose
}: UseBatchExportOptions) => {
  const { programs, hasFeature } = useAdmin();

  // Filter state
  const [selectedFormat, setSelectedFormat] = useState<ExportFormat>('excel');
  const [exportProgramId, setExportProgramId] = useState(defaultProgramId || '');
  const [exportStatus, setExportStatus] = useState(defaultStatus || 'all');
  const [exportPaymentStatus, setExportPaymentStatus] = useState(defaultPaymentStatus || 'all');
  const [exportAttendance, setExportAttendance] = useState(defaultAttendance || 'all');
  const [exportType, setExportType] = useState<ExportType>(defaultType || 'all');
  const [searchQuery, setSearchQuery] = useState('');

  // Loading & Preview state
  const [isExporting, setIsExporting] = useState(false);
  const [zipProgress, setZipProgress] = useState('');
  const [matchCount, setMatchCount] = useState<number | null>(null);
  const [countingMatches, setCountingMatches] = useState(false);
  const [showFrameReviewModal, setShowFrameReviewModal] = useState(false);

  // Sync defaults when modal opens
  useEffect(() => {
    if (isOpen) {
      if (defaultProgramId && defaultProgramId !== 'all') {
        setExportProgramId(defaultProgramId);
      } else {
        setExportProgramId('');
      }
      if (defaultStatus && defaultStatus !== 'all') {
        setExportStatus(defaultStatus);
      } else {
        setExportStatus('all');
      }
      if (defaultPaymentStatus && defaultPaymentStatus !== 'all') {
        setExportPaymentStatus(defaultPaymentStatus);
      } else {
        setExportPaymentStatus('all');
      }
      if (defaultAttendance && defaultAttendance !== 'all') {
        setExportAttendance(defaultAttendance);
      } else {
        setExportAttendance('all');
      }
      if (defaultType) {
        setExportType(defaultType);
      }
    }
  }, [isOpen, defaultProgramId, defaultStatus, defaultPaymentStatus, defaultAttendance, defaultType]);

  // Live Count Preview as user modifies filters
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    const updatePreviewCount = async () => {
      try {
        setCountingMatches(true);
        const isVipParam = exportType === 'vip' ? 'true' : exportType === 'regular' ? 'false' : undefined;
        const res = await registrationsApi.getSubmissions({
          programId: exportProgramId && exportProgramId !== 'all' ? exportProgramId : undefined,
          status: exportStatus !== 'all' ? exportStatus : undefined,
          paymentStatus: exportPaymentStatus !== 'all' ? exportPaymentStatus : undefined,
          attendance: exportAttendance !== 'all' ? exportAttendance : undefined,
          isVip: isVipParam,
          search: searchQuery.trim() || undefined,
          limit: 1
        });

        if (isMounted) {
          const count = res.total ?? res.totalSubmissions ?? (res.submissions?.length || 0);
          setMatchCount(count);
        }
      } catch (_) {
        if (isMounted) {
          setMatchCount(null);
        }
      } finally {
        if (isMounted) {
          setCountingMatches(false);
        }
      }
    };

    const timer = setTimeout(updatePreviewCount, 250);
    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [
    isOpen,
    exportProgramId,
    exportStatus,
    exportPaymentStatus,
    exportAttendance,
    exportType,
    searchQuery
  ]);

  const fetchFilteredRecords = useCallback(async (): Promise<Submission[]> => {
    const isVipParam = exportType === 'vip' ? 'true' : exportType === 'regular' ? 'false' : undefined;
    const baseParams = {
      programId: exportProgramId && exportProgramId !== 'all' ? exportProgramId : undefined,
      status: exportStatus !== 'all' ? exportStatus : undefined,
      paymentStatus: exportPaymentStatus !== 'all' ? exportPaymentStatus : undefined,
      attendance: exportAttendance !== 'all' ? exportAttendance : undefined,
      isVip: isVipParam,
      search: searchQuery.trim() || undefined,
    };

    const CHUNK_SIZE = 5000;
    setZipProgress('Fetching registration records...');
    const firstRes = await registrationsApi.getSubmissions({
      ...baseParams,
      page: 1,
      limit: CHUNK_SIZE
    });

    let list: Submission[] = firstRes.submissions || [];
    const totalCount = firstRes.total ?? firstRes.totalSubmissions ?? list.length;

    if (totalCount > list.length) {
      const totalPages = Math.ceil(totalCount / CHUNK_SIZE);
      for (let p = 2; p <= totalPages; p++) {
        setZipProgress(`Loading records (${list.length} of ${totalCount})...`);
        const nextRes = await registrationsApi.getSubmissions({
          ...baseParams,
          page: p,
          limit: CHUNK_SIZE
        });
        if (nextRes.submissions && nextRes.submissions.length > 0) {
          list = list.concat(nextRes.submissions);
        } else {
          break;
        }
      }
    }

    return list;
  }, [exportProgramId, exportStatus, exportPaymentStatus, exportAttendance, exportType, searchQuery]);

  const handleExport = async () => {
    if (!hasFeature('export_data')) {
      toast.error('Data export permission is disabled for your account.');
      return;
    }
    try {
      setIsExporting(true);
      setZipProgress('Fetching records...');
      const list = await fetchFilteredRecords();

      if (list.length === 0) {
        toast.error('No registration records found for the selected filter combinations.');
        return;
      }

      const progName =
        exportProgramId && exportProgramId !== 'all'
          ? programs.find((p: Program) => p.id === exportProgramId)?.name || exportProgramId
          : 'All_Batches';

      if (selectedFormat === 'excel') {
        generateExcelDownload(list, programs, onClose);
      } else if (selectedFormat === 'pdf') {
        generatePdfPrintView(list, programs, exportProgramId, onClose);
      } else if (selectedFormat === 'framed_zip') {
        await handleDownloadFramedZip(list, progName, setZipProgress, onClose);
      } else if (selectedFormat === 'raw_zip') {
        await handleDownloadRawZip(list, progName, setZipProgress, onClose);
      }

      void auditApi.trackAction({
        category: 'EXPORT',
        action: `BATCH_EXPORT_${String(selectedFormat).toUpperCase()}`,
        entityType: 'Registration',
        entityId: progName,
        eventId: exportProgramId || 'all',
        summary: `Exported ${list.length} registration record(s) as ${String(selectedFormat).toUpperCase()} (${progName})`,
        metadata: {
          format: selectedFormat,
          exportedCount: list.length,
          exportProgramId: exportProgramId || 'all',
          exportStatus,
          exportPaymentStatus,
          exportAttendance,
          exportType,
          searchQuery
        }
      });
    } catch (err: any) {
      toast.error('Export failed: ' + (err.message || 'Unknown error'));
    } finally {
      setIsExporting(false);
      setZipProgress('');
    }
  };

  return {
    programs,
    selectedFormat,
    setSelectedFormat,
    exportProgramId,
    setExportProgramId,
    exportStatus,
    setExportStatus,
    exportPaymentStatus,
    setExportPaymentStatus,
    exportAttendance,
    setExportAttendance,
    exportType,
    setExportType,
    searchQuery,
    setSearchQuery,
    isExporting,
    zipProgress,
    matchCount,
    countingMatches,
    showFrameReviewModal,
    setShowFrameReviewModal,
    handleExport
  };
};
