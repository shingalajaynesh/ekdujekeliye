'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import QRCode from 'qrcode';
import { API_BASE_URL } from '../../../config';
import { safeLocalStorage, safeSessionStorage } from '../../../utils/safeStorage';
import { PassData } from '../types';
import { generatePassCanvas } from '../utils/canvasGenerator';
import { trackViewPass } from '@/utils/analytics';

export function useDigitalPass() {
  const router = useRouter();
  const params = useParams();
  const rawInquiryId = (params?.inquiryId as string) || '';
  const decoded = decodeURIComponent(rawInquiryId).trim();
  const inquiryId = decoded.split('?')[0].split('&')[0].trim().toUpperCase();

  // Instant SWR state: Load pass from localStorage immediately if available (0ms load at stadium gate)
  const [pass, setPass] = useState<PassData | null>(() => {
    if (typeof window !== 'undefined' && inquiryId) {
      const cached = safeLocalStorage.getItem(`edkl_pass_${inquiryId.toLowerCase()}`);
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          if (parsed && (parsed.inquiryId || parsed.passId)) return parsed;
        } catch (_) {}
      }
    }
    return null;
  });
  const [loading, setLoading] = useState<boolean>(() => !pass);
  const [error, setError] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  const [downloading, setDownloading] = useState<boolean>(false);
  const [downloadSuccess, setDownloadSuccess] = useState<boolean>(false);
  const [passImageDataUrl, setPassImageDataUrl] = useState<string | null>(null);
  const [showSaveModal, setShowSaveModal] = useState<boolean>(false);

  const isIos =
    typeof navigator !== 'undefined' &&
    (/iPad|iPhone|iPod/.test(navigator.userAgent || '') ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

  // Instantly generate QR code if pass is preloaded from cache
  useEffect(() => {
    if (pass?.qrToken && !qrDataUrl) {
      QRCode.toDataURL(pass.qrToken, {
        width: 480,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#ffffff'
        },
        errorCorrectionLevel: 'M'
      }).then((url) => {
        setQrDataUrl(url);
      }).catch(() => {});
    }
  }, [pass?.qrToken, qrDataUrl]);

  const loadPass = useCallback(async (isSilent = false) => {
    if (!inquiryId) return;

    try {
      if (!isSilent) {
        setLoading((prev) => (!pass ? true : prev));
        setError(null);
      }

      const searchParams = typeof window !== 'undefined' ? window.location.search : '';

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

      const res = await fetch(`${API_BASE_URL}/api/passes/${encodeURIComponent(inquiryId)}${searchParams}`, {
        headers,
        credentials: 'include',
        cache: 'no-store'
      });
      const data = await res.json();

      if (res.status === 401 && data.requiresAuth) {
        if (!isSilent) {
          if (storedToken) {
            safeLocalStorage.removeItem('edkl_attendee_token');
          }
          router.replace(`/login?redirect=${encodeURIComponent(window.location.pathname + searchParams)}`);
        }
        return;
      }

      // If payment is pending, redirect smoothly to payment completion rather than looping or showing an error
      if (res.status === 403 && (data.requiresPayment || data.status === 'pending' || (data.error && data.error.includes('Payment')))) {
        if (!isSilent) {
          const targetPaymentUrl = data.paymentUrl || `/payment/${encodeURIComponent(inquiryId)}`;
          router.replace(targetPaymentUrl);
        }
        return;
      }

      if (!res.ok) {
        if (!isSilent) {
          throw new Error(data.error || 'Unable to load digital entry pass.');
        }
        return;
      }

      setPass((prevPass) => {
        if (
          prevPass &&
          prevPass.isScanned === data.isScanned &&
          prevPass.scannedAt === data.scannedAt &&
          prevPass.scanCount === data.scanCount &&
          prevPass.status === data.status &&
          prevPass.gate === data.gate
        ) {
          return prevPass;
        }
        return data;
      });

      safeLocalStorage.setItem(`edkl_pass_${(data.inquiryId || inquiryId).toLowerCase()}`, JSON.stringify(data));
      if (!isSilent) {
        trackViewPass({
          inquiry_id: data.inquiryId || inquiryId,
          event_id: data.programId || data.eventId,
          event_name: data.programName || data.eventName,
          ticket_tier: data.zoneName || data.tier
        });
      }

      // Save returned session token so invitation card, quizzes, and gallery open seamlessly!
      if (data.sessionToken) {
        safeLocalStorage.setItem('edkl_attendee_token', data.sessionToken);
      }

      // Generate high-resolution, high-contrast QR Code data URL
      if (data.qrToken) {
        QRCode.toDataURL(data.qrToken, {
          width: 480,
          margin: 2,
          color: {
            dark: '#000000',
            light: '#ffffff'
          },
          errorCorrectionLevel: 'M'
        }).then((url) => {
          setQrDataUrl((prev) => (prev === url ? prev : url));
        }).catch(() => {});
      }
    } catch (err: any) {
      // If network fails (e.g. offline on 4G in stadium), preserve previously cached pass seamlessly
      if (!isSilent && !pass) {
        setError(err.message || 'Failed to load pass.');
      }
    } finally {
      if (!isSilent) {
        setLoading(false);
      }
    }
  }, [inquiryId, router, pass]);

  // Initial load
  useEffect(() => {
    loadPass(false);
  }, [loadPass]);

  // Real-time admission auto-refresh: Polls every 3.5s so when scanned at gate entrance,
  // the pass instantaneously transitions from green live clock to yellow/red admitted timer!
  useEffect(() => {
    if (!inquiryId) return;

    const pollTimer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      loadPass(true);
    }, 3500);

    const handleVisibilityOrFocus = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        loadPass(true);
      }
    };

    window.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    return () => {
      clearInterval(pollTimer);
      window.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [inquiryId, loadPass]);

  /**
   * Helper to trigger direct browser file download using Blob URL or string
   */
  const triggerDirectDownload = (urlOrBlob: string | Blob, customName?: string) => {
    if (!pass) return;
    const fileName = customName || `EDKL_Pass_${pass.inquiryId}.png`;
    let url: string;
    let isObjectUrl = false;

    if (urlOrBlob instanceof Blob) {
      url = URL.createObjectURL(urlOrBlob);
      isObjectUrl = true;
    } else if (typeof urlOrBlob === 'string' && urlOrBlob.startsWith('data:')) {
      try {
        const byteString = atob(urlOrBlob.split(',')[1]);
        const mimeString = urlOrBlob.split(',')[0].split(':')[1].split(';')[0];
        const ab = new ArrayBuffer(byteString.length);
        const ia = new Uint8Array(ab);
        for (let i = 0; i < byteString.length; i++) {
          ia[i] = byteString.charCodeAt(i);
        }
        const blob = new Blob([ab], { type: mimeString });
        url = URL.createObjectURL(blob);
        isObjectUrl = true;
      } catch (_) {
        url = urlOrBlob;
      }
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

  /**
   * Seamless Download & Save to Gallery (Universal for Android, iPhone / iOS Photos & Desktop)
   */
  const handleDownloadPass = async () => {
    if (!pass || !qrDataUrl) return;
    setDownloading(true);
    setDownloadSuccess(false);

    try {
      const canvas = await generatePassCanvas(pass, qrDataUrl);
      const dataUrl = canvas.toDataURL('image/png');
      setPassImageDataUrl(dataUrl);

      canvas.toBlob(async (blob) => {
        if (!blob) {
          triggerDirectDownload(dataUrl);
          setDownloadSuccess(true);
          setDownloading(false);
          setShowSaveModal(true);
          return;
        }

        const fileName = `EDKL_Pass_${pass.inquiryId}.png`;
        const file = new File([blob], fileName, { type: 'image/png' });

        // 1. Mobile (Android & iOS): Native Web Share API allows saving directly to Camera Roll / Photos / Gallery / WhatsApp
        if (
          typeof navigator !== 'undefined' &&
          navigator.canShare &&
          navigator.canShare({ files: [file] })
        ) {
          try {
            await navigator.share({
              files: [file],
              title: 'Ek Duje Ke Liye Gate Pass',
              text: `Official Gate Pass for ${pass.coupleName} (${pass.inquiryId})`
            });
            setDownloadSuccess(true);
            setDownloading(false);
            setShowSaveModal(true);
            return;
          } catch (shareErr: any) {
            // If user closed share sheet, still trigger direct download and show modal
            triggerDirectDownload(blob, fileName);
            setDownloadSuccess(true);
            setDownloading(false);
            setShowSaveModal(true);
            return;
          }
        }

        // 2. Android & Desktop: Direct PNG file download via Blob URL into Gallery / Downloads
        triggerDirectDownload(blob, fileName);
        setDownloadSuccess(true);
        setDownloading(false);
        setShowSaveModal(true);
      }, 'image/png');
    } catch (err: any) {
      console.error('Download pass error:', err);
      setDownloading(false);
      setShowSaveModal(true);
    }
  };

  const handleDownloadInvitation = () => {
    if (!inquiryId) return;
    router.push(`/invitation/${encodeURIComponent(inquiryId)}`);
  };

  return {
    inquiryId,
    pass,
    loading,
    error,
    qrDataUrl,
    downloading,
    downloadSuccess,
    passImageDataUrl,
    showSaveModal,
    setShowSaveModal,
    isIos,
    handleDownloadPass,
    handleDownloadInvitation,
    triggerDirectDownload
  };
}
