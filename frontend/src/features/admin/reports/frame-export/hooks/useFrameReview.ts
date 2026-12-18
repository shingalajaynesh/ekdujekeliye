import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useAdmin } from '../../../context/AdminContext';
import {
  FrameDuplicateEntry,
  FrameExportLogEntry,
  registrationsApi
} from '../../../../../services/admin/registrationsApi';
import { Submission } from '../../../../../types';
import {
  CoordField,
  CoordPatch,
  ExportImageFormat,
  PaymentFilter,
  PrintStatusFilter,
  ReadyDownloadState,
  TierFilter,
  TierSummaryItem,
  isFrameAdjusted,
  isFramePrinted
} from '../types';
import {
  frameToken,
  matchCplToken,
  loadSafeCanvasImage,
  loadSubmissionBestPhoto,
  drawFramedPhotoOnCanvas,
  getCanvasBlob,
  triggerBlobDownload,
  CANONICAL_25OCT_TIERS,
  isMega25OctProgram,
  normalizeTierKey,
  isPhotoFrameTier,
  buildFramedPhotosZip,
  buildRawPhotosZip
} from '../services/canvasUtils';
import toast from 'react-hot-toast';

interface UseFrameReviewOptions {
  isOpen: boolean;
  defaultProgramId?: string;
}

