import { useState, useEffect, useCallback } from 'react';
import { useAdmin } from '../../../context/AdminContext';
import { registrationsApi } from '../../../../../services/admin/registrationsApi';
import { Submission } from '../../../../../types';
import { Program } from '../../../../../types/event';
import { ExportFormat, ExportType } from '../types';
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
  onClose: () => void;
}

export const useBatchExport = ({ isOpen, defaultProgramId = '', onClose }: UseBatchExportOptions) => {
  const { programs } = useAdmin();

  // Filter state
  const [selectedFormat, setSelectedFormat] = useState<ExportFormat>('excel');
  const [exportProgramId, setExportProgramId] = useState(defaultProgramId || '');
  const [exportStatus, setExportStatus] = useState('all');
  const [exportPaymentStatus, setExportPaymentStatus] = useState('all');
  const [exportAttendance, setExportAttendance] = useState('all');
  const [exportType, setExportType] = useState<ExportType>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Loading & Preview state
  const [isExporting, setIsExporting] = useState(false);
  const [zipProgress, setZipProgress] = useState('');
  const [matchCount, setMatchCount] = useState<number | null>(null);
  const [countingMatches, setCountingMatches] = useState(false);
  const [showFrameReviewModal, setShowFrameReviewModal] = useState(false);

  // Sync defaultProgramId when modal opens
  useEffect(() => {
    if (isOpen) {
      if (defaultProgramId && defaultProgramId !== 'all') {
        setExportProgramId(defaultProgramId);
      }
    }
  }, [isOpen, defaultProgramId]);

  // Live Count Preview as user modifies filters
  useEffect(() => {
    if (!isOpen) return;

    const updatePreviewCount = async () => {
      try {
        setCountingMatches(true);
        const res = await registrationsApi.getSubmissions({
          programId: exportProgramId !== 'all' ? exportProgramId : undefined,
          status: exportStatus !== 'all' ? exportStatus : undefined,
          paymentStatus: exportPaymentStatus !== 'all' ? exportPaymentStatus : undefined,
          attendance: exportAttendance !== 'all' ? exportAttendance : undefined,
          search: searchQuery || undefined,
          limit: 5000
        });

        let list: Submission[] = res.submissions || [];
        if (exportType === 'vip') {
          list = list.filter((s: Submission) => s.inquiryId?.startsWith('IP') || Boolean((s as any).isVip));
        } else if (exportType === 'regular') {
          list = list.filter((s: Submission) => !s.inquiryId?.startsWith('IP') && !Boolean((s as any).isVip));
        }
        setMatchCount(list.length);
      } catch (_) {
        setMatchCount(null);
      } finally {
        setCountingMatches(false);
      }
    };

    const timer = setTimeout(updatePreviewCount, 300);
    return () => clearTimeout(timer);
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
    const res = await registrationsApi.getSubmissions({
      programId: exportProgramId !== 'all' ? exportProgramId : undefined,
      status: exportStatus !== 'all' ? exportStatus : undefined,
      paymentStatus: exportPaymentStatus !== 'all' ? exportPaymentStatus : undefined,
      attendance: exportAttendance !== 'all' ? exportAttendance : undefined,
      search: searchQuery || undefined,
      limit: 5000
    });

    let list: Submission[] = res.submissions || [];
    if (exportType === 'vip') {
      list = list.filter((s: Submission) => s.inquiryId?.startsWith('IP') || Boolean((s as any).isVip));
    } else if (exportType === 'regular') {
      list = list.filter((s: Submission) => !s.inquiryId?.startsWith('IP') && !Boolean((s as any).isVip));
    }
    return list;
  }, [exportProgramId, exportStatus, exportPaymentStatus, exportAttendance, exportType, searchQuery]);

  const handleExport = async () => {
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
