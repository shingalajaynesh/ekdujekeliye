'use client';

import { parsePassRouteParam, appendPassAuthParams } from '@/utils/passLinkUtils';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { API_BASE_URL } from '../../../config';
import { safeLocalStorage, safeSessionStorage } from '@/utils/safeStorage';
import { SubmissionData } from '../types';
import {
  LoadedInvitationAssets,
  drawInvitationFrameSync,
  preloadInvitationAssets,
  renderInvitationCard
} from '../utils/invitationCanvas';
import { formatToDDMMYYYY } from '@/utils/dateFormat';
import {
  fetchImageBlobCorsSafe,
  blobToDataUrl,
  canvasToImageData,
  triggerAnchorDownload
} from '@/utils/canvasMediaDownload';

export function usePersonalizedInvitation() {
  const router = useRouter();
  const params = useParams();
  const parsedRoute = parsePassRouteParam(
    params?.inquiryId as string,
    typeof window !== 'undefined' ? window.location.search : ''
  );
  const inquiryId = parsedRoute.inquiryId;

  const [submission, setSubmission] = useState<SubmissionData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Canvas States
  const [hasAdjusted, setHasAdjusted] = useState(false);
  const [canvasPainted, setCanvasPainted] = useState(false);
  const [touchDragEnabled, setTouchDragEnabled] = useState(false);
  const [userZoom, setUserZoom] = useState<number>(1.0);
  const [userOffsetX, setUserOffsetX] = useState<number>(0);
  const [userOffsetY, setUserOffsetY] = useState<number>(0);
  const [savingAdjustments, setSavingAdjustments] = useState(false);
  const [saveSuccessMessage, setSaveSuccessMessage] = useState('');
  const [downloadingCard, setDownloadingCard] = useState(false);
  const [downloadSuccessMessage, setDownloadSuccessMessage] = useState('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [canvasElement, setCanvasElement] = useState<HTMLCanvasElement | null>(null);
  const loadedAssetsRef = useRef<{ key: string; assets: LoadedInvitationAssets } | null>(null);
  const rafIdRef = useRef<number | null>(null);

  const setCanvasRef = useCallback((node: HTMLCanvasElement | null) => {
    canvasRef.current = node;
    setCanvasElement(node);
  }, []);

  const loadData = useCallback(async () => {
    if (!inquiryId) return;

    try {
      setLoading(true);
      setError(null);

      const storedToken =
        safeLocalStorage.getItem('edkl_attendee_token') ||
        safeLocalStorage.getItem('edkl_krishna_token') ||
        safeSessionStorage.getItem('edkl_krishna_token') ||
        safeLocalStorage.getItem('edkl_vidura_token') ||
        safeSessionStorage.getItem('edkl_vidura_token') ||
        safeLocalStorage.getItem('edkl_karna_token') ||
        safeSessionStorage.getItem('edkl_karna_token') ||
        safeLocalStorage.getItem('edkl_staff_token') ||
        safeSessionStorage.getItem('edkl_staff_token') ||
        '';

      const headers: Record<string, string> = {
        Accept: 'application/json'
      };
      if (storedToken) {
        headers['Authorization'] = `Bearer ${storedToken}`;
      }

      const statusSearch = parsePassRouteParam(
        params?.inquiryId as string,
        typeof window !== 'undefined' ? window.location.search : ''
      ).effectiveSearch;
      const res = await fetch(
        `${API_BASE_URL}/api/submissions/status/${encodeURIComponent(inquiryId)}${statusSearch}`,
        { headers, credentials: 'include' }
      );
      const data = await res.json();

      if (res.status === 401 && data.requiresAuth) {
        if (storedToken) {
          safeLocalStorage.removeItem('edkl_attendee_token');
        }
        const searchParams = typeof window !== 'undefined' ? window.location.search : '';
        router.replace(`/login?redirect=${encodeURIComponent(window.location.pathname + searchParams)}`);
        return;
      }

      if (!res.ok || !data) {
        throw new Error(data.error || 'Registration not found.');
      }

      setSubmission(data);
      if (data.photoZoom) setUserZoom(Math.max(0.85, data.photoZoom));
      if (data.photoOffsetX !== undefined) setUserOffsetX(data.photoOffsetX);
      if (data.photoOffsetY !== undefined) setUserOffsetY(data.photoOffsetY);
    } catch (err: any) {
      setError(err.message || 'Failed to load invitation card data.');
    } finally {
      setLoading(false);
    }
  }, [inquiryId, router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Preload template & couple photo immediately on submission load and pre-paint background canvas so first adjustment never flashes blank
  useEffect(() => {
    if (!submission) return;
    let cancelled = false;
    const templateKey = submission.program?.cardTemplateUrl || submission.program?.cardTemplate || submission.cardTemplateUrl || submission.cardTemplate || '';
    const assetKey = `${submission.inquiryId}|${templateKey}|${submission.couplePhoto || ''}`;

    preloadInvitationAssets(submission)
      .then((assets) => {
        if (cancelled) return;
        if (assets) {
          loadedAssetsRef.current = { key: assetKey, assets };
          if (canvasRef.current) {
            drawInvitationFrameSync(canvasRef.current, submission, assets, userZoom, userOffsetY, userOffsetX);
            setCanvasPainted(true);
          }
        } else if (canvasRef.current) {
          renderInvitationCard(
            canvasRef.current,
            submission,
            userZoom,
            userOffsetY,
            userOffsetX,
            () => {
              if (!cancelled) setCanvasPainted(true);
            },
            { skipExport: true }
          );
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
    // Run only when submission identity changes; live drag redraws are handled cleanly below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submission?.inquiryId, submission?.couplePhoto, submission?.program?.cardTemplateUrl, submission?.program?.cardTemplate, submission?.cardTemplateUrl, submission?.cardTemplate, canvasElement]);

  // Locked 60fps requestAnimationFrame redraws during pan/zoom without per-frame JPEG encoding
  useEffect(() => {
    if (!submission || !canvasElement) return;
    if (!hasAdjusted && submission.invitationCardUrl && !loadedAssetsRef.current) return;

    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
    }

    rafIdRef.current = requestAnimationFrame(() => {
      rafIdRef.current = null;
      const templateKey = submission.program?.cardTemplateUrl || submission.program?.cardTemplate || submission.cardTemplateUrl || submission.cardTemplate || '';
      const assetKey = `${submission.inquiryId}|${templateKey}|${submission.couplePhoto || ''}`;
      if (loadedAssetsRef.current && loadedAssetsRef.current.key === assetKey) {
        drawInvitationFrameSync(
          canvasElement,
          submission,
          loadedAssetsRef.current.assets,
          userZoom,
          userOffsetY,
          userOffsetX
        );
        setCanvasPainted(true);
      } else {
        renderInvitationCard(
          canvasElement,
          submission,
          userZoom,
          userOffsetY,
          userOffsetX,
          () => setCanvasPainted(true),
          { skipExport: true }
        );
      }
    });

    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [submission, userZoom, userOffsetY, userOffsetX, canvasElement, hasAdjusted]);

  const handleSaveAdjustments = async () => {
    if (!inquiryId) return;
    setSavingAdjustments(true);
    setSaveSuccessMessage('');

    try {
      const storedToken =
        safeLocalStorage.getItem('edkl_attendee_token') ||
        safeLocalStorage.getItem('edkl_krishna_token') ||
        safeSessionStorage.getItem('edkl_krishna_token') ||
        safeLocalStorage.getItem('edkl_vidura_token') ||
        safeSessionStorage.getItem('edkl_vidura_token') ||
        safeLocalStorage.getItem('edkl_karna_token') ||
        safeSessionStorage.getItem('edkl_karna_token') ||
        '';
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (storedToken) {
        headers['Authorization'] = `Bearer ${storedToken}`;
      }

      const res = await fetch(
        `${API_BASE_URL}/api/passes/${encodeURIComponent(inquiryId)}/adjust-photo`,
        {
          method: 'POST',
          headers,
          credentials: 'include',
          body: JSON.stringify({
            photoZoom: userZoom,
            photoOffsetX: userOffsetX,
            photoOffsetY: userOffsetY
          })
        }
      );
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data?.cardUrl) {
          setSubmission((prev) => prev ? { ...prev, invitationCardUrl: data.cardUrl } : null);
        }
        setSaveSuccessMessage('Photo framing position saved & updated for WhatsApp!');
        setTimeout(() => setSaveSuccessMessage(''), 4500);
      }
    } catch (e) {
      console.error('Failed to save adjustment:', e);
    } finally {
      setSavingAdjustments(false);
    }
  };

  const triggerDirectDownload = (urlOrBlob: string | Blob, customName?: string) => {
    if (!submission) return;
    const coupleTitle = `${submission?.surname || 'Couple'}_${submission?.husbandName || 'Pass'}`.replace(
      /\s+/g,
      '_'
    );
    const fileName = customName || `${coupleTitle}_Invitation_Card.jpg`;
    triggerAnchorDownload(urlOrBlob, fileName);
  };

  const handleDownloadCard = async () => {
    if (!submission) return;
    setDownloadingCard(true);

    const coupleTitle = `${submission?.surname || 'Couple'}_${submission?.husbandName || 'Pass'}`.replace(
      /\s+/g,
      '_'
    );

    try {
      let finalBlob: Blob | null = null;
      let finalDataUrl = '';

      // 1. If user adjusted framing on canvas, encode high-quality JPEG on demand
      if (hasAdjusted && canvasRef.current && canvasPainted) {
        try {
          const exported = await canvasToImageData(canvasRef.current, 'image/jpeg', 0.94);
          finalBlob = exported.blob;
          finalDataUrl = exported.dataUrl;
        } catch {
          // Fall through to official CDN fetch or offscreen re-render below
        }
      }

      // 2. Fetch pre-rendered official card from R2 CDN or API endpoint (CORS-safe + auth-forwarded)
      const rawDefaultUrl = submission.invitationCardUrl
        ? submission.invitationCardUrl.startsWith('http')
          ? submission.invitationCardUrl
          : `${API_BASE_URL}${submission.invitationCardUrl}`
        : `${API_BASE_URL}/api/invitations/${encodeURIComponent(submission.inquiryId)}/card.jpg`;
      const defaultCardUrl = appendPassAuthParams(rawDefaultUrl, parsedRoute.effectiveSearch);

      if (!finalBlob && defaultCardUrl) {
        try {
          const fetchedBlob = await fetchImageBlobCorsSafe(defaultCardUrl);
          if (fetchedBlob && (fetchedBlob.type.startsWith('image/') || fetchedBlob.size > 500)) {
            finalBlob = fetchedBlob;
            finalDataUrl = await blobToDataUrl(fetchedBlob);
          }
        } catch {
          // Fall through to clean local canvas rendering if CDN/network fetch fails
        }
      }

      // 3. Guaranteed local canvas render fallback
      if (!finalBlob) {
        let targetCanvas = canvasRef.current;
        if (!targetCanvas || !canvasPainted) {
          const offscreen = document.createElement('canvas');
          offscreen.width = 576;
          offscreen.height = 1024;
          await new Promise<void>((resolve) => {
            renderInvitationCard(
              offscreen,
              submission,
              userZoom,
              userOffsetY,
              userOffsetX,
              (url) => {
                if (url) finalDataUrl = url;
                resolve();
              }
            );
          });
          targetCanvas = offscreen;
        }
        const exported = await canvasToImageData(targetCanvas, 'image/jpeg', 0.94);
        finalBlob = exported.blob;
        if (!finalDataUrl) finalDataUrl = exported.dataUrl;
      }

      if (!finalDataUrl && finalBlob) {
        finalDataUrl = await blobToDataUrl(finalBlob);
      }

      let ext = 'jpg';
      if (finalBlob?.type) {
        if (finalBlob.type.includes('png')) ext = 'png';
        else if (finalBlob.type.includes('webp')) ext = 'webp';
      }
      const fileName = `${coupleTitle}_Invitation_Card.${ext}`;

      // Direct file download on Desktop, Android & iOS without opening modal popup
      triggerDirectDownload(finalBlob || finalDataUrl, fileName);
      setDownloadSuccessMessage('Invitation card downloaded! Check your Downloads / Files.');
      setTimeout(() => setDownloadSuccessMessage(''), 4500);
    } catch (err) {
      console.error('Download card error:', err);
      const fallbackUrl = submission.invitationCardUrl || '';
      if (fallbackUrl) {
        triggerDirectDownload(fallbackUrl, `${coupleTitle}_Invitation_Card.jpg`);
      }
    } finally {
      setDownloadingCard(false);
    }
  };

  const handleShareWhatsApp = () => {
    if (!submission) return;
    const coupleName =
      `${submission.husbandName || ''} & ${submission.wifeName || ''} ${submission.surname || ''}`.trim();
    const shareText = encodeURIComponent(
      `તમારું એક દુજે કે લિયે પર્સનલાઇઝ્ડ ઇન્વિટેશન કાર્ડ તૈયાર છે!\n\n` +
        `Couple: ${coupleName}\n` +
        `Registration ID: ${submission.seatNumber || submission.inquiryId}\n` +
        `Event: ${submission.program?.name || submission.programName || 'Ek Duje Ke Liye'}\n` +
        `Date: ${formatToDDMMYYYY(submission.program?.date || submission.programDate) || '11-09-2026'}\n\n` +
        `કાર્ડ જોવા અને ડાઉનલોડ કરવા માટે આ લિંક ઓપન કરો:\n` +
        `https://www.ekdujekeliye.in/invitation/${submission.inquiryId}`
    );
    window.open(`https://api.whatsapp.com/send?text=${shareText}`, '_blank');
  };

  return {
    inquiryId,
    submission,
    loading,
    error,
    hasAdjusted,
    setHasAdjusted,
    canvasPainted,
    touchDragEnabled,
    setTouchDragEnabled,
    userZoom,
    setUserZoom,
    userOffsetX,
    setUserOffsetX,
    userOffsetY,
    setUserOffsetY,
    savingAdjustments,
    saveSuccessMessage,
    downloadingCard,
    downloadSuccessMessage,
    setCanvasRef,
    handleSaveAdjustments,
    handleDownloadCard,
    handleShareWhatsApp
  };
}
