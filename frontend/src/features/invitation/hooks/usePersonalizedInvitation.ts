'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { API_BASE_URL } from '../../../config';
import { safeLocalStorage, safeSessionStorage } from '@/utils/safeStorage';
import { SubmissionData } from '../types';
import { renderInvitationCard } from '../utils/invitationCanvas';
import { formatToDDMMYYYY } from '@/utils/dateFormat';

export function usePersonalizedInvitation() {
  const router = useRouter();
  const params = useParams();
  const rawInquiryId = (params?.inquiryId as string) || '';
  const decoded = decodeURIComponent(rawInquiryId).trim();
  const inquiryId = decoded.split('?')[0].split('&')[0].trim().toUpperCase();

  const [submission, setSubmission] = useState<SubmissionData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Canvas States
  const [hasAdjusted, setHasAdjusted] = useState(false);
  const [cardReady, setCardReady] = useState(false);
  const [canvasDataUrl, setCanvasDataUrl] = useState<string>('');
  const [useCanvasDirectly, setUseCanvasDirectly] = useState(false);
  const [userZoom, setUserZoom] = useState<number>(1.0);
  const [userOffsetX, setUserOffsetX] = useState<number>(0);
  const [userOffsetY, setUserOffsetY] = useState<number>(0);
  const [savingAdjustments, setSavingAdjustments] = useState(false);
  const [saveSuccessMessage, setSaveSuccessMessage] = useState('');
  const [downloadingCard, setDownloadingCard] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [modalCardImageUrl, setModalCardImageUrl] = useState('');

  const isIos =
    typeof navigator !== 'undefined' &&
    (/iPad|iPhone|iPod/.test(navigator.userAgent || '') ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [canvasElement, setCanvasElement] = useState<HTMLCanvasElement | null>(null);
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

      const res = await fetch(
        `${API_BASE_URL}/api/submissions/status/${encodeURIComponent(inquiryId)}`,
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

  const drawCard = useCallback(
    (sub: SubmissionData) => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      renderInvitationCard(
        canvas,
        sub,
        userZoom,
        userOffsetY,
        userOffsetX,
        (dataUrl, useDirect) => {
          if (dataUrl) setCanvasDataUrl(dataUrl);
          if (useDirect) setUseCanvasDirectly(true);
          setCardReady(true);
        }
      );
    },
    [userZoom, userOffsetY, userOffsetX]
  );

  useEffect(() => {
    if (submission && canvasElement && (hasAdjusted || !submission.invitationCardUrl)) {
      drawCard(submission);
    }
  }, [submission, userZoom, userOffsetY, userOffsetX, canvasElement, drawCard, hasAdjusted]);

  const handleSaveAdjustments = async () => {
    if (!inquiryId) return;
    setSavingAdjustments(true);
    setSaveSuccessMessage('');

    try {
      const res = await fetch(
        `${API_BASE_URL}/api/passes/${encodeURIComponent(inquiryId)}/adjust-photo`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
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
    const fileName = customName || `${coupleTitle}_Invitation_Card.png`;
    let url: string;
    let isObjectUrl = false;

    if (urlOrBlob instanceof Blob) {
      url = URL.createObjectURL(urlOrBlob);
      isObjectUrl = true;
    } else {
      url = urlOrBlob;
    }

    const link = document.createElement('a');
    link.download = fileName;
    link.href = url;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    if (isObjectUrl) {
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
  };

  const handleDownloadCard = async () => {
    if (!submission) return;
    setDownloadingCard(true);

    const coupleTitle = `${submission?.surname || 'Couple'}_${submission?.husbandName || 'Pass'}`.replace(
      /\s+/g,
      '_'
    );
    const coupleDisplayName =
      `${submission.husbandName || ''} & ${submission.wifeName || ''} ${submission.surname || ''}`.trim() ||
      'Valued Couple';

    try {
      let finalBlob: Blob | null = null;
      let finalDataUrl: string = '';
      let isJpeg = false;

      // 1. If user adjusted framing on canvas, capture custom canvas blob
      if (hasAdjusted && canvasRef.current) {
        try {
          finalDataUrl = canvasDataUrl || canvasRef.current.toDataURL('image/png');
        } catch (_) {
          finalDataUrl = canvasDataUrl;
        }
        finalBlob = await new Promise<Blob | null>((resolve) => {
          if (canvasRef.current) {
            try {
              canvasRef.current.toBlob((b) => resolve(b), 'image/png');
            } catch (_) {
              resolve(null);
            }
          } else {
            resolve(null);
          }
        });
      }

      // 2. If pre-rendered official card is on R2 CDN, fetch blob for local saving
      const defaultCardUrl = submission.invitationCardUrl
        ? submission.invitationCardUrl.startsWith('http')
          ? submission.invitationCardUrl
          : `${API_BASE_URL}${submission.invitationCardUrl}`
        : `${API_BASE_URL}/api/invitations/${encodeURIComponent(submission.inquiryId)}/card.jpg`;

      if (!finalBlob && defaultCardUrl) {
        try {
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
          const fetchHeaders: Record<string, string> = {};
          if (storedToken) fetchHeaders['Authorization'] = `Bearer ${storedToken}`;

          const res = await fetch(defaultCardUrl, { headers: fetchHeaders, credentials: 'include' });
          if (res.ok) {
            finalBlob = await res.blob();
            finalDataUrl = defaultCardUrl;
          }
        } catch (_) {}
      }

      // 3. Fallback to canvas
      if (!finalBlob && canvasDataUrl) {
        finalDataUrl = canvasDataUrl;
      }

      let ext = 'webp';
      let mimeType = 'image/webp';
      if (finalBlob?.type) {
        if (finalBlob.type.includes('jpeg') || finalBlob.type.includes('jpg')) {
          ext = 'jpg';
          mimeType = 'image/jpeg';
        } else if (finalBlob.type.includes('png')) {
          ext = 'png';
          mimeType = 'image/png';
        } else if (finalBlob.type.includes('webp')) {
          ext = 'webp';
          mimeType = 'image/webp';
        }
      } else if (defaultCardUrl) {
        if (defaultCardUrl.endsWith('.jpg') || defaultCardUrl.endsWith('.jpeg')) {
          ext = 'jpg';
          mimeType = 'image/jpeg';
        } else if (defaultCardUrl.endsWith('.png')) {
          ext = 'png';
          mimeType = 'image/png';
        }
      }

      const fileName = `${coupleTitle}_Invitation_Card.${ext}`;

      // Save image preview URL for modal
      const previewUrl =
        finalDataUrl || (finalBlob ? URL.createObjectURL(finalBlob) : submission.invitationCardUrl || '');
      setModalCardImageUrl(previewUrl);

      // 4. Native Web Share API (Android & iOS):
      if (finalBlob && typeof navigator !== 'undefined' && navigator.canShare) {
        const file = new File([finalBlob], fileName, { type: mimeType });
        if (navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({
              files: [file],
              title: 'Ek Duje Ke Liye Invitation Card',
              text: `Official Souvenir Invitation for ${coupleDisplayName} (${submission.inquiryId})`
            });
            setDownloadingCard(false);
            return;
          } catch (shareErr: any) {
            if (shareErr.name === 'AbortError') {
              setDownloadingCard(false);
              return;
            }
          }
        }
      }

      // 5. iOS fallback: Dedicated modal to press & hold "Save to Photos"
      if (isIos) {
        setShowSaveModal(true);
        setDownloadingCard(false);
        return;
      }

      // 6. Android & Desktop: Direct PNG/JPEG download into Gallery / Downloads
      if (finalBlob) {
        triggerDirectDownload(finalBlob, fileName);
      } else if (finalDataUrl) {
        triggerDirectDownload(finalDataUrl, fileName);
      } else if (submission.invitationCardUrl) {
        triggerDirectDownload(submission.invitationCardUrl, fileName);
      }
      setShowSaveModal(true);
    } catch (err) {
      console.error('Download card error:', err);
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
        `Registration ID: ${submission.inquiryId}\n` +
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
    cardReady,
    canvasDataUrl,
    useCanvasDirectly,
    userZoom,
    setUserZoom,
    userOffsetX,
    setUserOffsetX,
    userOffsetY,
    setUserOffsetY,
    savingAdjustments,
    saveSuccessMessage,
    downloadingCard,
    showSaveModal,
    setShowSaveModal,
    modalCardImageUrl,
    isIos,
    setCanvasRef,
    handleSaveAdjustments,
    handleDownloadCard,
    handleShareWhatsApp,
    triggerDirectDownload
  };
}
