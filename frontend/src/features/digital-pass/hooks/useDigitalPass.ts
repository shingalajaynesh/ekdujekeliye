'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import QRCode from 'qrcode';
import { API_BASE_URL } from '../../../config';
import { PassData } from '../types';
import { generatePassCanvas } from '../utils/canvasGenerator';

export function useDigitalPass() {
  const router = useRouter();
  const params = useParams();
  const rawInquiryId = (params?.inquiryId as string) || '';
  const inquiryId = decodeURIComponent(rawInquiryId).toUpperCase();

  const [pass, setPass] = useState<PassData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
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

  useEffect(() => {
    if (!inquiryId) return;

    async function loadPass() {
      try {
        setLoading(true);
        setError(null);

        const res = await fetch(`${API_BASE_URL}/api/passes/${encodeURIComponent(inquiryId)}`, {
          headers: {
            Accept: 'application/json'
          }
        });
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error || 'Unable to load digital entry pass.');
        }

        setPass(data);

        // Generate high-resolution, high-contrast QR Code data URL
        if (data.qrToken) {
          const url = await QRCode.toDataURL(data.qrToken, {
            width: 480,
            margin: 2,
            color: {
              dark: '#000000',
              light: '#ffffff'
            },
            errorCorrectionLevel: 'M'
          });
          setQrDataUrl(url);
        }
      } catch (err: any) {
        setError(err.message || 'Failed to load pass.');
      } finally {
        setLoading(false);
      }
    }

    loadPass();
  }, [inquiryId]);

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
    } else {
      url = urlOrBlob;
    }

    const link = document.createElement('a');
    link.download = fileName;
    link.href = url;
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    if (isObjectUrl) {
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
  };

  /**
   * Seamless Download & Save to Gallery (Optimized for iPhone / iOS Photos & Android/Desktop)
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

        // 1. iOS Safari / iPhone Photos ONLY:
        // Native Web Share API has built-in "Save Image" option directly into Camera Roll
        if (
          isIos &&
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
            return;
          } catch (shareErr: any) {
            if (shareErr.name === 'AbortError') {
              // User dismissed sheet
              setDownloading(false);
              return;
            }
          }
        }

        // 2. iOS fallback: Show dedicated preview sheet to press & hold "Save to Photos"
        if (isIos) {
          setShowSaveModal(true);
          setDownloading(false);
          return;
        }

        // 3. Android & Desktop: Direct PNG file download via Blob URL into Gallery / Downloads
        triggerDirectDownload(blob, fileName);
        setDownloadSuccess(true);
        setDownloading(false);
        setShowSaveModal(true);
      }, 'image/png');
    } catch (err: any) {
      console.error('Download pass error:', err);
      setDownloading(false);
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