export const useFrameReview = ({ isOpen, defaultProgramId = '' }: UseFrameReviewOptions) => {
  const { programs } = useAdmin();

  const [selectedProgramId, setSelectedProgramId] = useState<string>(defaultProgramId || '');
  const [cplSearchQuery, setCplSearchQuery] = useState('');
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [selectedInquiryIds, setSelectedInquiryIds] = useState<string[]>([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 30;

  const [expandedAlignIds, setExpandedAlignIds] = useState<Record<string, boolean>>({});
  const [globalFrameImg, setGlobalFrameImg] = useState<HTMLImageElement | null>(null);

  const [exportFormat, setExportFormat] = useState<ExportImageFormat>('jpeg');
  const [autoMarkPrinted, setAutoMarkPrinted] = useState<boolean>(true);
  const [zipping, setZipping] = useState(false);
  const [zipProgress, setZipProgress] = useState('');
  const [zipPercent, setZipPercent] = useState<number | null>(null);
  const [readyDownload, setReadyDownload] = useState<ReadyDownloadState | null>(null);

  const [savingId, setSavingId] = useState<string | null>(null);
  const [downloadingSingleId, setDownloadingSingleId] = useState<string | null>(null);
  const [savedSuccessIds, setSavedSuccessIds] = useState<Record<string, boolean>>({});
  const [autoSavingMap, setAutoSavingMap] = useState<Record<string, 'saving' | 'saved'>>({});

  const [printStatusFilter, setPrintStatusFilter] = useState<PrintStatusFilter>('UNPRINTED');
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>('PAID');
  const [tierFilter, setTierFilter] = useState<TierFilter>('ALL');

  const [exportLogs, setExportLogs] = useState<FrameExportLogEntry[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [isLogDrawerOpen, setIsLogDrawerOpen] = useState(false);

  const [checkingDuplicates, setCheckingDuplicates] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState<{
    isOpen: boolean;
    actionType: 'zip' | 'single';
    actionLabel: string;
    duplicates: FrameDuplicateEntry[];
    freshIds: string[];
    candidateSubmissions: Submission[];
  }>({
    isOpen: false,
    actionType: 'zip',
    actionLabel: 'Framed ZIP',
    duplicates: [],
    freshIds: [],
    candidateSubmissions: []
  });

  const autoSaveTimerRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const fetchAbortRef = useRef<AbortController | null>(null);
  const wasOpenRef = useRef(false);
  const prevSessionIdRef = useRef<string>('');

  // Always default to Pending Print (UNPRINTED) whenever the modal opens,
  // and reset selection tracking on close/reopen.
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setPrintStatusFilter('UNPRINTED');
      setCurrentPage(1);
      prevSessionIdRef.current = '';
    } else if (!isOpen && wasOpenRef.current) {
      prevSessionIdRef.current = '';
    }
    wasOpenRef.current = isOpen;
  }, [isOpen]);

  // Sync defaultProgramId on open
  useEffect(() => {
    if (isOpen) {
      if (defaultProgramId && defaultProgramId !== 'all') {
        setSelectedProgramId(defaultProgramId);
      } else if (!selectedProgramId && programs.length > 0) {
        setSelectedProgramId(programs[0].id);
      }
    }
  }, [isOpen, defaultProgramId, programs, selectedProgramId]);

  // Pre-load compressed frame template cleanly once (persisted in LRU cache across openings)
  useEffect(() => {
    if (!isOpen || globalFrameImg) return;
    let active = true;
    loadSafeCanvasImage('/frame_template.webp').then((img) => {
      if (!active) return;
      if (img) {
        setGlobalFrameImg(img);
      } else {
        loadSafeCanvasImage('/frame_template.png').then((pngImg) => {
          if (active && pngImg) setGlobalFrameImg(pngImg);
        });
      }
    });
    return () => {
      active = false;
    };
  }, [isOpen, globalFrameImg]);

  const selectedProgram = useMemo(
    () => programs.find((p) => p.id === selectedProgramId) || null,
    [programs, selectedProgramId]
  );

  const isMega25Oct = useMemo(
    () => isMega25OctProgram(selectedProgramId, selectedProgram),
    [selectedProgramId, selectedProgram]
  );

  const programsRef = useRef(programs);
  useEffect(() => {
    programsRef.current = programs;
  }, [programs]);

  const submissionsRef = useRef(submissions);
  useEffect(() => {
    submissionsRef.current = submissions;
  }, [submissions]);

  const fetchSubmissionsForFrames = useCallback(async () => {
    if (!selectedProgramId) {
      setSubmissions([]);
      setSelectedInquiryIds([]);
      return;
    }

    if (fetchAbortRef.current) {
      fetchAbortRef.current.abort();
    }
    const controller = new AbortController();
    fetchAbortRef.current = controller;

    try {
      setLoadingSubmissions(true);
      const res = await registrationsApi.getSubmissions({
        programId: selectedProgramId !== 'all' ? selectedProgramId : undefined,
        limit: 3000,
        view: 'frame_review',
        signal: controller.signal
      });

      const selectedProg = programsRef.current.find((p) => p.id === selectedProgramId);
      const rawList: Submission[] = res.submissions || [];
      const list = rawList.filter((s) => {
        if (selectedProgramId === 'all') return true;
        return (
          s.programId === selectedProgramId ||
          (selectedProg?.slug && s.programId === selectedProg.slug) ||
          (selectedProg?.date && s.programDate === selectedProg.date)
        );
      });

      setSubmissions(list);
    } catch (err: any) {
      if (err?.name === 'AbortError' || err?.message?.includes('aborted')) return;
      console.error('Failed to fetch submissions for frames:', err);
      toast.error('Failed to load registrations with photos.');
    } finally {
      if (fetchAbortRef.current === controller) {
        setLoadingSubmissions(false);
      }
    }
  }, [selectedProgramId]);

  useEffect(() => {
    if (isOpen) {
      fetchSubmissionsForFrames();
    }
    return () => {
      if (fetchAbortRef.current) fetchAbortRef.current.abort();
    };
  }, [isOpen, fetchSubmissionsForFrames]);

  const fetchExportLogs = useCallback(async () => {
    if (!selectedProgramId) return;
    try {
      setLoadingLogs(true);
      const res = await registrationsApi.getFrameExportLogs(selectedProgramId, 25);
      setExportLogs(res.logs || []);
    } catch (err) {
      console.warn('Could not load frame export logs:', err);
    } finally {
      setLoadingLogs(false);
    }
  }, [selectedProgramId]);

  useEffect(() => {
    if (isOpen && isLogDrawerOpen) {
      fetchExportLogs();
    }
  }, [isOpen, isLogDrawerOpen, fetchExportLogs]);

  // Cohort filtered by Payment Status
  const currentCohort = useMemo(() => {
    return submissions.filter((sub) => {
      const isPaid = sub.status === 'approved' || sub.payment?.status === 'captured';
      if (paymentFilter === 'PAID') return isPaid;
      if (paymentFilter === 'PENDING') return !isPaid;
      return true;
    });
  }, [submissions, paymentFilter]);

  const totalAllCount = submissions.length;
  const paidCount = useMemo(
    () => submissions.filter((s) => s.status === 'approved' || s.payment?.status === 'captured').length,
    [submissions]
  );
  const pendingCount = useMemo(
    () => submissions.filter((s) => s.status !== 'approved' && s.payment?.status !== 'captured').length,
    [submissions]
  );

  // Event-scoped Available Tiers (never leak 25 Oct categories onto 6 Dec or other non-zoned events!)
  const availableTiers = useMemo<TierSummaryItem[]>(() => {
    const countsMap: Record<string, number> = {};
    let withFrameCount = 0;

    const configuredZones =
      selectedProgram?.hasZones && Array.isArray(selectedProgram?.zones) && selectedProgram.zones.length > 0
        ? selectedProgram.zones
        : null;

    currentCohort.forEach((sub) => {
      const key = normalizeTierKey(sub.zoneId, sub.zoneName);
      countsMap[key] = (countsMap[key] || 0) + 1;
      if (isPhotoFrameTier(sub.zoneId, sub.zoneName)) {
        withFrameCount++;
      }
    });

    const items: TierSummaryItem[] = [
      {
        id: 'ALL',
        name: 'All Passes',
        count: currentCohort.length,
        hasPhotoFrame: false
      }
    ];

    const seenIds = new Set<string>(['ALL']);

    if (withFrameCount > 0 || isMega25Oct) {
      items.push({
        id: 'WITH_FRAME',
        name: 'Photo Frame Included',
        badge: 'Eligible',
        count: withFrameCount,
        hasPhotoFrame: true
      });
      seenIds.add('WITH_FRAME');
    }

    if (isMega25Oct) {
      CANONICAL_25OCT_TIERS.forEach((tier) => {
        seenIds.add(tier.id);
        items.push({
          id: tier.id,
          name: tier.name,
          price: tier.price,
          badge: tier.badge,
          hasPhotoFrame: tier.hasPhotoFrame,
          count: countsMap[tier.id] || 0
        });
      });
    } else if (configuredZones) {
      configuredZones.forEach((z) => {
        const key = normalizeTierKey(z.id, z.name);
        if (seenIds.has(key)) return;
        seenIds.add(key);
        const canonical = CANONICAL_25OCT_TIERS.find((t) => t.id === key);
        items.push({
          id: key,
          name: z.name || canonical?.name || key,
          price: z.price,
          badge: z.badge || canonical?.badge || z.name,
          hasPhotoFrame: (z as { hasPhotoFrame?: boolean }).hasPhotoFrame ?? canonical?.hasPhotoFrame ?? isPhotoFrameTier(z.id, z.name),
          count: countsMap[key] || 0
        });
      });
    }

    // Add any actual non-general custom tiers present in database registrations
    Object.keys(countsMap).forEach((key) => {
      if (!seenIds.has(key) && key !== 'general' && countsMap[key] > 0) {
        seenIds.add(key);
        const sampleSub = currentCohort.find((s) => normalizeTierKey(s.zoneId, s.zoneName) === key);
        items.push({
          id: key,
          name: sampleSub?.zoneName || key,
          price: sampleSub?.zonePrice,
          badge: sampleSub?.zoneName || 'Category',
          hasPhotoFrame: isPhotoFrameTier(sampleSub?.zoneId, sampleSub?.zoneName),
          count: countsMap[key]
        });
      }
    });

    // Only expose "Standard / Other" tier pill if this event actually has multiple tiers alongside untiered records
    if (countsMap['general'] > 0 && items.length > 1) {
      items.push({
        id: 'general',
        name: 'Standard / Other',
        badge: 'General',
        hasPhotoFrame: false,
        count: countsMap['general']
      });
    }

    return items;
  }, [currentCohort, isMega25Oct, selectedProgram]);

  // Reset invalid tierFilter cleanly when switching programs
  useEffect(() => {
    setTierFilter((prev) => {
      if (prev === 'ALL') return prev;
      return availableTiers.some((t) => t.id === prev) ? prev : 'ALL';
    });
  }, [selectedProgramId, availableTiers]);

  // Cohort filtered by Tier Filter
  const tierScopedCohort = useMemo(() => {
    if (tierFilter === 'ALL') return currentCohort;
    if (tierFilter === 'WITH_FRAME') {
      return currentCohort.filter((sub) => isPhotoFrameTier(sub.zoneId, sub.zoneName));
    }
    const filterLower = tierFilter.toLowerCase();
    return currentCohort.filter((sub) => {
      const subTierKey = normalizeTierKey(sub.zoneId, sub.zoneName);
      return (
        subTierKey === filterLower ||
        (sub.zoneId || '').toLowerCase() === filterLower ||
        (sub.zoneName || '').toLowerCase() === filterLower
      );
    });
  }, [currentCohort, tierFilter]);

  const totalCount = tierScopedCohort.length;
  const unprintedCount = useMemo(
    () => tierScopedCohort.filter((s) => !isFramePrinted(s)).length,
    [tierScopedCohort]
  );
  const modifiedCount = useMemo(
    () => tierScopedCohort.filter((s) => isFrameAdjusted(s)).length,
    [tierScopedCohort]
  );
  const exportedCount = useMemo(
    () => tierScopedCohort.filter((s) => isFramePrinted(s)).length,
    [tierScopedCohort]
  );

  const searchedTokens = useMemo(() => {
    return cplSearchQuery
      .split(/[\s,]+/)
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
  }, [cplSearchQuery]);

  const isBulkSearch = searchedTokens.length > 1;

  const filteredSubmissions = useMemo(() => {
    return tierScopedCohort.filter((sub) => {
      if (printStatusFilter === 'UNPRINTED') {
        if (isFramePrinted(sub)) return false;
      } else if (printStatusFilter === 'MODIFIED') {
        if (!isFrameAdjusted(sub)) return false;
      } else if (printStatusFilter === 'EXPORTED') {
        if (!isFramePrinted(sub)) return false;
      }

      if (!cplSearchQuery.trim()) return true;
      // Match the inquiry number as before, or a full seat number (e.g. EK11-NY-005) printed on the frame.
      // Bare numbers keep matching inquiry numbers only, so "5" does not also pull in seat 005.
      return searchedTokens.some(
        (token) =>
          matchCplToken(sub.inquiryId, token, isBulkSearch) ||
          Boolean(sub.seatNumber && sub.seatNumber.toUpperCase() === token.trim().toUpperCase())
      );
    });
  }, [tierScopedCohort, printStatusFilter, cplSearchQuery, searchedTokens, isBulkSearch]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedProgramId, paymentFilter, printStatusFilter, tierFilter, cplSearchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredSubmissions.length / pageSize));

  const paginatedSubmissions = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredSubmissions.slice(start, start + pageSize);
  }, [filteredSubmissions, currentPage, pageSize]);

  const selectedFilteredSubmissions = useMemo(() => {
    const idSet = new Set(selectedInquiryIds);
    return filteredSubmissions.filter((s) => idSet.has(s.inquiryId));
  }, [filteredSubmissions, selectedInquiryIds]);

  const selectedCount = selectedFilteredSubmissions.length;

  // Sync default selection once fresh submissions finish loading per session/open
  useEffect(() => {
    if (!isOpen || loadingSubmissions) return;
    if (selectedProgramId && prevSessionIdRef.current !== selectedProgramId) {
      prevSessionIdRef.current = selectedProgramId;
      setSelectedInquiryIds(filteredSubmissions.map((s) => s.inquiryId));
    }
  }, [isOpen, loadingSubmissions, selectedProgramId, filteredSubmissions]);

  const triggerAutoSave = useCallback((inquiryId: string, fullCoords: Required<CoordPatch>) => {
    if (autoSaveTimerRef.current[inquiryId]) {
      clearTimeout(autoSaveTimerRef.current[inquiryId]);
    }
    setAutoSavingMap((prev) => ({ ...prev, [inquiryId]: 'saving' }));

    autoSaveTimerRef.current[inquiryId] = setTimeout(async () => {
      try {
        await registrationsApi.updateSubmission(inquiryId, fullCoords);
        setAutoSavingMap((prev) => ({ ...prev, [inquiryId]: 'saved' }));
        setTimeout(() => {
          setAutoSavingMap((prev) => {
            const next = { ...prev };
            delete next[inquiryId];
            return next;
          });
        }, 1800);
      } catch (err) {
        console.error('Auto-save error for', inquiryId, err);
        setAutoSavingMap((prev) => {
          const next = { ...prev };
          delete next[inquiryId];
          return next;
        });
      }
    }, 550);
  }, []);

  // Batched coordinate update (single React state update + single backend PUT)
  // Adjusting photo framing marks frameAdjusted=true while preserving print status (EXPORTED vs NOT_EXPORTED).
  const updateCoords = useCallback(
    (inquiryId: string, patch: CoordPatch) => {
      let coordsToSave: Required<CoordPatch> | null = null;
      const adjustedAt = new Date().toISOString();

      setSubmissions((prev) =>
        prev.map((sub) => {
          if (sub.inquiryId !== inquiryId) return sub;
          const updated = {
            ...sub,
            ...patch,
            frameAdjusted: true,
            frameAdjustedAt: adjustedAt
          };
          coordsToSave = {
            photoZoom: updated.photoZoom ?? 1.0,
            photoOffsetX: updated.photoOffsetX ?? 0,
            photoOffsetY: updated.photoOffsetY ?? 0,
            photoRotate: updated.photoRotate ?? 0
          };
          return updated;
        })
      );

      if (coordsToSave) {
        triggerAutoSave(inquiryId, coordsToSave);
      }
    },
    [triggerAutoSave]
  );

  const updateCoord = useCallback(
    (inquiryId: string, field: CoordField, value: number) => {
      updateCoords(inquiryId, { [field]: value });
    },
    [updateCoords]
  );

  const handleRotatePhoto = useCallback(
    (inquiryId: string, deltaDeg: number = 90) => {
      const target = submissionsRef.current.find((s) => s.inquiryId === inquiryId);
      const cur = target?.photoRotate ?? 0;
      const next = (((cur + deltaDeg) % 360) + 360) % 360;
      updateCoords(inquiryId, { photoRotate: next });
    },
    [updateCoords]
  );

  const handleSaveSingleAlignment = useCallback(async (sub: Submission) => {
    if (autoSaveTimerRef.current[sub.inquiryId]) {
      clearTimeout(autoSaveTimerRef.current[sub.inquiryId]);
    }
    try {
      setSavingId(sub.inquiryId);
      const payload = {
        photoZoom: sub.photoZoom ?? 1.0,
        photoOffsetX: sub.photoOffsetX ?? 0,
        photoOffsetY: sub.photoOffsetY ?? 0,
        photoRotate: sub.photoRotate ?? 0
      };
      await registrationsApi.updateSubmission(sub.inquiryId, payload);
      const adjustedAt = new Date().toISOString();
      setSavedSuccessIds((prev) => ({ ...prev, [sub.inquiryId]: true }));
      setSubmissions((prev) =>
        prev.map((s) =>
          s.inquiryId === sub.inquiryId
            ? {
                ...s,
                ...payload,
                frameAdjusted: true,
                frameAdjustedAt: adjustedAt
              }
            : s
        )
      );
      toast.success(`Alignment saved for ${sub.inquiryId}`);
      setTimeout(() => {
        setSavedSuccessIds((prev) => ({ ...prev, [sub.inquiryId]: false }));
      }, 2200);
    } catch (err: any) {
      toast.error(err.message || 'Failed to save alignment.');
    } finally {
      setSavingId(null);
    }
  }, []);

  const handleMarkSelectedExported = useCallback(
    async (status: 'EXPORTED' | 'NOT_EXPORTED', customIds?: string[], batchNumber?: number, note?: string) => {
      const targetIds = customIds || selectedFilteredSubmissions.map((s) => s.inquiryId);
      if (targetIds.length === 0) {
        toast.error('No registrations selected.');
        return;
      }
      // Guard against accidental bulk print/reset clicks (e.g. "Reset Selected" / "Mark Printed" on whole event)
      if (!customIds) {
        if (status === 'NOT_EXPORTED') {
          const confirmed = window.confirm(
            `Are you sure you want to RESET ${targetIds.length} selected photo(s) back to Pending Print (Unprinted)? Already printed records in this selection will become Pending Print.`
          );
          if (!confirmed) return;
        } else if (status === 'EXPORTED' && targetIds.length > 5) {
          const confirmed = window.confirm(
            `Manually mark ${targetIds.length} selected photo(s) as PRINTED without downloading a new ZIP?`
          );
          if (!confirmed) return;
        }
      }
      try {
        const res = await registrationsApi.markFramesExported(targetIds, batchNumber, status, {
          programId: selectedProgramId,
          note: note || (status === 'NOT_EXPORTED' ? 'Manual reset to unprinted' : 'Manual mark printed')
        });
        const idSet = new Set(targetIds);
        setSubmissions((prev) =>
          prev.map((s) =>
            idSet.has(s.inquiryId)
              ? {
                  ...s,
                  frameExportStatus: status,
                  frameExportedAt: status === 'EXPORTED' ? res.exportedAt || new Date().toISOString() : undefined,
                  frameExportBatch: status === 'EXPORTED' ? res.batchNumber : undefined
                }
              : s
          )
        );
        if (readyDownload && readyDownload.batchNumber && readyDownload.batchNumber === batchNumber) {
          setReadyDownload((prev) => (prev ? { ...prev, markedPrinted: status === 'EXPORTED' } : null));
        }
        toast.success(
          status === 'EXPORTED'
            ? `Marked ${targetIds.length} as printed.`
            : `Reset ${targetIds.length} to unprinted.`
        );
        if (isLogDrawerOpen) fetchExportLogs();
      } catch (err: any) {
        toast.error('Failed to update status: ' + err.message);
      }
    },
    [selectedFilteredSubmissions, selectedProgramId, readyDownload, isLogDrawerOpen, fetchExportLogs]
  );

  const handleResetBatchToUnprinted = useCallback(
    async (inquiryIds: string[], batchNumber?: number | null) => {
      if (!inquiryIds || inquiryIds.length === 0) return;
      if (inquiryIds.length > 1) {
        const confirmed = window.confirm(
          `Reset all ${inquiryIds.length} photo(s) from Batch #${batchNumber || 'latest'} back to Pending Print (Unprinted)?`
        );
        if (!confirmed) return;
      }
      try {
        await registrationsApi.markFramesExported(inquiryIds, batchNumber ?? undefined, 'NOT_EXPORTED', {
          programId: selectedProgramId,
          note: `Batch #${batchNumber || 'latest'} reset to unprinted`
        });
        const idSet = new Set(inquiryIds);
        setSubmissions((prev) =>
          prev.map((s) =>
            idSet.has(s.inquiryId)
              ? { ...s, frameExportStatus: 'NOT_EXPORTED', frameExportedAt: undefined, frameExportBatch: undefined }
              : s
          )
        );
        setSelectedInquiryIds(inquiryIds);
        setPrintStatusFilter('UNPRINTED');
        setCplSearchQuery('');
        setReadyDownload((prev) => (prev ? { ...prev, markedPrinted: false } : null));
        setIsLogDrawerOpen(false);
        toast.success(`Reset ${inquiryIds.length} couples back to Unprinted & re-selected.`);
        fetchExportLogs();
      } catch (err: any) {
        toast.error('Failed to reset batch: ' + err.message);
      }
    },
    [selectedProgramId, fetchExportLogs]
  );

  const handleLoadBatchSelection = useCallback((inquiryIds: string[], tokenFilter?: boolean) => {
    if (!inquiryIds || inquiryIds.length === 0) return;
    setSelectedInquiryIds(inquiryIds);
    setPaymentFilter('ALL');
    setTierFilter('ALL');
    setPrintStatusFilter('ALL');
    if (tokenFilter) {
      setCplSearchQuery(inquiryIds.join(', '));
    } else {
      setCplSearchQuery('');
    }
    setIsLogDrawerOpen(false);
    setCurrentPage(1);
    toast.success(`Loaded ${inquiryIds.length} couple(s) into selection.`);
  }, []);

  const executeSingleFrameDownload = useCallback(
    async (sub: Submission, confirmedReprintIds: string[] = []) => {
      const photoCandidate = sub.largeUrl || sub.downloadUrl || sub.couplePhoto || sub.photoThumbnailUrl || sub.normalUrl || '';
      if (!photoCandidate || photoCandidate.includes('sample_couple')) {
        toast.error('No photo available for this registration.');
        return;
      }

      const toastId = toast.loading(`Preparing frame for ${sub.inquiryId}...`);
      try {
        setDownloadingSingleId(sub.inquiryId);
        const [coupleImg, frameImg] = await Promise.all([
          loadSubmissionBestPhoto(sub, 8000),
          globalFrameImg
            ? Promise.resolve(globalFrameImg)
            : loadSafeCanvasImage('/frame_template.webp').then((i) => i || loadSafeCanvasImage('/frame_template.png'))
        ]);

        if (!frameImg) {
          toast.dismiss(toastId);
          toast.error('Failed to load frame template.');
          return;
        }
        if (!coupleImg) {
          toast.dismiss(toastId);
          toast.error(`Couple photo failed to load for ${sub.inquiryId}.`);
          return;
        }

        const canvas = document.createElement('canvas');
        canvas.width = frameImg.naturalWidth || 768;
        canvas.height = frameImg.naturalHeight || 1024;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          toast.dismiss(toastId);
          return;
        }

        if (exportFormat === 'jpeg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        drawFramedPhotoOnCanvas(ctx, canvas.width, canvas.height, coupleImg, frameImg, {
          inquiryId: frameToken(sub),
          photoZoom: sub.photoZoom,
          photoOffsetX: sub.photoOffsetX,
          photoOffsetY: sub.photoOffsetY,
          photoRotate: sub.photoRotate,
          isPreview: false
        });

        const ext = exportFormat === 'png' ? 'png' : 'jpg';
        const cleanHusband = (sub.husbandName || '').trim().replace(/\s+/g, '_');
        const cleanWife = (sub.wifeName || '').trim().replace(/\s+/g, '_');
        const cleanSurname = (sub.surname || '').trim().replace(/\s+/g, '_');
        const filename = `${frameToken(sub)}_${cleanHusband}_${cleanWife}_${cleanSurname}.${ext}`.replace(
          /[^a-zA-Z0-9_.-]/g,
          '_'
        );

        const blob = await getCanvasBlob(canvas, exportFormat, 0.94);
        canvas.width = 0;
        canvas.height = 0;
        toast.dismiss(toastId);

        if (!blob) {
          toast.error('Failed to create framed image.');
          return;
        }

        triggerBlobDownload(blob, filename);

        if (autoMarkPrinted) {
          registrationsApi
            .markFramesExported([sub.inquiryId], undefined, 'EXPORTED', {
              filename,
              programId: selectedProgramId,
              format: exportFormat,
              totalAttempted: 1,
              reexportedIds: confirmedReprintIds,
              duplicateOverrideConfirmed: confirmedReprintIds.length > 0
            })
            .catch(console.error);
          setSubmissions((prev) =>
            prev.map((s) =>
              s.inquiryId === sub.inquiryId
                ? { ...s, frameExportStatus: 'EXPORTED', frameExportedAt: new Date().toISOString() }
                : s
            )
          );
        }

        toast.success(`Downloaded ${ext.toUpperCase()} frame for ${sub.inquiryId}`);
      } catch (err: any) {
        toast.dismiss(toastId);
        toast.error('Failed to download framed photo: ' + (err.message || ''));
      } finally {
        setDownloadingSingleId(null);
      }
    },
    [globalFrameImg, exportFormat, autoMarkPrinted, selectedProgramId]
  );

  // Fast Canvas-Pooled Framed ZIP Generation
  const executeFramedZipExport = useCallback(
    async (listToExport: Submission[], confirmedReprintIds: string[] = []) => {
      if (listToExport.length === 0) {
        toast.error('No selected registrations to download.');
        return;
      }

      try {
        setZipping(true);
        setZipProgress('Starting...');
        setZipPercent(0);

        const progName = selectedProgram?.name || 'Event';
        const payTag = paymentFilter === 'PAID' ? 'PAID' : paymentFilter === 'PENDING' ? 'PENDING' : 'ALL';
        const tierTag = tierFilter !== 'ALL' ? `_${tierFilter.replace(/[^a-zA-Z0-9]/g, '_')}` : '';

        const result = await buildFramedPhotosZip({
          submissions: listToExport,
          programName: progName,
          filenamePrefix: `${progName}_${payTag}${tierTag}`,
          format: exportFormat,
          preloadedFrameImg: globalFrameImg,
          concurrency: 4,
          allowMissingPhotos: false,
          onProgress: (pct, msg) => {
            setZipPercent(pct);
            setZipProgress(msg);
          }
        });

        const failedIds = result.failedItems.map((f) => f.inquiryId);
        const blobUrl = triggerBlobDownload(result.zipBlob, result.zipFilename);

        let recordedBatchNumber: number | null = null;
        if (autoMarkPrinted && result.exportedIds.length > 0) {
          try {
            const markRes = await registrationsApi.markFramesExported(result.exportedIds, undefined, 'EXPORTED', {
              filename: result.zipFilename,
              programId: selectedProgramId,
              format: result.format,
              failedIds,
              totalAttempted: listToExport.length,
              reexportedIds: confirmedReprintIds,
              duplicateOverrideConfirmed: confirmedReprintIds.length > 0
            });
            recordedBatchNumber = markRes.batchNumber || null;
            const exportedSet = new Set(result.exportedIds);
            setSubmissions((prev) =>
              prev.map((s) =>
                exportedSet.has(s.inquiryId)
                  ? {
                      ...s,
                      frameExportStatus: 'EXPORTED',
                      frameExportedAt: markRes.exportedAt || new Date().toISOString(),
                      frameExportBatch: recordedBatchNumber ?? s.frameExportBatch
                    }
                  : s
              )
            );
          } catch (markErr) {
            console.error('Failed to mark frames exported cleanly:', markErr);
          }
        }

        setReadyDownload((prev) => {
          if (prev?.url) {
            try {
              URL.revokeObjectURL(prev.url);
            } catch {}
          }
          return {
            url: blobUrl,
            filename: result.zipFilename,
            count: result.exportedIds.length,
            failedCount: failedIds.length,
            failedIds,
            type: 'framed',
            format: result.format,
            batchNumber: recordedBatchNumber,
            exportedIds: result.exportedIds,
            markedPrinted: autoMarkPrinted
          };
        });

        if (failedIds.length > 0) {
          toast.success(`ZIP ready (${result.exportedIds.length} ok, ${failedIds.length} skipped — click Retry Failed if needed).`);
        } else {
          toast.success(`ZIP downloaded (${result.exportedIds.length} framed photos)!`);
        }
        if (isLogDrawerOpen) fetchExportLogs();
      } catch (err: any) {
        toast.error(err.message || 'Error creating ZIP.');
      } finally {
        setZipping(false);
        setZipProgress('');
        setZipPercent(null);
      }
    },
    [
      selectedProgram,
      paymentFilter,
      tierFilter,
      exportFormat,
      globalFrameImg,
      autoMarkPrinted,
      selectedProgramId,
      isLogDrawerOpen,
      fetchExportLogs
    ]
  );

  const runPreExportDuplicateCheck = useCallback(
    async (
      candidateSubmissions: Submission[],
      actionType: 'zip' | 'single',
      actionLabel: string
    ) => {
      if (candidateSubmissions.length === 0) return;

      const candidateIds = candidateSubmissions.map((s) => s.inquiryId);
      setCheckingDuplicates(true);
      try {
        const res = await registrationsApi.checkFrameDuplicates(candidateIds);
        if (res.duplicates && res.duplicates.length > 0) {
          setDuplicateWarning({
            isOpen: true,
            actionType,
            actionLabel,
            duplicates: res.duplicates,
            freshIds: res.freshIds || [],
            candidateSubmissions
          });
          return;
        }
      } catch {
        // Fallback to local state if network check fails transiently (never fail open on known printed records)
        const localPrinted = candidateSubmissions.filter((s) => isFramePrinted(s));
        if (localPrinted.length > 0) {
          const dupSet = new Set(localPrinted.map((d) => d.inquiryId));
          setDuplicateWarning({
            isOpen: true,
            actionType,
            actionLabel,
            duplicates: localPrinted.map((s) => ({
              inquiryId: s.inquiryId,
              husbandName: s.husbandName,
              wifeName: s.wifeName,
              surname: s.surname,
              frameExportStatus: s.frameExportStatus,
              frameExportedAt: s.frameExportedAt || null,
              frameExportBatch: s.frameExportBatch || null,
              latestBatchNumber: s.frameExportBatch || null,
              latestExportedAt: s.frameExportedAt || null,
              exportCount: 1
            })),
            freshIds: candidateIds.filter((id) => !dupSet.has(id)),
            candidateSubmissions
          });
          return;
        }
      } finally {
        setCheckingDuplicates(false);
      }

      if (actionType === 'single' && candidateSubmissions[0]) {
        await executeSingleFrameDownload(candidateSubmissions[0], []);
      } else {
        await executeFramedZipExport(candidateSubmissions, []);
      }
    },
    [executeSingleFrameDownload, executeFramedZipExport]
  );

  const handleDownloadSingleFrame = useCallback(
    async (sub: Submission) => {
      const photoCandidate = sub.largeUrl || sub.downloadUrl || sub.couplePhoto || sub.photoThumbnailUrl || sub.normalUrl || '';
      if (!photoCandidate || photoCandidate.includes('sample_couple')) {
        toast.error('No photo available for this registration.');
        return;
      }
      await runPreExportDuplicateCheck([sub], 'single', `Single Photo (${sub.inquiryId})`);
    },
    [runPreExportDuplicateCheck]
  );

  const handleDownloadFramedZip = useCallback(async () => {
    const selectedIdSet = new Set(selectedInquiryIds);
    const listToExport = filteredSubmissions.filter((s) => selectedIdSet.has(s.inquiryId));
    if (listToExport.length === 0) {
      toast.error('No selected registrations to download in current filter.');
      return;
    }
    await runPreExportDuplicateCheck(listToExport, 'zip', 'Framed ZIP');
  }, [selectedInquiryIds, filteredSubmissions, runPreExportDuplicateCheck]);

  const closeDuplicateWarning = useCallback(() => {
    setDuplicateWarning((prev) => ({ ...prev, isOpen: false }));
  }, []);

  const handleDeselectDuplicatesInSelection = useCallback((skippedIds: string[]) => {
    if (!skippedIds || skippedIds.length === 0) return;
    const skipSet = new Set(skippedIds);
    setSelectedInquiryIds((prev) => prev.filter((id) => !skipSet.has(id)));
  }, []);

  const handleConfirmDuplicateWarning = useCallback(
    async (finalIdsToExport: string[], confirmedReprintIds: string[]) => {
      const { actionType, candidateSubmissions } = duplicateWarning;
      setDuplicateWarning((prev) => ({ ...prev, isOpen: false }));

      if (finalIdsToExport.length === 0) return;
      const keepSet = new Set(finalIdsToExport);
      const filteredSubs = candidateSubmissions.filter((s) => keepSet.has(s.inquiryId));

      if (actionType === 'single' && filteredSubs[0]) {
        await executeSingleFrameDownload(filteredSubs[0], confirmedReprintIds);
      } else {
        await executeFramedZipExport(filteredSubs, confirmedReprintIds);
      }
    },
    [duplicateWarning, executeSingleFrameDownload, executeFramedZipExport]
  );

  const handleDownloadRawZip = useCallback(async () => {
    const selectedIdSet = new Set(selectedInquiryIds);
    const listToExport = filteredSubmissions.filter((s) => selectedIdSet.has(s.inquiryId));
    if (listToExport.length === 0) {
      toast.error('No selected registrations to download in current filter.');
      return;
    }

    try {
      setZipping(true);
      setZipProgress('Fetching raw photos...');
      setZipPercent(0);

      const progName = selectedProgram?.name || 'Event';
      const payTag = paymentFilter === 'PAID' ? 'PAID' : paymentFilter === 'PENDING' ? 'PENDING' : 'ALL';

      const result = await buildRawPhotosZip({
        submissions: listToExport,
        programName: progName,
        filenamePrefix: `${progName}_${payTag}`,
        concurrency: 6,
        onProgress: (pct, msg) => {
          setZipPercent(pct);
          setZipProgress(msg);
        }
      });

      const failedIds = result.failedItems.map((f) => f.inquiryId);
      const blobUrl = triggerBlobDownload(result.zipBlob, result.zipFilename);
      setReadyDownload((prev) => {
        if (prev?.url) {
          try {
            URL.revokeObjectURL(prev.url);
          } catch {}
        }
        return {
          url: blobUrl,
          filename: result.zipFilename,
          count: result.exportedIds.length,
          failedCount: failedIds.length,
          failedIds,
          type: 'raw',
          exportedIds: result.exportedIds,
          markedPrinted: false
        };
      });

      toast.success(`Downloaded ${result.exportedIds.length} raw photos!`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to download raw photos ZIP.');
    } finally {
      setZipping(false);
      setZipProgress('');
      setZipPercent(null);
    }
  }, [selectedInquiryIds, filteredSubmissions, selectedProgram, paymentFilter]);

  const handleToggleSelect = useCallback((id: string) => {
    setSelectedInquiryIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  const handleToggleAlign = useCallback((id: string) => {
    setExpandedAlignIds((prev) => ({
      ...prev,
      [id]: !prev[id]
    }));
  }, []);

  const handleSelectAll = useCallback(() => {
    setSelectedInquiryIds(filteredSubmissions.map((s) => s.inquiryId));
  }, [filteredSubmissions]);

  const handleDeselectFiltered = useCallback(() => {
    const filteredIds = new Set(filteredSubmissions.map((s) => s.inquiryId));
    setSelectedInquiryIds((prev) => prev.filter((id) => !filteredIds.has(id)));
  }, [filteredSubmissions]);

  const handleClearSelection = useCallback(() => {
    setSelectedInquiryIds([]);
  }, []);

  const clearReadyDownload = useCallback(() => {
    setReadyDownload((prev) => {
      if (prev?.url) {
        try {
          URL.revokeObjectURL(prev.url);
        } catch {}
      }
      return null;
    });
  }, []);

  return {
    programs,
    selectedProgram,
    selectedProgramId,
    setSelectedProgramId,
    cplSearchQuery,
    setCplSearchQuery,
    submissions,
    loadingSubmissions,
    refreshSubmissions: fetchSubmissionsForFrames,
    currentPage,
    setCurrentPage,
    pageSize,
    totalPages,
    paginatedSubmissions,
    expandedAlignIds,
    globalFrameImg,
    exportFormat,
    setExportFormat,
    autoMarkPrinted,
    setAutoMarkPrinted,
    zipping,
    zipProgress,
    zipPercent,
    savingId,
    savedSuccessIds,
    autoSavingMap,
    printStatusFilter,
    setPrintStatusFilter,
    paymentFilter,
    setPaymentFilter,
    tierFilter,
    setTierFilter,
    availableTiers,
    downloadingSingleId,
    totalAllCount,
    paidCount,
    pendingCount,
    totalCount,
    unprintedCount,
    modifiedCount,
    exportedCount,
    selectedCount,
    selectedInquiryIds,
    setSelectedInquiryIds,
    filteredSubmissions,
    updateCoord,
    updateCoords,
    handleRotatePhoto,
    handleSaveSingleAlignment,
    handleMarkSelectedExported,
    handleResetBatchToUnprinted,
    handleLoadBatchSelection,
    handleDownloadSingleFrame,
    handleDownloadFramedZip,
    handleDownloadRawZip,
    handleToggleSelect,
    handleToggleAlign,
    handleSelectAll,
    handleDeselectFiltered,
    handleClearSelection,
    readyDownload,
    clearReadyDownload,
    exportLogs,
    loadingLogs,
    isLogDrawerOpen,
    setIsLogDrawerOpen,
    fetchExportLogs,
    checkingDuplicates,
    duplicateWarning,
    closeDuplicateWarning,
    handleConfirmDuplicateWarning,
    handleDeselectDuplicatesInSelection
  };
};
