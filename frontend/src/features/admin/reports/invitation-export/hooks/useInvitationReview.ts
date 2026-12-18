import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useAdmin } from '../../../context/AdminContext';
import { registrationsApi } from '../../../../../services/admin/registrationsApi';
import { auditApi } from '../../../../../services/admin/auditApi';
import { Submission } from '../../../../../types';
import { Program } from '../../../../../types/event';
import { CoordPatch } from '../../frame-export/types';
import { matchCplToken } from '../../frame-export/services/canvasUtils';
import { handleDownloadInvitationCardsZip } from '../../batch-export/services/exportGenerators';
import { isMissingCouplePhoto } from '../../../registrations/types';
import { renderInvitationCard } from '../../../../invitation/utils/invitationCanvas';
import { canvasToImageData, triggerAnchorDownload } from '../../../../../utils/canvasMediaDownload';

export type InvitationCohortFilter =
  | 'APPROVED_WITH_PHOTO'
  | 'APPROVED_ALL'
  | 'MISSING_PHOTO'
  | 'PENDING'
  | 'ALL';

interface UseInvitationReviewOptions {
  isOpen: boolean;
  defaultProgramId?: string;
}

export const useInvitationReview = ({
  isOpen,
  defaultProgramId = ''
}: UseInvitationReviewOptions) => {
  const { programs } = useAdmin();

  const [selectedProgramId, setSelectedProgramId] = useState<string>(defaultProgramId || '');
  const [cohortFilter, setCohortFilter] = useState<InvitationCohortFilter>('APPROVED_WITH_PHOTO');
  const [tierFilter, setTierFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadDurationMs, setLoadDurationMs] = useState<number | null>(null);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 20;

  const [collapsedAlignIds, setCollapsedAlignIds] = useState<Record<string, boolean>>({});
  const [dirtyMap, setDirtyMap] = useState<Record<string, boolean>>({});
  const [autoSaveMap, setAutoSaveMap] = useState<Record<string, 'saving' | 'saved'>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savingAll, setSavingAll] = useState(false);
  const [uploadingPhotoId, setUploadingPhotoId] = useState<string | null>(null);
  const [downloadingSingleId, setDownloadingSingleId] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});

  const [zipping, setZipping] = useState(false);
  const [zipProgress, setZipProgress] = useState('');

  const abortRef = useRef<AbortController | null>(null);
  const submissionsRef = useRef<Submission[]>([]);
  const dirtyFlushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingFlushIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    submissionsRef.current = submissions;
  }, [submissions]);

  useEffect(() => {
    if (!isOpen) return;
    if (defaultProgramId && defaultProgramId !== 'all') {
      setSelectedProgramId(defaultProgramId);
    } else if ((!selectedProgramId || selectedProgramId === 'all') && programs.length > 0) {
      const preferred =
        programs.find(
          (p) =>
            p.status !== 'completed' &&
            !String(p.id).startsWith('prog-test') &&
            !String(p.id).startsWith('test-') &&
            !String(p.id).startsWith('prog-EDGE')
        ) || programs[0];
      setSelectedProgramId(preferred.id);
    }
  }, [isOpen, defaultProgramId, programs, selectedProgramId]);

  const selectedProgram = useMemo<Program | null>(
    () =>
      programs.find((p) => p.id === selectedProgramId || p.slug === selectedProgramId) || null,
    [programs, selectedProgramId]
  );

  const fetchSubmissions = useCallback(async () => {
    if (!selectedProgramId) {
      setSubmissions([]);
      setSelectedIds([]);
      return;
    }

    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      setLoading(true);
      const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const res = await registrationsApi.getSubmissions({
        programId: selectedProgramId !== 'all' ? selectedProgramId : undefined,
        limit: 3000,
        view: 'frame_review',
        signal: controller.signal
      });
      const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
      setLoadDurationMs(Math.max(1, Math.round(t1 - t0)));
      const list: Submission[] = res.submissions || [];
      setSubmissions(list);
      setDirtyMap({});
      setCurrentPage(1);

      const defaultSelected = list
        .filter((s) => s.status === 'approved' && !isMissingCouplePhoto(s))
        .map((s) => s.inquiryId);
      setSelectedIds(defaultSelected);
    } catch (err: any) {
      if (err?.name === 'AbortError' || err?.message?.includes('aborted')) return;
      toast.error('Failed to load registrations for invitation review.');
    } finally {
      if (abortRef.current === controller) setLoading(false);
    }
  }, [selectedProgramId]);

  useEffect(() => {
    if (isOpen) {
      fetchSubmissions();
    }
    return () => {
      if (abortRef.current) abortRef.current.abort();
      if (dirtyFlushTimerRef.current) clearTimeout(dirtyFlushTimerRef.current);
    };
  }, [isOpen, fetchSubmissions]);

  const counts = useMemo(() => {
    let approvedWithPhoto = 0;
    let approvedAll = 0;
    let missingPhoto = 0;
    let pending = 0;
    let approvedMissingPhoto = 0;

    for (const s of submissions) {
      const missing = isMissingCouplePhoto(s);
      if (missing) missingPhoto++;
      if (s.status === 'approved') {
        approvedAll++;
        if (!missing) approvedWithPhoto++;
        else approvedMissingPhoto++;
      } else if (s.status === 'pending' || s.status === 'inquiry') {
        pending++;
      }
    }

    return {
      total: submissions.length,
      approvedWithPhoto,
      approvedAll,
      missingPhoto,
      approvedMissingPhoto,
      pending
    };
  }, [submissions]);

  const availableTiers = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of submissions) {
      if (s.zoneName) {
        map.set(s.zoneName, s.zoneName);
      }
    }
    return Array.from(map.keys());
  }, [submissions]);

  const filteredSubmissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return submissions.filter((s) => {
      const missing = isMissingCouplePhoto(s);
      if (cohortFilter === 'APPROVED_WITH_PHOTO') {
        if (s.status !== 'approved' || missing) return false;
      } else if (cohortFilter === 'APPROVED_ALL') {
        if (s.status !== 'approved') return false;
      } else if (cohortFilter === 'MISSING_PHOTO') {
        if (!missing) return false;
      } else if (cohortFilter === 'PENDING') {
        if (s.status !== 'pending' && s.status !== 'inquiry') return false;
      }

      if (tierFilter !== 'ALL' && s.zoneName !== tierFilter) {
        return false;
      }

      if (q) {
        const couple = `${s.husbandName || ''} ${s.wifeName || ''} ${s.surname || ''}`.toLowerCase();
        const phone = `${s.phoneNumber || ''} ${s.husband?.mobile || ''} ${s.wife?.mobile || ''}`;
        const matchesId = matchCplToken(s.inquiryId, q, false);
        if (!matchesId && !couple.includes(q) && !phone.includes(q)) return false;
      }

      return true;
    });
  }, [submissions, cohortFilter, tierFilter, searchQuery]);

  useEffect(() => {
    setCurrentPage(1);
  }, [cohortFilter, tierFilter, searchQuery, selectedProgramId]);

  const totalPages = Math.max(1, Math.ceil(filteredSubmissions.length / pageSize));
  const paginatedSubmissions = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredSubmissions.slice(start, start + pageSize);
  }, [filteredSubmissions, currentPage, pageSize]);

  const dirtyIds = useMemo(
    () => Object.keys(dirtyMap).filter((id) => dirtyMap[id]),
    [dirtyMap]
  );

  const saveAlignmentBatch = useCallback(async (idsToSave: string[]) => {
    if (idsToSave.length === 0) return;
    const idSet = new Set(idsToSave);
    const items = submissionsRef.current
      .filter((s) => idSet.has(s.inquiryId))
      .map((s) => ({
        inquiryId: s.inquiryId,
        photoZoom: s.photoZoom ?? 1.0,
        photoOffsetX: s.photoOffsetX ?? 0,
        photoOffsetY: s.photoOffsetY ?? 0,
        photoRotate: s.photoRotate ?? 0
      }));
    if (items.length === 0) return;

    setAutoSaveMap((prev) => {
      const next = { ...prev };
      idsToSave.forEach((id) => {
        next[id] = 'saving';
      });
      return next;
    });

    try {
      await registrationsApi.bulkUpdateFrameAlignments(items);
      setDirtyMap((prev) => {
        const next = { ...prev };
        idsToSave.forEach((id) => {
          delete next[id];
        });
        return next;
      });
      setAutoSaveMap((prev) => {
        const next = { ...prev };
        idsToSave.forEach((id) => {
          next[id] = 'saved';
        });
        return next;
      });
      setTimeout(() => {
        setAutoSaveMap((prev) => {
          const next = { ...prev };
          idsToSave.forEach((id) => {
            if (next[id] === 'saved') delete next[id];
          });
          return next;
        });
      }, 2200);
    } catch {
      setAutoSaveMap((prev) => {
        const next = { ...prev };
        idsToSave.forEach((id) => {
          if (next[id] === 'saving') delete next[id];
        });
        return next;
      });
    }
  }, []);

  const scheduleAutoSave = useCallback(
    (inquiryId: string) => {
      pendingFlushIdsRef.current.add(inquiryId);
      if (dirtyFlushTimerRef.current) clearTimeout(dirtyFlushTimerRef.current);
      dirtyFlushTimerRef.current = setTimeout(() => {
        const ids = Array.from(pendingFlushIdsRef.current);
        pendingFlushIdsRef.current.clear();
        void saveAlignmentBatch(ids);
      }, 950);
    },
    [saveAlignmentBatch]
  );

  const handleUpdateCoords = useCallback(
    (inquiryId: string, patch: CoordPatch) => {
      submissionsRef.current = submissionsRef.current.map((s) =>
        s.inquiryId === inquiryId ? { ...s, ...patch } : s
      );
      setSubmissions(submissionsRef.current);
      setDirtyMap((prev) => ({ ...prev, [inquiryId]: true }));
      scheduleAutoSave(inquiryId);
    },
    [scheduleAutoSave]
  );

  const handleRotatePhoto = useCallback(
    (inquiryId: string, deltaDeg: number = 90) => {
      const target = submissionsRef.current.find((s) => s.inquiryId === inquiryId);
      const cur = target?.photoRotate ?? 0;
      const next = (((cur + deltaDeg) % 360) + 360) % 360;
      handleUpdateCoords(inquiryId, { photoRotate: next });
    },
    [handleUpdateCoords]
  );

  const handleSaveSingle = useCallback(async (sub: Submission) => {
    pendingFlushIdsRef.current.delete(sub.inquiryId);
    try {
      setSavingId(sub.inquiryId);
      const payload = {
        photoZoom: sub.photoZoom ?? 1.0,
        photoOffsetX: sub.photoOffsetX ?? 0,
        photoOffsetY: sub.photoOffsetY ?? 0,
        photoRotate: sub.photoRotate ?? 0
      };
      const res = await registrationsApi.updateSubmission(sub.inquiryId, payload);
      setSubmissions((prev) =>
        prev.map((s) =>
          s.inquiryId === sub.inquiryId
            ? { ...s, ...payload, invitationCardUrl: res.submission?.invitationCardUrl ?? null }
            : s
        )
      );
      setDirtyMap((prev) => {
        const next = { ...prev };
        delete next[sub.inquiryId];
        return next;
      });
      setSavedIds((prev) => ({ ...prev, [sub.inquiryId]: true }));
      toast.success(`Saved framing for ${sub.inquiryId}`);
      setTimeout(() => {
        setSavedIds((prev) => ({ ...prev, [sub.inquiryId]: false }));
      }, 2000);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save adjustment.');
    } finally {
      setSavingId(null);
    }
  }, []);

  const handleSaveAllDirty = useCallback(async () => {
    if (dirtyFlushTimerRef.current) clearTimeout(dirtyFlushTimerRef.current);
    const ids = Array.from(new Set([...dirtyIds, ...Array.from(pendingFlushIdsRef.current)]));
    pendingFlushIdsRef.current.clear();
    if (ids.length === 0) return;

    setSavingAll(true);
    try {
      await saveAlignmentBatch(ids);
      toast.success(`Saved photo adjustments for ${ids.length} card(s).`);
    } finally {
      setSavingAll(false);
    }
  }, [dirtyIds, saveAlignmentBatch]);

  const handleUploadPhoto = useCallback(async (inquiryId: string, file: File) => {
    try {
      setUploadingPhotoId(inquiryId);
      const res = await registrationsApi.updateSubmission(inquiryId, {}, file);
      const updated = res.submission;
      const cacheBust = Date.now();
      const refreshedUrl = updated?.couplePhoto
        ? `${updated.couplePhoto}${updated.couplePhoto.includes('?') ? '&' : '?'}v=${cacheBust}`
        : `/api/media/${encodeURIComponent(inquiryId)}/couple-photo?preset=normal&v=${cacheBust}`;

      setSubmissions((prev) =>
        prev.map((s) =>
          s.inquiryId === inquiryId
            ? {
                ...s,
                ...(updated || {}),
                couplePhoto: refreshedUrl,
                photoThumbnailUrl: refreshedUrl,
                invitationCardUrl: null
              }
            : s
        )
      );
      setSelectedIds((prev) => (prev.includes(inquiryId) ? prev : [...prev, inquiryId]));
      toast.success(`Updated couple photo for ${inquiryId}`);
    } catch (err: any) {
      toast.error(err?.message || `Photo upload failed for ${inquiryId}`);
    } finally {
      setUploadingPhotoId(null);
    }
  }, []);

  const handleDownloadSingle = useCallback(
    async (sub: Submission, canvasEl: HTMLCanvasElement | null) => {
      try {
        setDownloadingSingleId(sub.inquiryId);
        const prog =
          programs.find(
            (p) => p.id === sub.programId || p.slug === sub.programId || p.date === sub.programDate
          ) || selectedProgram;

        // Render deterministically onto an offscreen 576x1024 canvas with exact current Zoom/X/Y/Rotate
        const exportCanvas = document.createElement('canvas');
        exportCanvas.width = 576;
        exportCanvas.height = 1024;
        const subData = {
          _id: sub._id,
          inquiryId: sub.inquiryId,
          seatNumber: sub.seatNumber,
          husbandName: sub.husbandName,
          wifeName: sub.wifeName,
          surname: sub.surname,
          couplePhoto: sub.couplePhoto,
          photoThumbnailUrl: sub.photoThumbnailUrl,
          status: sub.status,
          programId: sub.programId,
          programName: prog?.name || sub.programName,
          programDate: prog?.date || sub.programDate,
          programTime: prog?.time || sub.programTime,
          venue: prog?.venue || '',
          cardTemplate: prog?.cardTemplate || undefined,
          cardTemplateUrl: prog?.cardTemplateUrl || prog?.cardTemplate || undefined,
          heartX: prog?.heartX,
          heartY: prog?.heartY,
          heartWidth: prog?.heartWidth,
          heartHeight: prog?.heartHeight,
          program: prog
            ? {
                id: prog.id,
                slug: prog.slug,
                name: prog.name,
                isMegaEvent: prog.isMegaEvent,
                date: prog.date,
                time: prog.time,
                city: prog.city,
                venue: prog.venue,
                cardTemplate: prog.cardTemplate || undefined,
                cardTemplateUrl: prog.cardTemplateUrl || prog.cardTemplate || undefined,
                photoShape: prog.photoShape,
                heartX: prog.heartX,
                heartY: prog.heartY,
                heartWidth: prog.heartWidth,
                heartHeight: prog.heartHeight,
                idBoxX: prog.idBoxX,
                idBoxY: prog.idBoxY,
                idBoxWidth: prog.idBoxWidth,
                idBoxHeight: prog.idBoxHeight,
                idBoxColor: prog.idBoxColor
              }
            : undefined
        };

        let targetCanvas: HTMLCanvasElement | null = canvasEl;
        try {
          await renderInvitationCard(
            exportCanvas,
            subData,
            sub.photoZoom ?? 1.0,
            sub.photoOffsetY ?? 0,
            sub.photoOffsetX ?? 0,
            undefined,
            { skipExport: true, userRotate: sub.photoRotate ?? 0 }
          );
          targetCanvas = exportCanvas;
        } catch {
          targetCanvas = canvasEl;
        }

        if (!targetCanvas) {
          toast.error('Card preview is still loading. Please try again.');
          return;
        }

        const { blob, dataUrl } = await canvasToImageData(targetCanvas, 'image/jpeg', 0.94);
        const cleanName = `${sub.husbandName || ''}_${sub.wifeName || ''}_${sub.surname || ''}`
          .replace(/[^a-zA-Z0-9_-]+/g, '_')
          .replace(/^_+|_+$/g, '');
        triggerAnchorDownload(blob || dataUrl, `${sub.inquiryId}_${cleanName || 'Couple'}_Invitation.jpg`);
        toast.success(`Downloaded invitation card for ${sub.inquiryId}`);
      } catch (err: any) {
        toast.error(err?.message || 'Failed to download invitation card.');
      } finally {
        setDownloadingSingleId(null);
      }
    },
    [programs, selectedProgram]
  );

  const handleDownloadSelectedZip = useCallback(async () => {
    const selectedSet = new Set(selectedIds);
    const chosen = submissionsRef.current.filter((s) => selectedSet.has(s.inquiryId));
    if (chosen.length === 0) {
      toast.error('Select at least one registration with a couple photo.');
      return;
    }

    try {
      setZipping(true);
      await handleSaveAllDirty();
      const progName = selectedProgram?.name || selectedProgramId || 'Event';
      await handleDownloadInvitationCardsZip(chosen, progName, setZipProgress, () => {});
      void auditApi.trackAction({
        category: 'EXPORT',
        action: 'INVITATION_STUDIO_ZIP_EXPORT',
        entityType: 'Registration',
        entityId: progName,
        eventId: selectedProgramId || 'all',
        summary: `Exported invitation cards ZIP (${chosen.length} selected) from Invitation Studio`,
        metadata: { selectedCount: chosen.length, programId: selectedProgramId }
      });
    } catch (err: any) {
      toast.error(err?.message || 'Invitation ZIP export failed.');
    } finally {
      setZipping(false);
      setZipProgress('');
    }
  }, [selectedIds, handleSaveAllDirty, selectedProgram, selectedProgramId]);

  const handleToggleSelect = useCallback((inquiryId: string) => {
    setSelectedIds((prev) =>
      prev.includes(inquiryId) ? prev.filter((id) => id !== inquiryId) : [...prev, inquiryId]
    );
  }, []);

  const handleSelectFilteredWithPhoto = useCallback(() => {
    const valid = filteredSubmissions
      .filter((s) => !isMissingCouplePhoto(s))
      .map((s) => s.inquiryId);
    setSelectedIds(valid);
  }, [filteredSubmissions]);

  const handleSelectPage = useCallback(() => {
    const pageValid = paginatedSubmissions
      .filter((s) => !isMissingCouplePhoto(s))
      .map((s) => s.inquiryId);
    setSelectedIds((prev) => Array.from(new Set([...prev, ...pageValid])));
  }, [paginatedSubmissions]);

  const handleClearSelection = useCallback(() => {
    setSelectedIds([]);
  }, []);

  const handleToggleAlign = useCallback((inquiryId: string) => {
    setCollapsedAlignIds((prev) => ({ ...prev, [inquiryId]: !prev[inquiryId] }));
  }, []);

  const getProgramForSubmission = useCallback(
    (sub: Submission): Program | null => {
      return (
        programs.find(
          (p) => p.id === sub.programId || p.slug === sub.programId || p.date === sub.programDate
        ) || selectedProgram
      );
    },
    [programs, selectedProgram]
  );

  return {
    programs,
    selectedProgramId,
    setSelectedProgramId,
    selectedProgram,
    cohortFilter,
    setCohortFilter,
    tierFilter,
    setTierFilter,
    availableTiers,
    searchQuery,
    setSearchQuery,
    loading,
    loadDurationMs,
    counts,
    filteredSubmissions,
    paginatedSubmissions,
    currentPage,
    totalPages,
    pageSize,
    setCurrentPage,
    selectedIds,
    collapsedAlignIds,
    dirtyIds,
    autoSaveMap,
    savingId,
    savingAll,
    uploadingPhotoId,
    downloadingSingleId,
    savedIds,
    zipping,
    zipProgress,
    fetchSubmissions,
    handleUpdateCoords,
    handleRotatePhoto,
    handleSaveSingle,
    handleSaveAllDirty,
    handleUploadPhoto,
    handleDownloadSingle,
    handleDownloadSelectedZip,
    handleToggleSelect,
    handleSelectFilteredWithPhoto,
    handleSelectPage,
    handleClearSelection,
    handleToggleAlign,
    getProgramForSubmission
  };
};
