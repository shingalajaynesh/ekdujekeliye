'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { API_BASE_URL } from '@/config';
import { trackViewGallery } from '@/utils/analytics';

export function useCoupleGallery() {
  const params = useParams();
  const rawInquiryId = (params?.inquiryId as string) || '';
  const inquiryId = decodeURIComponent(rawInquiryId).toUpperCase();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [targetUrl, setTargetUrl] = useState<string | null>(null);
  const [eventName, setEventName] = useState<string>('Ek Duje Ke Liye Seminar');
  const [eventDate, setEventDate] = useState<string>('');
  const [eventVenue, setEventVenue] = useState<string>('');
  const [coupleName, setCoupleName] = useState<string>('');
  const [couplePhoto, setCouplePhoto] = useState<string | null>(null);
  const [groupCode, setGroupCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!inquiryId) return;

    const fetchGallery = async () => {
      try {
        setLoading(true);
        setError(null);

        let res = await fetch(
          `${API_BASE_URL}/api/submissions/status/${encodeURIComponent(inquiryId)}`
        );
        if (!res.ok) {
          res = await fetch(
            `${API_BASE_URL}/api/registrations/status/${encodeURIComponent(inquiryId)}`
          );
        }

        if (res.ok) {
          const data = await res.json();
          trackViewGallery({
            inquiry_id: inquiryId,
            event_id: data.program?.id || data.programId,
            event_name: data.program?.name || data.programName
          });
          const photoUrl =
            data.program?.photoLink ||
            data.photoLink ||
            (data.program as any)?.photoUrl ||
            (data.program as any)?.customGalleryUrl;

          if (data.husbandName && data.wifeName) {
            setCoupleName(`${data.husbandName} & ${data.wifeName} ${data.surname || ''}`.trim());
          }
          if (data.couplePhoto) {
            setCouplePhoto(data.couplePhoto);
          }
          if (data.program?.name || data.programName) {
            setEventName(data.program?.name || data.programName);
          }
          if (data.program?.date || data.programDate) {
            setEventDate(data.program?.date || data.programDate);
          }
          if (data.program?.venue || data.venue) {
            setEventVenue(data.program?.venue || data.venue);
          }

          if (photoUrl && String(photoUrl).trim()) {
            const cleanUrl = String(photoUrl).trim();
            setTargetUrl(cleanUrl);

            // Detect groupCode or ucode in query string
            const codeMatch = cleanUrl.match(/[?&](?:groupCode|ucode|code)=([A-Za-z0-9_-]+)/i);
            if (codeMatch && codeMatch[1]) {
              setGroupCode(codeMatch[1]);
            }
          }
        } else {
          setError('Registration record not found.');
        }
      } catch (err: any) {
        console.warn('Failed to resolve custom event gallery:', err);
        setError(err.message || 'Failed to load photo album.');
      } finally {
        setLoading(false);
      }
    };

    fetchGallery();
  }, [inquiryId]);

  const handleCopyCode = () => {
    if (!groupCode) return;
    navigator.clipboard.writeText(groupCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleShareAlbum = () => {
    const shareText = encodeURIComponent(
      `એક દુજે કે લિયે સેમિનારના ફોટા જુઓ!\n\n` +
        `Couple: ${coupleName || 'Respected Couple'}\n` +
        `Registration ID: ${inquiryId}\n` +
        (groupCode ? `Album Ucode: ${groupCode}\n\n` : '\n') +
        `ફોટો આલ્બમ લિંક:\n${window.location.href}`
    );
    window.open(`https://api.whatsapp.com/send?text=${shareText}`, '_blank');
  };

  return {
    inquiryId,
    loading,
    error,
    targetUrl,
    eventName,
    eventDate,
    eventVenue,
    coupleName,
    couplePhoto,
    groupCode,
    copied,
    handleCopyCode,
    handleShareAlbum
  };
}
