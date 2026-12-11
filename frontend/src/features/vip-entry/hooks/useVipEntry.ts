'use client';

import { useState, useEffect, useRef, ChangeEvent, FormEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { API_BASE_URL } from '@/config';
import { VipLinkInfo, SubmittedVipData } from '../types';
import { compressImage } from '../utils/vipPhotoCompressor';

export function useVipEntry() {
  const searchParams = useSearchParams();
  const rawCode = (searchParams.get('code') || '').trim().toLowerCase();

  const [loadingLink, setLoadingLink] = useState(true);
  const [linkInfo, setLinkInfo] = useState<VipLinkInfo | null>(null);
  const [selectedZoneId, setSelectedZoneId] = useState<string>('');

  const [husbandName, setHusbandName] = useState('');
  const [wifeName, setWifeName] = useState('');
  const [surname, setSurname] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [whatsappOptIn, setWhatsappOptIn] = useState(true);
  const [couplePhoto, setCouplePhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [compressingPhoto, setCompressingPhoto] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submittedData, setSubmittedData] = useState<SubmittedVipData | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const fetchLinkStatus = async () => {
    if (!rawCode) {
      setLoadingLink(false);
      setLinkInfo({
        found: false,
        isOpen: false,
        status: 'CLOSED',
        error:
          'કૃપા કરીને આયોજકો દ્વારા આપેલ માન્ય VIP આમંત્રણ લિંકનો ઉપયોગ કરો (VIP Invitation Link required).'
      });
      return;
    }

    try {
      setLoadingLink(true);
      const res = await fetch(
        `${API_BASE_URL}/api/vip-links/check?code=${encodeURIComponent(rawCode)}`
      );
      const data: VipLinkInfo = await res.json();
      setLinkInfo(data);
      if (data.allowAnyTier && data.availableZones && data.availableZones.length > 0) {
        const firstAvailable = data.availableZones.find((z) => !z.isSoldOut);
        setSelectedZoneId(firstAvailable ? firstAvailable.id : data.availableZones[0].id);
      } else {
        setSelectedZoneId(data.targetZoneId || '');
      }
    } catch {
      setLinkInfo({
        found: true,
        isOpen: false,
        status: 'HOUSEFULL',
        message: 'VIP બેઠકો પૂર્ણ થઈ ગયેલ છે (Housefull).'
      });
    } finally {
      setLoadingLink(false);
    }
  };

  useEffect(() => {
    fetchLinkStatus();
  }, [rawCode]);

  const handlePhotoSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const originalFile = e.target.files[0];
      if (originalFile.size > 20 * 1024 * 1024) {
        toast.error('ફોટો 20MB કરતાં નાનો હોવો જોઈએ (Photo must be under 20MB)');
        return;
      }

      setCompressingPhoto(true);
      try {
        const compressed = await compressImage(originalFile);
        setCouplePhoto(compressed);
        const reader = new FileReader();
        reader.onload = () => setPhotoPreview(reader.result as string);
        reader.readAsDataURL(compressed);
      } catch {
        setCouplePhoto(originalFile);
        const reader = new FileReader();
        reader.onload = () => setPhotoPreview(reader.result as string);
        reader.readAsDataURL(originalFile);
      } finally {
        setCompressingPhoto(false);
      }
    }
  };

  const handleRemovePhoto = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCouplePhoto(null);
    setPhotoPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!linkInfo?.isOpen) {
      setErrorMessage('આ લિંક પર રજીસ્ટ્રેશન બંધ છે (Housefull).');
      return;
    }

    const cleanH = husbandName.trim();
    const cleanW = wifeName.trim();
    const cleanP = phoneNumber.trim().replace(/\D/g, '').slice(-10);

    if (!cleanH || !cleanW) {
      setErrorMessage(
        'કૃપા કરીને પતિ અને પત્ની બંનેનું નામ દાખલ કરો! (Please enter both Husband & Wife names)'
      );
      return;
    }

    if (!cleanP || cleanP.length !== 10) {
      setErrorMessage(
        'કૃપા કરીને ૧૦-આંકડાનો સાચો મોબાઇલ નંબર દાખલ કરો! (Please enter a valid 10-digit phone number)'
      );
      return;
    }

    if (linkInfo.allowAnyTier && linkInfo.availableZones && linkInfo.availableZones.length > 0) {
      if (!selectedZoneId) {
        setErrorMessage('કૃપા કરીને તમારી પસંદગીની બેઠક શ્રેણી પસંદ કરો (Please select a seating tier).');
        return;
      }
      const chosen = linkInfo.availableZones.find((z) => z.id === selectedZoneId);
      if (chosen?.isSoldOut) {
        setErrorMessage(`"${chosen.name}" ઝોન સંપૂર્ણ ભરાઈ ગયેલ છે (Housefull). કૃપા કરીને અન્ય બેઠક શ્રેણી પસંદ કરો.`);
        return;
      }
    }

    setSubmitting(true);

    try {
      const formData = new FormData();
      formData.append('husbandName', cleanH);
      formData.append('wifeName', cleanW);
      formData.append('surname', surname.trim());
      formData.append('phoneNumber', cleanP);
      formData.append('whatsappOptIn', whatsappOptIn ? 'true' : 'false');
      formData.append('programId', linkInfo?.programId || '');
      formData.append('linkCode', rawCode);
      if (linkInfo.allowAnyTier && selectedZoneId) {
        formData.append('zoneId', selectedZoneId);
      }
      if (couplePhoto) {
        formData.append('couplePhoto', couplePhoto);
      }

      const res = await fetch(`${API_BASE_URL}/api/vip/submit`, {
        method: 'POST',
        body: formData
      });

      const data = await res.json();

      if (!res.ok) {
        if (data.housefull) {
          fetchLinkStatus();
        }
        throw new Error(
          data.error ||
            'VIP પાસ વિનંતી સબમિટ કરવામાં સમસ્યા આવી. કૃપા કરીને ફરી પ્રયાસ કરો.'
        );
      }

      setSubmittedData({
        inquiryId: data.inquiryId,
        husbandName: data.husbandName || cleanH,
        wifeName: data.wifeName || cleanW,
        status: data.status || 'approved',
        programName: data.programName || linkInfo?.programName || 'Ek Duje Ke Liye',
        programDate: data.programDate || linkInfo?.programDate || '',
        programTime: data.programTime || linkInfo?.programTime || '',
        venue: data.venue || linkInfo?.venue || '',
        zoneName: data.zoneName || linkInfo?.targetZoneName || '',
        gate: data.gate || linkInfo?.zoneGate || ''
      });

      toast.success('તમારો VIP પાસ સફળતાપૂર્વક કન્ફર્મ થઈ ગયો છે!');
      fetchLinkStatus();
    } catch (err: any) {
      setErrorMessage(err.message || 'VIP પાસ નોંધણી નિષ્ફળ ગઈ. કૃપા કરીને ફરી પ્રયત્ન કરો.');
    } finally {
      setSubmitting(false);
    }
  };

  const getCategoryBadgeLabel = () => {
    switch (linkInfo?.category) {
      case 'TITLE_SPONSOR':
        return 'Title Sponsor VIP Pass';
      case 'POWERED_BY':
        return 'Powered By Sponsor VIP Pass';
      case 'CO_POWERED_BY':
        return 'Co-Powered By Sponsor VIP Pass';
      case 'SUPPORTED_BY':
        return 'Supported By Sponsor VIP Pass';
      case 'VIP_GUEST':
        return 'Special VIP Guest Pass';
      default:
        return linkInfo?.name || 'VIP Special Guest Pass';
    }
  };

  const resetForm = () => {
    setSubmittedData(null);
    setHusbandName('');
    setWifeName('');
    setSurname('');
    setPhoneNumber('');
    setCouplePhoto(null);
    setPhotoPreview(null);
    setWhatsappOptIn(true);
  };

  return {
    rawCode,
    loadingLink,
    linkInfo,
    selectedZoneId,
    setSelectedZoneId,
    husbandName,
    setHusbandName,
    wifeName,
    setWifeName,
    surname,
    setSurname,
    phoneNumber,
    setPhoneNumber,
    whatsappOptIn,
    setWhatsappOptIn,
    couplePhoto,
    photoPreview,
    compressingPhoto,
    submitting,
    errorMessage,
    submittedData,
    fileInputRef,
    handlePhotoSelect,
    handleRemovePhoto,
    handleSubmit,
    getCategoryBadgeLabel,
    resetForm
  };
}
