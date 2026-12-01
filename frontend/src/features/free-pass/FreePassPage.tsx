'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import toast from 'react-hot-toast';
import {
  SparklesIcon,
  RefreshCwIcon,
  CheckCircle2Icon,
  XCircleIcon,
  TicketIcon,
  ExternalLinkIcon,
  CrownIcon,
  MapPinIcon,
  CalendarIcon,
  ClockIcon
} from '../../components/Icons';
import { freeSeatsApi } from '../../services/admin/freeSeatsApi';
import { FreeSeatResolvedLink } from '../../types/freeSeats';
import { formatToDDMMYYYY } from '@/utils/dateFormat';
import { API_BASE_URL } from '@/config';
import { compressImage } from '../event-registration/utils/imageCompression';
import { SharedCoupleFormFields } from '@/components/forms/SharedCoupleFormFields';

function FreePassContent() {
  const searchParams = useSearchParams();
  const rawCode = (searchParams.get('code') || '').trim().toLowerCase();

  const [loading, setLoading] = useState(true);
  const [linkInfo, setLinkInfo] = useState<FreeSeatResolvedLink | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedZoneId, setSelectedZoneId] = useState<string>('');

  // Unified General Form Fields
  const [husbandName, setHusbandName] = useState('');
  const [wifeName, setWifeName] = useState('');
  const [surname, setSurname] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [whatsappOptIn, setWhatsappOptIn] = useState(true);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [compressingPhoto, setCompressingPhoto] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submittedData, setSubmittedData] = useState<any | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load and verify code
  useEffect(() => {
    if (!rawCode) {
      setLoading(false);
      return;
    }

    const checkLink = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await freeSeatsApi.resolveLink(rawCode);
        if (res.found) {
          setLinkInfo(res);
          if (res.allowAnyTier && res.availableZones && res.availableZones.length > 0) {
            const firstAvailable = res.availableZones.find((z) => !z.isSoldOut);
            setSelectedZoneId(firstAvailable ? firstAvailable.id : res.availableZones[0].id);
          } else {
            setSelectedZoneId(res.targetZoneId);
          }
        } else {
          setError(res.error || 'આ લિંક અમાન્ય છે અથવા સમાપ્ત થઈ ગઈ છે.');
        }
      } catch (err: any) {
        setError(err.message || 'લિંક ચકાસવામાં ક્ષતિ આવી છે.');
      } finally {
        setLoading(false);
      }
    };

    checkLink();
  }, [rawCode]);

  // Handle Photo Selection with automatic client-side canvas compression
  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const original = e.target.files[0];
      setCompressingPhoto(true);
      try {
        const compressed = await compressImage(original, 1200, 1200, 0.82);
        setPhotoFile(compressed);
        if (photoPreview) URL.revokeObjectURL(photoPreview);
        setPhotoPreview(URL.createObjectURL(compressed));
      } catch {
        setPhotoFile(original);
        if (photoPreview) URL.revokeObjectURL(photoPreview);
        setPhotoPreview(URL.createObjectURL(original));
      } finally {
        setCompressingPhoto(false);
      }
    }
  };

  const handleRemovePhoto = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoFile(null);
    setPhotoPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Submit Free Pass Form
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!husbandName.trim() || !wifeName.trim() || !surname.trim()) {
      toast.error('કૃપા કરીને પતિ, પત્ની અને અટક દાખલ કરો.');
      return;
    }

    const cleanPhone = phoneNumber.replace(/\D/g, '').slice(-10);
    if (!cleanPhone || cleanPhone.length !== 10) {
      toast.error('કૃપા કરીને સાચો 10-આંકડાનો મોબાઇલ નંબર દાખલ કરો.');
      return;
    }

    if (selectedZoneId && linkInfo?.availableZones) {
      const chosen = linkInfo.availableZones.find((z) => z.id === selectedZoneId);
      if (chosen?.isSoldOut) {
        toast.error(`"${chosen.name}" ઝોનની તમામ બેઠકો પૂર્ણ થઈ ગયેલ છે (Housefull). કૃપા કરીને અન્ય બેઠક શ્રેણી પસંદ કરો.`);
        return;
      }
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('code', rawCode);
      if (selectedZoneId) {
        formData.append('zoneId', selectedZoneId);
      }
      formData.append('husbandName', husbandName.trim());
      formData.append('wifeName', wifeName.trim());
      formData.append('surname', surname.trim());
      formData.append('phoneNumber', cleanPhone);
      formData.append('whatsappOptIn', whatsappOptIn ? 'true' : 'false');
      if (photoFile) formData.append('couplePhoto', photoFile);

      const res = await fetch(`${API_BASE_URL}/api/free-seats/submit`, {
        method: 'POST',
        body: formData
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'રજીસ્ટ્રેશન કરવામાં ક્ષતિ આવી.');
      }

      setSubmittedData(data);
      toast.success('તમારો ફ્રી પાસ સફળતાપૂર્વક કન્ફર્મ થઈ ગયો છે!');
    } catch (err: any) {
      toast.error(err.message || 'રજીસ્ટ્રેશન નિષ્ફળ રહ્યું.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#FAF9F6] text-stone-900 font-sans flex flex-col justify-between selection:bg-rose-500/20 selection:text-rose-900 relative overflow-x-clip">
      {/* Soft Luxury Warm Gradient Background */}
      <div
        className="fixed inset-0 pointer-events-none z-0 opacity-70"
        style={{
          backgroundImage: `
            radial-gradient(ellipse 65% 55% at 20% 10%, rgba(254, 205, 211, 0.45) 0%, transparent 70%),
            radial-gradient(ellipse 55% 45% at 85% 30%, rgba(254, 243, 199, 0.45) 0%, transparent 70%),
            radial-gradient(ellipse 60% 50% at 10% 85%, rgba(254, 215, 170, 0.35) 0%, transparent 70%)
          `
        }}
      />

      {/* Top Header */}
      <header className="relative z-10 w-full bg-white/80 backdrop-blur-md border-b border-stone-200/60 sticky top-0 shadow-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Image
              src="/logo.png"
              alt="Ek Duje Ke Liye Logo"
              width={130}
              height={32}
              style={{ width: 'auto' }}
              className="h-8 w-auto object-contain"
              priority
            />
            <span className="hidden sm:inline-block text-[10px] font-black uppercase tracking-wider text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
              Complimentary Pass
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-extrabold text-stone-600">
              {linkInfo?.city ? `${linkInfo.city} સેમિનાર` : 'સત્તાવાર કપલ સેમિનાર'}
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-grow max-w-6xl mx-auto px-4 sm:px-6 py-8 md:py-12 w-full z-10">
        {loading ? (
          <div className="py-24 text-center space-y-4 max-w-md mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto animate-spin">
              <RefreshCwIcon className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold text-stone-600">
              ફ્રી પાસ લિંક ચકાસાઈ રહી છે... (Verifying Link)
            </p>
          </div>
        ) : !rawCode || error || !linkInfo ? (
          /* Link Invalid or Missing */
          <div className="bg-white rounded-3xl p-8 sm:p-12 border border-stone-200 shadow-xl text-center space-y-5 max-w-md mx-auto">
            <div className="w-16 h-16 rounded-3xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto border border-amber-200">
              <XCircleIcon className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-black text-stone-900">
                અમાન્ય અથવા એક્સપાયર થયેલ લિંક
              </h2>
              <p className="text-xs text-stone-500 font-medium leading-relaxed">
                {error || 'કૃપા કરીને આયોજકો દ્વારા આપેલ અધિકૃત ફ્રી પાસ લિંકનો ઉપયોગ કરો.'}
              </p>
            </div>
            <Link
              href="/"
              className="inline-flex px-6 py-2.5 rounded-xl bg-stone-900 text-white text-xs font-extrabold hover:bg-stone-800 transition-all cursor-pointer"
            >
              મુખ્ય પેજ પર જાઓ
            </Link>
          </div>
        ) : !linkInfo.isOpen ? (
          /* Housefull or Concluded Screen */
          <div className="bg-white rounded-3xl p-8 sm:p-12 border border-stone-200 shadow-xl text-center space-y-5 max-w-md mx-auto">
            <div className="w-16 h-16 rounded-3xl bg-stone-100 text-stone-700 flex items-center justify-center mx-auto border border-stone-200">
              <TicketIcon className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <span className={`text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-full ${linkInfo.status === 'CLOSED' ? 'text-stone-800 bg-stone-200' : 'text-rose-700 bg-rose-100'}`}>
                {linkInfo.status === 'CLOSED' ? 'CLOSED • સંપન્ન' : 'HOUSEFULL'}
              </span>
              <h2 className="text-xl font-black text-stone-900 mt-2">
                {linkInfo.status === 'CLOSED' ? 'કાર્યક્રમ સંપન્ન થયો / રજીસ્ટ્રેશન બંધ' : 'તમામ ફ્રી બેઠકો પૂર્ણ થઈ ગયેલ છે'}
              </h2>
              <p className="text-xs text-stone-600 font-medium leading-relaxed">
                {linkInfo.message || (linkInfo.status === 'CLOSED'
                  ? 'આ કાર્યક્રમ સંપન્ન થઈ ગયેલ છે અને રજીસ્ટ્રેશન બંધ કરવામાં આવ્યા છે. આગામી સેમિનાર માટે નીચેની લિંક તપાસો.'
                  : `આ લિંક (${linkInfo.name}) પર ફાળવેલ તમામ કોમ્પ્લિમેન્ટરી બેઠકો પૂર્ણ થઈ ગઈ છે. વધુ માહિતી માટે આયોજક ટીમનો સંપર્ક કરો.`)}
              </p>
            </div>
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2">
              <Link
                href="/links"
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-stone-900 text-white text-xs font-black hover:bg-stone-800 transition-all cursor-pointer shadow-md"
              >
                આગામી સેમિનાર જુઓ &rarr;
              </Link>
              <Link
                href="/"
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-white border border-stone-300 text-stone-700 text-xs font-bold hover:bg-stone-50 transition-all cursor-pointer"
              >
                મુખ્ય પેજ
              </Link>
            </div>
          </div>
        ) : submittedData ? (
          /* SUCCESS CONFIRMATION SCREEN */
          <div className="bg-white rounded-3xl p-8 sm:p-12 border border-emerald-200 shadow-2xl space-y-6 max-w-lg mx-auto text-center animate-in zoom-in-95">
            <div className="w-16 h-16 rounded-3xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto shadow-inner">
              <CheckCircle2Icon className="w-9 h-9" />
            </div>

            <div className="space-y-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 bg-emerald-100 px-3 py-1 rounded-full">
                Pass Confirmed • મંજૂર થયેલ
              </span>
              <h2 className="text-2xl font-black text-stone-900 tracking-tight">
                અભિનંદન! તમારો પાસ કન્ફર્મ થઈ ગયો છે
              </h2>
              <p className="text-xs text-stone-600 font-medium">
                {submittedData.husbandName} &amp; {submittedData.wifeName}
              </p>
            </div>

            {/* Inquiry Details Box */}
            <div className="p-4 bg-stone-50 rounded-2xl border border-stone-200 text-left space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-stone-500 font-bold">રજીસ્ટ્રેશન ID:</span>
                <span className="font-mono font-black text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
                  {submittedData.inquiryId}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-stone-500 font-bold">બેઠક શ્રેણી (Tier):</span>
                <span className="font-extrabold text-stone-900">
                  {submittedData.zoneName || linkInfo.targetZoneName}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-stone-500 font-bold">પ્રવેશ ગેટ:</span>
                <span className="font-black text-purple-700 bg-purple-50 px-2 py-0.5 rounded-md">
                  {submittedData.gate || linkInfo.gate}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-stone-500 font-bold">ઇવેન્ટ તારીખ:</span>
                <span className="font-bold text-stone-800">
                  {formatToDDMMYYYY(submittedData.programDate || linkInfo.programDate)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-stone-500 font-bold">પેમેન્ટ:</span>
                <span className="font-black text-emerald-700">
                  ₹0 (100% Complimentary Pass)
                </span>
              </div>
            </div>

            <p className="text-[11px] text-stone-500 font-medium leading-relaxed">
              આપના રજીસ્ટર્ડ મોબાઇલ નંબર પર ડિજિટલ આમંત્રણ કાર્ડ અને પાસ WhatsApp દ્વારા મોકલી દેવામાં આવ્યા છે.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <a
                href={`/pass/${encodeURIComponent(submittedData.inquiryId)}`}
                target="_blank"
                rel="noreferrer"
                className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-rose-600 to-purple-600 hover:from-rose-700 hover:to-purple-700 text-white font-black text-xs shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>તમારો QR પાસ જુઓ</span>
                <ExternalLinkIcon className="w-4 h-4" />
              </a>
            </div>
          </div>
        ) : (
          /* LUXURY 2-COLUMN COMPLIMENTARY / VVIP REGISTRATION VIEW */
          <div className="space-y-6">
            {/* Special Top Invitation Banner */}
            <div className="bg-gradient-to-r from-amber-500/15 via-rose-500/10 to-purple-500/10 border border-amber-300 rounded-3xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-amber-200 text-amber-950 flex items-center justify-center flex-shrink-0 shadow-xs border border-amber-300">
                  {linkInfo.category === 'VVIP' ? (
                    <CrownIcon className="w-5 h-5" />
                  ) : (
                    <SparklesIcon className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-black uppercase tracking-wider text-amber-900 bg-amber-200/80 px-2.5 py-0.5 rounded-full border border-amber-300">
                      {linkInfo.category === 'VVIP'
                        ? 'Special VVIP Guest Invitation'
                        : linkInfo.category === 'INFLUENCER'
                        ? 'Official Influencer Invitation'
                        : 'Special Guest Invitation'}
                    </span>
                    <span className="text-[10px] font-black uppercase tracking-wider text-purple-900 bg-purple-100 px-2.5 py-0.5 rounded-full border border-purple-200">
                      {linkInfo.allowAnyTier ? 'Any Tier Pass' : linkInfo.targetZoneName}
                      {!linkInfo.allowAnyTier && linkInfo.targetPrice > 0 ? ` (₹${linkInfo.targetPrice})` : ''} • 100% Free
                    </span>
                  </div>
                  <h2 className="text-base sm:text-xl font-black text-stone-900 tracking-tight mt-1">
                    {linkInfo.name}
                  </h2>
                </div>
              </div>

              {linkInfo.maxSeats > 0 && linkInfo.remainingSeats !== null ? (
                <span className="px-3.5 py-1.5 bg-amber-200/90 border border-amber-300 rounded-xl text-amber-950 font-black text-xs self-end sm:self-center shadow-2xs whitespace-nowrap">
                  {linkInfo.remainingSeats} બેઠકો ઉપલબ્ધ (Seats Left)
                </span>
              ) : (
                <span className="px-3.5 py-1.5 bg-emerald-100 border border-emerald-300 rounded-xl text-emerald-900 font-black text-xs self-end sm:self-center shadow-2xs whitespace-nowrap">
                  ₹0 Free Pass
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left Column: Special Invitation Details Card */}
              <div className="lg:col-span-5 bg-white border border-stone-200/90 rounded-3xl p-6 md:p-8 shadow-xl space-y-6">
                <div>
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <span className="text-xs font-bold text-rose-700 uppercase tracking-widest block">
                      {linkInfo.city || 'Gujarat'}
                    </span>
                    <span className="px-2.5 py-0.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold rounded-md uppercase tracking-wider">
                      ₹0 Complimentary Pass
                    </span>
                  </div>
                  <h3 className="text-xl md:text-2xl font-extrabold text-stone-900 leading-tight">
                    {linkInfo.programName || 'એક દુજે કે લિયે'}
                  </h3>
                  <p className="text-xs text-stone-500 mt-1 font-medium">
                    સંબંધોમાં સંવાદ, પ્રેમ અને આત્મીયતાનો અદભુત પરિસંવાદ &bull; મનીષ વઘાસીયા
                  </p>
                </div>

                {/* Seminar Details */}
                <div className="space-y-4 pt-2 text-sm border-t border-stone-100">
                  <div className="flex items-center gap-3 text-stone-700">
                    <CalendarIcon className="w-5 h-5 text-rose-600 flex-shrink-0" />
                    <div>
                      <span className="text-xs text-stone-500 block font-medium">તારીખ (Date)</span>
                      <span className="font-semibold text-stone-900">
                        {formatToDDMMYYYY(linkInfo.programDate) || 'Event Date'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 text-stone-700">
                    <ClockIcon className="w-5 h-5 text-amber-600 flex-shrink-0" />
                    <div>
                      <span className="text-xs text-stone-500 block font-medium">સમય (Time)</span>
                      <span className="font-semibold text-stone-900">{linkInfo.programTime || '8:30 PM'}</span>
                    </div>
                  </div>

                  {linkInfo.venue && (
                    <div className="flex items-start gap-3 text-stone-700">
                      <MapPinIcon className="w-5 h-5 text-stone-500 flex-shrink-0 mt-0.5" />
                      <div>
                        <span className="text-xs text-stone-500 block font-medium">સ્થળ (Venue)</span>
                        <span className="font-semibold text-stone-900">{linkInfo.venue}</span>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-3 text-stone-700">
                    <TicketIcon className="w-5 h-5 text-amber-600 flex-shrink-0" />
                    <div>
                      <span className="text-xs text-stone-500 block font-medium">પાસ પ્રકાર (Pass Type)</span>
                      <span className="font-extrabold text-emerald-700 text-lg block">
                        કોમ્પ્લિમેન્ટરી પાસ (₹0 Free)
                      </span>
                      {!linkInfo.allowAnyTier && linkInfo.targetZoneName && (
                        <span className="inline-flex items-center gap-1 mt-1 px-2.5 py-0.5 rounded-full text-xs font-black bg-rose-100 text-rose-900 border border-rose-300">
                          <span>{linkInfo.targetZoneName}</span>
                          {linkInfo.gate && <span className="opacity-80">({linkInfo.gate})</span>}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Zero-Payment Assurance Box */}
                <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-900 text-xs font-bold flex items-start gap-2.5">
                  <CheckCircle2Icon className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                  <span className="leading-relaxed">
                    આ લિંક દ્વારા રજીસ્ટ્રેશન સંપૂર્ણપણે નિઃશુલ્ક (₹0 Free) છે. કોઈ ઓનલાઇન પેમેન્ટ કરવાની જરૂર નથી.
                  </span>
                </div>

                {/* Important Guidelines */}
                <div className="bg-rose-50 border border-rose-200/80 rounded-2xl p-4 text-xs text-rose-900 space-y-2">
                  <p className="font-bold flex items-center gap-1.5 text-rose-950">
                    <TicketIcon className="w-4 h-4 text-rose-700 flex-shrink-0" />
                    <span>મહત્વની સૂચનાઓ (Important Guidelines):</span>
                  </p>
                  <ul className="list-disc list-inside space-y-1 text-stone-700 font-medium pl-1">
                    <li>આ સેમિનાર ફક્ત પરિણીત યુગલો (Couples) માટે છે.</li>
                    <li>બાળકોને પ્રવેશ મળશે નહીં (Strictly No Kids).</li>
                    <li>કન્ફર્મેશન બાદ QR પાસ અને આમંત્રણ કાર્ડ WhatsApp પર મળશે.</li>
                  </ul>
                </div>
              </div>

              {/* Right Column: Unified Registration Form Card */}
              <div className="lg:col-span-7 bg-white border border-amber-200/90 rounded-3xl p-6 md:p-8 shadow-xl relative overflow-hidden space-y-6">
                <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-amber-400 via-rose-500 to-purple-600" />
                <div className="border-b border-stone-100 pb-4">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-black text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full uppercase tracking-wider mb-1.5">
                    {linkInfo.category === 'VVIP' ? (
                      <CrownIcon className="w-3 h-3 text-amber-700" />
                    ) : (
                      <SparklesIcon className="w-3 h-3 text-amber-700" />
                    )}
                    Complimentary Guest Desk
                  </span>
                  <h3 className="text-xl font-black text-stone-900">
                    કપલ વિગતો (Couple Details)
                  </h3>
                  <p className="text-xs text-stone-500 font-medium mt-0.5">
                    પાસ અને આમંત્રણ કાર્ડ માટે સાચી વિગતો દાખલ કરો. (ફોટો વૈકલ્પિક છે.)
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">
                  {/* Dynamic Tier Selection for Any-Tier Complimentary Pass */}
                  {linkInfo.allowAnyTier && linkInfo.availableZones && linkInfo.availableZones.length > 0 && (
                    <div className="space-y-3 p-4 sm:p-5 bg-gradient-to-br from-amber-50/80 via-white to-purple-50/80 rounded-2xl border-2 border-amber-300 shadow-sm">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <SparklesIcon className="w-4 h-4 text-amber-600" />
                          <h4 className="text-xs font-black text-stone-900 uppercase tracking-wider">
                            પસંદગીની બેઠક શ્રેણી પસંદ કરો (Select Pass Tier) *
                          </h4>
                        </div>
                        <span className="text-[10px] font-black text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full border border-emerald-300">
                          100% Free
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-600 font-medium">
                        આ સ્પેશિયલ પાસ લિંક પર તમે કોઈપણ ટાયર સંપૂર્ણપણે નિઃશુલ્ક (₹0 Free) પસંદ કરી શકો છો:
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                        {linkInfo.availableZones.map((z) => {
                          const isSelected = selectedZoneId === z.id;
                          const isSoldOut = Boolean(z.isSoldOut);
                          return (
                            <div
                              key={z.id}
                              onClick={() => {
                                if (isSoldOut) {
                                  toast.error(`"${z.name}" ઝોન સંપૂર્ણ ભરાઈ ગયેલ છે (Housefull).`);
                                  return;
                                }
                                setSelectedZoneId(z.id);
                              }}
                              className={`p-3 rounded-xl border-2 transition-all flex items-center justify-between gap-2.5 ${
                                isSoldOut
                                  ? 'bg-stone-100 border-stone-200 opacity-60 cursor-not-allowed'
                                  : isSelected
                                  ? 'bg-amber-500/10 border-amber-500 ring-2 ring-amber-500/20 shadow-sm cursor-pointer'
                                  : 'bg-white border-stone-200 hover:border-stone-300 cursor-pointer'
                              }`}
                            >
                              <div className="space-y-0.5 min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <div className={`w-3.5 h-3.5 rounded-full border-2 shrink-0 flex items-center justify-center ${
                                    isSoldOut
                                      ? 'border-stone-300 bg-stone-200'
                                      : isSelected ? 'border-amber-600 bg-amber-600' : 'border-stone-400'
                                  }`}>
                                    {!isSoldOut && isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                                  </div>
                                  <span className={`text-xs font-black truncate ${isSoldOut ? 'text-stone-400 line-through' : 'text-stone-900'}`}>
                                    {z.name}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 text-[10px] font-bold text-stone-500 pl-5">
                                  {z.gate && <span>ગેટ: {z.gate}</span>}
                                  {isSoldOut && <span className="text-rose-600 font-black">Housefull (પૂર્ણ)</span>}
                                </div>
                              </div>

                              <div className="text-right shrink-0">
                                {isSoldOut ? (
                                  <span className="text-[10px] font-black text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                                    FULL
                                  </span>
                                ) : (
                                  <>
                                    <span className="text-[10px] line-through text-stone-400 block font-bold">
                                      ₹{z.price}
                                    </span>
                                    <span className="text-xs font-black text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                                      ₹0 FREE
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <SharedCoupleFormFields
                    idPrefix="free-pass"
                    husbandName={husbandName}
                    setHusbandName={setHusbandName}
                    wifeName={wifeName}
                    setWifeName={setWifeName}
                    surname={surname}
                    setSurname={setSurname}
                    phoneNumber={phoneNumber}
                    setPhoneNumber={setPhoneNumber}
                    photoPreview={photoPreview}
                    fileInputRef={fileInputRef}
                    onPhotoSelect={handlePhotoSelect}
                    onRemovePhoto={handleRemovePhoto}
                    photoSizeKb={photoFile ? Math.round(photoFile.size / 1024) : null}
                    compressingPhoto={compressingPhoto}
                    whatsappOptIn={whatsappOptIn}
                    setWhatsappOptIn={setWhatsappOptIn}
                  />

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={submitting || compressingPhoto}
                      className="w-full min-h-[48px] py-4 rounded-2xl bg-gradient-to-r from-rose-600 via-rose-500 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white text-sm font-extrabold shadow-lg shadow-rose-600/25 transition-all cursor-pointer active:scale-98 disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {submitting ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          <span>પાસ જનરેટ થઈ રહ્યો છે...</span>
                        </>
                      ) : compressingPhoto ? (
                        <span>ફોટો તૈયાર થઈ રહ્યો છે...</span>
                      ) : (
                        <>
                          <SparklesIcon className="w-4 h-4" />
                          <span>કન્ફર્મ કરો અને ફ્રી પાસ મેળવો (Claim Free Pass)</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full py-6 text-center text-[11px] text-stone-400 font-medium border-t border-stone-200/50">
        Ek Duje Ke Liye Couple Seminar • Official VIP &amp; Influencer Complimentary Desk
      </footer>
    </div>
  );
}

export function FreePassPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-[#FAF9F6] flex items-center justify-center">
          <div className="w-8 h-8 border-4 border-rose-500 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <FreePassContent />
    </Suspense>
  );
}
