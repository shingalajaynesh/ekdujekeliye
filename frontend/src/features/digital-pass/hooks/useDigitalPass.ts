'use client';

import { parsePassRouteParam, buildInvitationHref } from '@/utils/passLinkUtils';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import QRCode from 'qrcode';
import { API_BASE_URL } from '../../../config';
import { safeLocalStorage, safeSessionStorage } from '../../../utils/safeStorage';
import { PassData } from '../types';
import { generatePassCanvas } from '../utils/canvasGenerator';
import { trackViewPass } from '@/utils/analytics';
import {
  isIosDevice,
  isInAppBrowser,
  canvasToImageData,
  triggerAnchorDownload
} from '../../../utils/canvasMediaDownload';

export function useDigitalPass() {
  const router = useRouter();
  const params = useParams();
  const parsedRoute = parsePassRouteParam(
    params?.inquiryId as string,
    typeof window !== 'undefined' ? window.location.search : ''
  );
  const inquiryId = parsedRoute.inquiryId;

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

  const isIos = isIosDevice();

  // Instantly generate QR code if pass is preloaded from cache
  useEffect(() => {
    if (pass?.qrToken && !qrDataUrl) {
      QRCode.toDataURL(pass.qrToken, {
        width: 560,
        margin: 4,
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

      const searchParams = parsePassRouteParam(
        params?.inquiryId as string,
        typeof window !== 'undefined' ? window.location.search : ''
      ).effectiveSearch;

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

      // Generate high-resolution, high-contrast QR Code data URL with 4-module ISO quiet zone
      if (data.qrToken) {
        QRCode.toDataURL(data.qrToken, {
          width: 560,
          margin: 4,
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
   * Universal Download & Save helper (Desktop, Android Chrome, WhatsApp WebView & Apple iOS)
   */
  const triggerDirectDownload = useCallback(
    (urlOrBlob: string | Blob, customName?: string) => {
      const targetName = customName || `EDKL_Pass_${pass?.inquiryId || inquiryId || 'Entry'}.png`;
      triggerAnchorDownload(urlOrBlob, targetName);
    },
    [pass?.inquiryId, inquiryId]
  );

  const handleDownloadPass = async () => {
    if (!pass || !qrDataUrl) return;
    setDownloading(true);
    setDownloadSuccess(false);

    try {
      const canvas = await generatePassCanvas(pass, qrDataUrl);
      const { blob, dataUrl } = await canvasToImageData(canvas, 'image/png');
      const fileName = `EDKL_Pass_${pass.inquiryId}.png`;
      setPassImageDataUrl(dataUrl);

      // Direct file download across Desktop, Android, and iOS without opening popup modal
      triggerAnchorDownload(blob || dataUrl, fileName);
      setDownloadSuccess(true);
    } catch (err: any) {
      console.error('Download pass error:', err);
      setError(err?.message || 'Unable to download pass image right now.');
    } finally {
      setDownloading(false);
    }
  };

  const handleDownloadInvitation = () => {
    if (!inquiryId) return;
    router.push(buildInvitationHref(inquiryId, parsedRoute.effectiveSearch));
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
