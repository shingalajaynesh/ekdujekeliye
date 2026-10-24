import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import JSZip from 'jszip';
import { useAdmin } from '../../../context/AdminContext';
import { registrationsApi } from '../../../../../services/admin/registrationsApi';
import { Submission } from '../../../../../types';
import { CoordField, PaymentFilter, PrintStatusFilter, TierFilter, TierSummaryItem } from '../types';
import {
  matchCplToken,
  loadSafeCanvasImage,
  getOptimizedPhotoUrl,
  getCanvasBlob,
  triggerBlobDownload,
  asyncPool,
  clearFrameImageMemoryCache,
  CANONICAL_25OCT_TIERS,
  normalizeTierKey,
  isPhotoFrameTier
} from '../services/canvasUtils';
import toast from 'react-hot-toast';
import { safeSessionStorage, safeLocalStorage } from '../../../../../utils/safeStorage';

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

  // Pagination state: renders 30 cards at a time to keep DOM extremely light and fast
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 30;

  // Expanded sliders state for mobile responsiveness
  const [expandedAlignIds, setExpandedAlignIds] = useState<Record<string, boolean>>({});

  // Global Frame Image for canvas export
  const [globalFrameImg, setGlobalFrameImg] = useState<HTMLImageElement | null>(null);

  // Export & Progress state
  const [zipping, setZipping] = useState(false);
  const [zipProgress, setZipProgress] = useState('');
  const [zipPercent, setZipPercent] = useState<number | null>(null);
  const [readyDownload, setReadyDownload] = useState<{
    url: string;
    filename: string;
    count: number;
    type: 'framed' | 'raw';
  } | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [downloadingSingleId, setDownloadingSingleId] = useState<string | null>(null);
  const [savedSuccessIds, setSavedSuccessIds] = useState<Record<string, boolean>>({});
  const [printStatusFilter, setPrintStatusFilter] = useState<PrintStatusFilter>('ALL');
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>('PAID');
  const [tierFilter, setTierFilter] = useState<TierFilter>('ALL');

  // Auto-save debounce ref & map
  const autoSaveTimerRef = useRef<Record<string, NodeJS.Timeout>>({});
  const [autoSavingMap, setAutoSavingMap] = useState<Record<string, 'saving' | 'saved'>>({});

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

  // Pre-load frame template PNG only when modal opens
  useEffect(() => {
    if (!isOpen) return;
    loadSafeCanvasImage('/frame_template.png').then((img) => {
      setGlobalFrameImg(img);
    });
  }, [isOpen]);

  // Maintain a ref for programs to avoid re-triggering fetchSubmissionsForFrames on periodic background syncs
  const programsRef = useRef(programs);
  useEffect(() => {
    programsRef.current = programs;
  }, [programs]);

  // Fetch submissions with couple photos
  const fetchSubmissionsForFrames = useCallback(async () => {
    if (!selectedProgramId) {
      setSubmissions([]);
      setSelectedInquiryIds([]);
      return;
    }

    try {
      setLoadingSubmissions(true);
      clearFrameImageMemoryCache();
      const res = await registrationsApi.getSubmissions({
        programId: selectedProgramId !== 'all' ? selectedProgramId : undefined,
        limit: 3000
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
    } catch (err) {
      console.error('Failed to fetch submissions for frames:', err);
      toast.error('Failed to load registrations with photos.');
    } finally {
      setLoadingSubmissions(false);
    }
  }, [selectedProgramId]);

  useEffect(() => {
    if (isOpen) {
      fetchSubmissionsForFrames();
    }
  }, [isOpen, fetchSubmissionsForFrames]);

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
  const paidCount = submissions.filter((s) => s.status === 'approved' || s.payment?.status === 'captured').length;
  const pendingCount = submissions.filter((s) => s.status !== 'approved' && s.payment?.status !== 'captured').length;

  // Available Tiers breakdown with live counts based on currentCohort
  const availableTiers = useMemo<TierSummaryItem[]>(() => {
    const countsMap: Record<string, number> = {};
    let withFrameCount = 0;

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
        name: 'All Tiers',
        count: currentCohort.length,
        hasPhotoFrame: false
      },
      {
        id: 'WITH_FRAME',
        name: 'Photo Frame Included',
        badge: 'Eligible',
        count: withFrameCount,
        hasPhotoFrame: true
      }
    ];

    // Canonical 6 tiers for 25 Oct Mega Seminar
    CANONICAL_25OCT_TIERS.forEach((tier) => {
      items.push({
        id: tier.id,
        name: tier.name,
        price: tier.price,
        badge: tier.badge,
        hasPhotoFrame: tier.hasPhotoFrame,
        count: countsMap[tier.id] || 0
      });
    });

    // Custom or dynamic tiers from database
    Object.keys(countsMap).forEach((key) => {
      if (!CANONICAL_25OCT_TIERS.some((t) => t.id === key) && key !== 'general') {
        const sampleSub = currentCohort.find((s) => normalizeTierKey(s.zoneId, s.zoneName) === key);
        items.push({
          id: key,
          name: sampleSub?.zoneName || key,
          price: sampleSub?.zonePrice,
          badge: 'Custom Tier',
          hasPhotoFrame: isPhotoFrameTier(sampleSub?.zoneId, sampleSub?.zoneName),
          count: countsMap[key]
        });
      }
    });

    if (countsMap['general']) {
      items.push({
        id: 'general',
        name: 'Standard / Other',
        badge: 'General',
        hasPhotoFrame: false,
        count: countsMap['general']
      });
    }

    return items;
  }, [currentCohort]);

  // Cohort filtered by Tier Filter so status counts (All, Unprinted, Adjusted, Printed)
  // accurately reflect the selected tier rather than whole-seminar totals.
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
  const unprintedCount = tierScopedCohort.filter((s) => s.frameExportStatus !== 'EXPORTED').length;
  const modifiedCount = tierScopedCohort.filter((s) => s.frameExportStatus === 'MODIFIED').length;
  const exportedCount = tierScopedCohort.filter((s) => s.frameExportStatus === 'EXPORTED').length;

  // Filtered submissions based on search tokens, print status, and strict tier check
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
        if (sub.frameExportStatus === 'EXPORTED') return false;
      } else if (printStatusFilter === 'MODIFIED') {
        if (sub.frameExportStatus !== 'MODIFIED') return false;
      } else if (printStatusFilter === 'EXPORTED') {
        if (sub.frameExportStatus !== 'EXPORTED') return false;
      }

      if (!cplSearchQuery.trim()) return true;
      return searchedTokens.some((token) => matchCplToken(sub.inquiryId, token, isBulkSearch));
    });
  }, [tierScopedCohort, printStatusFilter, cplSearchQuery, searchedTokens, isBulkSearch]);

  // Reset to page 1 on filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedProgramId, paymentFilter, printStatusFilter, tierFilter, cplSearchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredSubmissions.length / pageSize));

  // 30 items per page in DOM: keeping browser and server extremely light!
  const paginatedSubmissions = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredSubmissions.slice(start, start + pageSize);
  }, [filteredSubmissions, currentPage, pageSize]);

  // Selected items in current filter
  const selectedFilteredSubmissions = useMemo(() => {
    const idSet = new Set(selectedInquiryIds);
    return filteredSubmissions.filter((s) => idSet.has(s.inquiryId));
  }, [filteredSubmissions, selectedInquiryIds]);

  const selectedCount = selectedFilteredSubmissions.length;

  // Sync selection only when program session changes so user selection is never lost
  const prevSessionIdRef = useRef<string>('');
  useEffect(() => {
    if (prevSessionIdRef.current !== selectedProgramId && filteredSubmissions.length > 0) {
      prevSessionIdRef.current = selectedProgramId;
      setSelectedInquiryIds(filteredSubmissions.map((s) => s.inquiryId));
    }
  }, [selectedProgramId, filteredSubmissions]);

  // Debounced Auto-Save trigger
  const triggerAutoSave = (sub: Submission) => {
    if (autoSaveTimerRef.current[sub.inquiryId]) {
      clearTimeout(autoSaveTimerRef.current[sub.inquiryId]);
    }
    setAutoSavingMap((prev) => ({ ...prev, [sub.inquiryId]: 'saving' }));
    autoSaveTimerRef.current[sub.inquiryId] = setTimeout(async () => {
      try {
        await registrationsApi.updateSubmission(sub.inquiryId, {
          photoZoom: sub.photoZoom ?? 1.0,
          photoOffsetX: sub.photoOffsetX ?? 0,
          photoOffsetY: sub.photoOffsetY ?? 0,
          photoRotate: sub.photoRotate ?? 0
        });
        setAutoSavingMap((prev) => ({ ...prev, [sub.inquiryId]: 'saved' }));
        setSubmissions((prev) =>
          prev.map((s) =>
            s.inquiryId === sub.inquiryId
              ? {
                  ...s,
                  frameExportStatus: s.frameExportStatus === 'EXPORTED' ? 'MODIFIED' : s.frameExportStatus
                }
              : s
          )
        );
        setTimeout(() => {
          setAutoSavingMap((prev) => {
            const next = { ...prev };
            delete next[sub.inquiryId];
            return next;
          });
        }, 2000);
      } catch (err) {
        console.error('Auto-save error for', sub.inquiryId, err);
      }
    }, 600);
  };

  // Real-time alignment state update
  const updateCoord = (
    inquiryId: string,
    field: CoordField,
    value: number
  ) => {
    setSubmissions((prev) =>
      prev.map((sub) => {
        if (sub.inquiryId === inquiryId) {
          const updated = { ...sub, [field]: value };
          triggerAutoSave(updated);
          return updated;
        }
        return sub;
      })
    );
  };

  // Quick rotation handler (rotates only photo, frame stays fixed)
  const handleRotatePhoto = (inquiryId: string, deltaDeg: number = 90) => {
    setSubmissions((prev) =>
      prev.map((sub) => {
        if (sub.inquiryId === inquiryId) {
          const cur = sub.photoRotate ?? 0;
          const next = (((cur + deltaDeg) % 360) + 360) % 360;
          const updated = { ...sub, photoRotate: next };
          triggerAutoSave(updated);
          return updated;
        }
        return sub;
      })
    );
  };

  // Save single submission alignment immediately
  const handleSaveSingleAlignment = async (sub: Submission) => {
    try {
      setSavingId(sub.inquiryId);
      await registrationsApi.updateSubmission(sub.inquiryId, {
        photoZoom: sub.photoZoom ?? 1.0,
        photoOffsetX: sub.photoOffsetX ?? 0,
        photoOffsetY: sub.photoOffsetY ?? 0,
        photoRotate: sub.photoRotate ?? 0
      });
      setSavedSuccessIds((prev) => ({ ...prev, [sub.inquiryId]: true }));
      setSubmissions((prev) =>
        prev.map((s) =>
          s.inquiryId === sub.inquiryId
            ? {
                ...s,
                photoZoom: sub.photoZoom ?? 1.0,
                photoOffsetX: sub.photoOffsetX ?? 0,
                photoOffsetY: sub.photoOffsetY ?? 0,
                photoRotate: sub.photoRotate ?? 0,
                frameExportStatus: s.frameExportStatus === 'EXPORTED' ? 'MODIFIED' : s.frameExportStatus
              }
            : s
        )
      );
      toast.success(`Alignment saved for ${sub.inquiryId}`);
      setTimeout(() => {
        setSavedSuccessIds((prev) => ({ ...prev, [sub.inquiryId]: false }));
      }, 2500);
    } catch (err: any) {
      toast.error(err.message || 'Failed to save alignment.');
    } finally {
      setSavingId(null);
    }
  };

  // Batch Mark Selected as Exported / Unprinted
  const handleMarkSelectedExported = async (status: 'EXPORTED' | 'NOT_EXPORTED') => {
    const targetIds = selectedFilteredSubmissions.map((s) => s.inquiryId);
    if (targetIds.length === 0) {
      toast.error('No registrations selected in the current filter');
      return;
    }
    try {
      await registrationsApi.markFramesExported(targetIds, undefined, status);
      setSubmissions((prev) =>
        prev.map((s) =>
          targetIds.includes(s.inquiryId)
            ? {
                ...s,
                frameExportStatus: status,
                frameExportedAt: status === 'EXPORTED' ? new Date().toISOString() : undefined
              }
            : s
        )
      );
      toast.success(
        status === 'EXPORTED'
          ? `Marked ${targetIds.length} as printed/exported.`
          : `Reset ${targetIds.length} to unprinted.`
      );
    } catch (err: any) {
      toast.error('Failed to update status: ' + err.message);
    }
  };

  // Download single framed photo PNG with instant feedback and robust fallbacks
  const handleDownloadSingleFrame = async (sub: Submission) => {
    const photoCandidate = sub.largeUrl || sub.downloadUrl || sub.couplePhoto || sub.photoThumbnailUrl || sub.normalUrl || '';
    if (!photoCandidate) {
      toast.error('No photo available for this registration.');
      return;
    }

    try {
      setDownloadingSingleId(sub.inquiryId);
      const toastId = toast.loading(`Preparing frame for ${sub.inquiryId}...`);
      const highResUrl = getOptimizedPhotoUrl(photoCandidate, 1200, 1600);

      // Fast image load with fallback
      let coupleImg = await loadSafeCanvasImage(highResUrl, 6000);
      if (!coupleImg) {
        const normalUrl = getOptimizedPhotoUrl(photoCandidate, 'normal');
        coupleImg = await loadSafeCanvasImage(normalUrl, 3000);
      }
      if (!coupleImg) {
        coupleImg = await loadSafeCanvasImage(photoCandidate, 3000);
      }

      const frameImg = globalFrameImg || (await loadSafeCanvasImage('/frame_template.png'));

      if (!frameImg) {
        toast.dismiss(toastId);
        toast.error('Failed to load frame template.');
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

      const startX = canvas.width * 0.08;
      const startY = canvas.height * 0.08;
      const drawWidth = canvas.width * 0.84;
      const drawHeight = canvas.height * 0.84;

      const rotation = (((sub.photoRotate ?? 0) % 360) + 360) % 360;
      const isSideways = rotation === 90 || rotation === 270;

      if (coupleImg) {
        const visualWidth = isSideways ? coupleImg.height : coupleImg.width;
        const visualHeight = isSideways ? coupleImg.width : coupleImg.height;
        const visualAspect = visualWidth / visualHeight;
        const targetAspect = drawWidth / drawHeight;
        let tempW = drawWidth;
        let tempH = drawHeight;
        let offsetX = 0;
        let offsetY = 0;

        if (visualAspect > targetAspect) {
          tempW = drawHeight * visualAspect;
          offsetX = -(tempW - drawWidth) / 2;
        } else {
          tempH = drawWidth / visualAspect;
          offsetY = -(tempH - drawHeight) / 2;
        }

        const zoom = sub.photoZoom ?? 1.0;
        const w = tempW * zoom;
        const h = tempH * zoom;
        const ox = offsetX - (w - tempW) / 2 + (sub.photoOffsetX ?? 0) * (canvas.width / 768);
        const oy = offsetY - (h - tempH) / 2 + (sub.photoOffsetY ?? 0) * (canvas.height / 1024);

        const centerX = startX + ox + w / 2;
        const centerY = startY + oy + h / 2;
        const drawImgW = isSideways ? h : w;
        const drawImgH = isSideways ? w : h;

        ctx.save();
        ctx.beginPath();
        ctx.rect(startX, startY, drawWidth, drawHeight);
        ctx.clip();

        ctx.translate(centerX, centerY);
        if (rotation !== 0) {
          ctx.rotate((rotation * Math.PI) / 180);
        }
        ctx.drawImage(coupleImg, -drawImgW / 2, -drawImgH / 2, drawImgW, drawImgH);
        ctx.restore();
      } else {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(startX, startY, drawWidth, drawHeight);
        ctx.fillStyle = '#64748b';
        ctx.font = 'bold 22px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Photo Pending', canvas.width / 2, canvas.height / 2);
      }

      // Overlay frame
      ctx.drawImage(frameImg, 0, 0, canvas.width, canvas.height);

      // Token text
      ctx.save();
      ctx.fillStyle = '#7a0c0c';
      ctx.font = 'bold 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(sub.inquiryId, canvas.width / 2, canvas.height * 0.95);
      ctx.restore();

      const cleanHusband = (sub.husbandName || '').trim().replace(/\s+/g, '_');
      const cleanWife = (sub.wifeName || '').trim().replace(/\s+/g, '_');
      const cleanSurname = (sub.surname || '').trim().replace(/\s+/g, '_');
      const filename = `${sub.inquiryId}_${cleanHusband}_${cleanWife}_${cleanSurname}.png`.replace(
        /[^a-zA-Z0-9_.-]/g,
        '_'
      );

      const blob = await getCanvasBlob(canvas);
      canvas.width = 0;
      canvas.height = 0;
      toast.dismiss(toastId);

      if (!blob) {
        toast.error('Failed to create frame.');
        return;
      }

      triggerBlobDownload(blob, filename);

      registrationsApi.markFramesExported([sub.inquiryId]).catch(console.error);
      setSubmissions((prev) =>
        prev.map((s) =>
          s.inquiryId === sub.inquiryId
            ? { ...s, frameExportStatus: 'EXPORTED', frameExportedAt: new Date().toISOString() }
            : s
        )
      );

      toast.success(`Downloaded frame for ${sub.inquiryId}`);
    } catch (err: any) {
      toast.error('Failed to download framed photo: ' + (err.message || ''));
    } finally {
      setDownloadingSingleId(null);
    }
  };

  // High-Speed, Memory-Safe Batch Framed Photos ZIP Generation (Strictly Selected Items)
  const handleDownloadFramedZip = async () => {
    const selectedIdSet = new Set(selectedInquiryIds);
    const listToExport = filteredSubmissions.filter((s) => selectedIdSet.has(s.inquiryId));
    if (listToExport.length === 0) {
      toast.error('No selected registrations to download in current filter. Please select couples.');
      return;
    }

    try {
      setZipping(true);
      setZipProgress('Starting...');
      setZipPercent(0);
      const zip = new JSZip();

      const frameImg = globalFrameImg || (await loadSafeCanvasImage('/frame_template.png'));
      if (!frameImg) throw new Error('Could not load frame template');

      const successfullyExportedIds: string[] = [];
      let completedCount = 0;

      // Concurrency 6 for fast parallel downloading
      await asyncPool(6, listToExport, async (sub) => {
        try {
          let coupleImg: HTMLImageElement | null = null;
          const photoCandidate = sub.largeUrl || sub.downloadUrl || sub.couplePhoto || sub.photoThumbnailUrl || sub.normalUrl || '';
          if (photoCandidate) {
            const highResPhotoUrl = getOptimizedPhotoUrl(photoCandidate, 1200, 1600);
            coupleImg = await loadSafeCanvasImage(highResPhotoUrl, 15000);
          }

          const canvas = document.createElement('canvas');
          canvas.width = frameImg.naturalWidth || 768;
          canvas.height = frameImg.naturalHeight || 1024;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;

          const startX = canvas.width * 0.08;
          const startY = canvas.height * 0.08;
          const drawWidth = canvas.width * 0.84;
          const drawHeight = canvas.height * 0.84;

          const rotation = (((sub.photoRotate ?? 0) % 360) + 360) % 360;
          const isSideways = rotation === 90 || rotation === 270;

          if (coupleImg) {
            const visualWidth = isSideways ? coupleImg.height : coupleImg.width;
            const visualHeight = isSideways ? coupleImg.width : coupleImg.height;
            const visualAspect = visualWidth / visualHeight;
            const targetAspect = drawWidth / drawHeight;
            let tempW = drawWidth;
            let tempH = drawHeight;
            let offsetX = 0;
            let offsetY = 0;

            if (visualAspect > targetAspect) {
              tempW = drawHeight * visualAspect;
              offsetX = -(tempW - drawWidth) / 2;
            } else {
              tempH = drawWidth / visualAspect;
              offsetY = -(tempH - drawHeight) / 2;
            }

            const zoom = sub.photoZoom ?? 1.0;
            const w = tempW * zoom;
            const h = tempH * zoom;
            const ox = offsetX - (w - tempW) / 2 + (sub.photoOffsetX ?? 0) * (canvas.width / 768);
            const oy = offsetY - (h - tempH) / 2 + (sub.photoOffsetY ?? 0) * (canvas.height / 1024);

            const centerX = startX + ox + w / 2;
            const centerY = startY + oy + h / 2;
            const drawImgW = isSideways ? h : w;
            const drawImgH = isSideways ? w : h;

            ctx.save();
            ctx.beginPath();
            ctx.rect(startX, startY, drawWidth, drawHeight);
            ctx.clip();

            ctx.translate(centerX, centerY);
            if (rotation !== 0) {
              ctx.rotate((rotation * Math.PI) / 180);
            }
            ctx.drawImage(coupleImg, -drawImgW / 2, -drawImgH / 2, drawImgW, drawImgH);
            ctx.restore();
          } else {
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(startX, startY, drawWidth, drawHeight);
            ctx.fillStyle = '#64748b';
            ctx.font = 'bold 22px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('Photo Pending', canvas.width / 2, canvas.height / 2);
          }

          ctx.drawImage(frameImg, 0, 0, canvas.width, canvas.height);

          ctx.save();
          ctx.fillStyle = '#7a0c0c';
          ctx.font = 'bold 22px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(sub.inquiryId, canvas.width / 2, canvas.height * 0.95);
          ctx.restore();

          const blob = await getCanvasBlob(canvas);
          // Free backing GPU/RAM canvas texture buffer immediately
          canvas.width = 0;
          canvas.height = 0;

          if (blob) {
            const cleanHusband = (sub.husbandName || '').trim().replace(/\s+/g, '_');
            const cleanWife = (sub.wifeName || '').trim().replace(/\s+/g, '_');
            const cleanSurname = (sub.surname || '').trim().replace(/\s+/g, '_');
            const filename = `${sub.inquiryId}_${cleanHusband}_${cleanWife}_${cleanSurname}.png`.replace(
              /[^a-zA-Z0-9_.-]/g,
              '_'
            );
            zip.file(filename, blob);
            successfullyExportedIds.push(sub.inquiryId);
          }
        } catch (subErr) {
          console.error('Error framing photo for submission:', sub.inquiryId, subErr);
        } finally {
          completedCount++;
          const pct = Math.round((completedCount / listToExport.length) * 80);
          setZipPercent(pct);
          setZipProgress(`Processing ${completedCount} of ${listToExport.length} (${sub.inquiryId})...`);
        }
      });

      const curProg = programs.find((p) => p.id === selectedProgramId);
      const progName = curProg ? curProg.name : 'Event';

      let manifestCsv = '\uFEFFFile,Token ID,Name\n';
      const exportedIdSet = new Set(successfullyExportedIds);
      listToExport
        .filter((sub) => exportedIdSet.has(sub.inquiryId))
        .forEach((sub) => {
          const cleanHusband = (sub.husbandName || '').trim().replace(/\s+/g, '_');
          const cleanWife = (sub.wifeName || '').trim().replace(/\s+/g, '_');
          const cleanSurname = (sub.surname || '').trim().replace(/\s+/g, '_');
          const filename = `${sub.inquiryId}_${cleanHusband}_${cleanWife}_${cleanSurname}.png`.replace(
            /[^a-zA-Z0-9_.-]/g,
            '_'
          );
          const coupleName = [
            sub.husbandName && sub.wifeName
              ? `${sub.husbandName} & ${sub.wifeName}`
              : sub.husbandName || sub.wifeName || '',
            sub.surname || ''
          ]
            .filter(Boolean)
            .join(' ')
            .trim();

          manifestCsv += `"${filename.replace(/"/g, '""')}","${(sub.inquiryId || '').replace(/"/g, '""')}","${coupleName.replace(
            /"/g,
            '""'
          )}"\n`;
        });
      zip.file(`Printing_Manifest_${progName.replace(/\s+/g, '_')}.csv`, manifestCsv);

      setZipProgress('Packaging ZIP archive (high speed)...');
      // Use STORE compression: PNG files are already compressed; STORE completes in milliseconds!
      const content = await zip.generateAsync(
        {
          type: 'blob',
          mimeType: 'application/zip',
          compression: 'STORE'
        },
        (metadata) => {
          setZipPercent(80 + Math.round((metadata.percent / 100) * 20));
          setZipProgress(`Packaging ZIP: ${Math.round(metadata.percent)}%`);
        }
      );

      if (successfullyExportedIds.length === 0) {
        toast.error('No framed photos could be generated. Please check image links or network.');
        return;
      }

      setZipProgress('Starting download...');
      const payTag = paymentFilter === 'PAID' ? 'PAID' : paymentFilter === 'PENDING' ? 'PENDING' : 'ALL';
      const tierTag = tierFilter !== 'ALL' ? `_${tierFilter.replace(/[^a-zA-Z0-9]/g, '_')}` : '';
      const zipFilename = `${progName}_${payTag}${tierTag}_framed_photos.zip`.replace(/\s+/g, '_');

      const blobUrl = triggerBlobDownload(content, zipFilename);
      setReadyDownload({
        url: blobUrl,
        filename: zipFilename,
        count: successfullyExportedIds.length,
        type: 'framed'
      });

      registrationsApi.markFramesExported(successfullyExportedIds, undefined, 'EXPORTED').catch(console.error);
      setSubmissions((prev) =>
        prev.map((s) =>
          successfullyExportedIds.includes(s.inquiryId)
            ? { ...s, frameExportStatus: 'EXPORTED', frameExportedAt: new Date().toISOString() }
            : s
        )
      );

      toast.success(`Successfully downloaded ${successfullyExportedIds.length} framed photos!`);
    } catch (err: any) {
      toast.error('Error creating ZIP: ' + err.message);
    } finally {
      setZipping(false);
      setZipProgress('');
      setZipPercent(null);
    }
  };

  // Raw Photos ZIP Download (Strictly Selected Items)
  const handleDownloadRawZip = async () => {
    const selectedIdSet = new Set(selectedInquiryIds);
    const listToExport = filteredSubmissions.filter((s) => selectedIdSet.has(s.inquiryId));
    if (listToExport.length === 0) {
      toast.error('No selected registrations to download in current filter. Please select couples.');
      return;
    }

    try {
      setZipping(true);
      setZipProgress('Starting...');
      setZipPercent(0);
      const zip = new JSZip();
      let completedCount = 0;

      // Concurrency 6 for fast parallel downloading
      await asyncPool(6, listToExport, async (sub) => {
        if (!sub.couplePhoto) {
          completedCount++;
          return;
        }
        try {
          const photoUrl = getOptimizedPhotoUrl(sub.couplePhoto, 'large');
          const headers: Record<string, string> = {};
          if (typeof window !== 'undefined') {
            const activeAuth =
              safeSessionStorage.getItem('edkl_krishna_token') ||
              safeLocalStorage.getItem('edkl_krishna_token') ||
              safeSessionStorage.getItem('edkl_vidura_token') ||
              safeLocalStorage.getItem('edkl_vidura_token') ||
              safeSessionStorage.getItem('edkl_karna_token') ||
              safeLocalStorage.getItem('edkl_karna_token') ||
              safeSessionStorage.getItem('krishnaPassword') ||
              safeLocalStorage.getItem('krishnaPassword') ||
              safeSessionStorage.getItem('superAdminPassword') ||
              safeLocalStorage.getItem('superAdminPassword') ||
              safeSessionStorage.getItem('adminPassword') ||
              safeLocalStorage.getItem('adminPassword') ||
              safeSessionStorage.getItem('edkl_staff_token') ||
              safeLocalStorage.getItem('edkl_staff_token') ||
              '';
            if (activeAuth) {
              headers['Authorization'] = activeAuth.startsWith('Bearer ') ? activeAuth : `Bearer ${activeAuth}`;
            }
          }
          const res = await fetch(photoUrl, { mode: 'cors', credentials: 'include', headers });
          if (res.ok) {
            const blob = await res.blob();
            let ext = 'jpg';
            const contentType = res.headers.get('content-type');
            if (contentType?.includes('png')) ext = 'png';
            else if (contentType?.includes('webp')) ext = 'webp';
            zip.file(`${sub.inquiryId}.${ext}`, blob);
          }
        } catch (err) {
          console.error('Error fetching raw photo:', sub.inquiryId, err);
        } finally {
          completedCount++;
          const pct = Math.round((completedCount / listToExport.length) * 80);
          setZipPercent(pct);
          setZipProgress(`Fetching photo ${completedCount} of ${listToExport.length}...`);
        }
      });

      setZipProgress('Packaging raw photos archive...');
      // STORE compression for high speed
      const content = await zip.generateAsync(
        {
          type: 'blob',
          mimeType: 'application/zip',
          compression: 'STORE'
        },
        (metadata) => {
          setZipPercent(80 + Math.round((metadata.percent / 100) * 20));
          setZipProgress(`Packaging raw photos: ${Math.round(metadata.percent)}%`);
        }
      );

      setZipProgress('Starting download...');
      const curProg = programs.find((p) => p.id === selectedProgramId);
      const progName = curProg ? curProg.name : 'Event';
      const payTag = paymentFilter === 'PAID' ? 'PAID' : paymentFilter === 'PENDING' ? 'PENDING' : 'ALL';
      const zipFilename = `${progName}_${payTag}_raw_photos.zip`.replace(/\s+/g, '_');

      const blobUrl = triggerBlobDownload(content, zipFilename);
      setReadyDownload({
        url: blobUrl,
        filename: zipFilename,
        count: listToExport.length,
        type: 'raw'
      });

      toast.success(`Downloaded ${listToExport.length} raw photos.`);
    } catch (err: any) {
      toast.error('Failed to download raw photos ZIP: ' + err.message);
    } finally {
      setZipping(false);
      setZipProgress('');
      setZipPercent(null);
    }
  };

  const handleToggleSelect = (id: string) => {
    setSelectedInquiryIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleAlign = (id: string) => {
    setExpandedAlignIds((prev) => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const handleSelectAll = () => {
    setSelectedInquiryIds(filteredSubmissions.map((s) => s.inquiryId));
  };

  const handleDeselectFiltered = () => {
    const filteredIds = new Set(filteredSubmissions.map((s) => s.inquiryId));
    setSelectedInquiryIds((prev) => prev.filter((id) => !filteredIds.has(id)));
  };

  const handleClearSelection = () => {
    setSelectedInquiryIds([]);
  };

  return {
    programs,
    selectedProgramId,
    setSelectedProgramId,
    cplSearchQuery,
    setCplSearchQuery,
    submissions,
    loadingSubmissions,
    currentPage,
    setCurrentPage,
    pageSize,
    totalPages,
    paginatedSubmissions,
    expandedAlignIds,
    globalFrameImg,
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
    handleRotatePhoto,
    handleSaveSingleAlignment,
    handleMarkSelectedExported,
    handleDownloadSingleFrame,
    handleDownloadFramedZip,
    handleDownloadRawZip,
    handleToggleSelect,
    handleToggleAlign,
    handleSelectAll,
    handleDeselectFiltered,
    handleClearSelection,
    readyDownload,
    clearReadyDownload: () => setReadyDownload(null)
  };
};
