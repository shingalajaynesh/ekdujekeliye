'use client';

import React, { ChangeEvent, FormEvent, RefObject, useState, useMemo, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  CameraIcon,
  ShieldCheckIcon,
  AlertTriangleIcon,
  TicketIcon,
  SparklesIcon,
  StarIcon,
  LinkIcon,
  BuildingIcon,
  LockIcon,
  PhoneIcon,
  CrownIcon
} from '../../../components/Icons';
import { IndoorStadiumMap } from './IndoorStadiumMap';
import { WorldRecordSealIcon } from '../../../components/WorldRecordSealIcon';

interface RegistrationZone {
  id: string;
  name: string;
  price: number;
  capacity: number;
  bookedCouples?: number;
  description?: string;
  subtitle?: string;
  badge?: string;
  gate?: string;
  amenities?: string[];
}

interface RegistrationFormProps {
  isClosed: boolean;
  isCompleted?: boolean;
  isEarlyReg: boolean;
  price: number;
  submitting: boolean;
  errorMessage: string | null;
  husbandName: string;
  setHusbandName: (v: string) => void;
  husbandMobile: string;
  setHusbandMobile: (v: string) => void;
  husbandEmail: string;
  setHusbandEmail: (v: string) => void;
  wifeName: string;
  setWifeName: (v: string) => void;
  wifeMobile: string;
  setWifeMobile: (v: string) => void;
  wifeEmail: string;
  setWifeEmail: (v: string) => void;
  surname: string;
  setSurname: (v: string) => void;
  phoneNumber: string;
  setPhoneNumber: (v: string) => void;
  anniversaryDate: string;
  setAnniversaryDate: (v: string) => void;
  primaryContact: 'husband' | 'wife';
  setPrimaryContact: (v: 'husband' | 'wife') => void;
  whatsappOptIn: boolean;
  setWhatsappOptIn: (v: boolean) => void;
  couplePhotoPreview: string | null;
  handlePhotoChange: (e: ChangeEvent<HTMLInputElement>) => void;
  fileInputRef: RefObject<HTMLInputElement | null>;
  handleSubmit: (e: FormEvent) => void;
  hasZones?: boolean;
  isRecordAttempt?: boolean;
  recordTitle?: string;
  isGuinnessAttempt?: boolean;
  recordAttemptLogoUrl?: string;
  isMegaEvent?: boolean;
  capacity?: number;
  zones?: RegistrationZone[];
  selectedZoneId?: string;
  setSelectedZoneId?: (id: string) => void;
  promoCode?: string;
  setPromoCode?: (v: string) => void;
  appliedPromo?: {
    code: string;
    discountType: string;
    discountValue: number;
    discountAmount: number;
    finalAmount: number;
    message?: string;
  } | null;
  discountAmount?: number;
  isVerifyingPromo?: boolean;
  validateAndApply?: (codeToApply?: string, showToast?: boolean) => Promise<boolean>;
  removePromoCode?: () => void;
  ambassadorInfo?: {
    id?: string;
    name: string;
    maskedPhone?: string;
    referralCode: string;
    promoCodes?: Array<{ tierId?: string; tierName: string; code: string; price?: number; tierPrice?: number; zoneId?: string; isActive?: boolean }>;
  } | null;
  trackingLinkInfo?: {
    id?: string;
    name: string;
    code: string;
    targetZoneId?: string;
    targetZoneName?: string;
    targetPrice?: number;
    allowedTiers?: string[];
    paymentMode?: string;
  } | null;
  referralCode?: string;
}

export function RegistrationForm(props: RegistrationFormProps) {
  const { isMegaEvent } = props;

  // Render Multi-step Funnel for Mega Events ONLY (mirrors ekdujekeliye_fixed)
  if (isMegaEvent) {
    return <MegaEventRegistrationForm {...props} />;
  }

  // Render Original Classic Form for all 19+ Bhavnagar and older production events
  return <ClassicRegistrationForm {...props} />;
}

// ============================================================================
// 1. MEGA EVENT REGISTRATION FORM (Surat 2026 World Record Couple Seminar)
// Multi-step funnel from ekdujekeliye_fixed:
// Step 1: Choose Tier & Gate
// Step 2: Attendee & Couple Details
// ============================================================================
function CheckBadge({ className = "w-4 h-4 text-rose-600 flex-shrink-0" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="currentColor">
      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
    </svg>
  );
}

function cleanPhoneInput(val: string): string {
  let cleaned = (val || '').replace(/\D/g, '');
  if (cleaned.length === 11 && cleaned.startsWith('0')) {
    cleaned = cleaned.slice(1);
  } else if (cleaned.length === 12 && cleaned.startsWith('91')) {
    cleaned = cleaned.slice(2);
  }
  return cleaned.slice(0, 10);
}

// ============================================================================
// HIGH-PERFORMANCE BUFFERED FORM INPUT (Zero Keystroke Lag on Mobile/4G)
// ============================================================================
interface FastBufferedInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  value: string;
  onCommit: (val: string) => void;
  formatter?: (val: string) => string;
}

const FastBufferedInput = React.memo(function FastBufferedInput({
  value,
  onCommit,
  formatter,
  type = 'text',
  className,
  placeholder,
  ...rest
}: FastBufferedInputProps) {
  const [localVal, setLocalVal] = useState(value);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const isFocusedRef = useRef(false);

  useEffect(() => {
    if (!isFocusedRef.current) {
      setLocalVal(value);
    }
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let nextVal = e.target.value;
    if (formatter) nextVal = formatter(nextVal);
    setLocalVal(nextVal);

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      onCommit(nextVal);
    }, 250);
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    isFocusedRef.current = true;
    rest.onFocus?.(e);
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    isFocusedRef.current = false;
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    onCommit(localVal);
    rest.onBlur?.(e);
  };

  return (
    <input
      type={type}
      value={localVal}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      placeholder={placeholder}
      className={className}
      {...rest}
    />
  );
});

// ============================================================================
// 1. MEGA EVENT REGISTRATION FORM (Surat 2026 World Record Couple Seminar)
// Multi-step funnel from ekdujekeliye_fixed:
// Step 1: Choose Tier & Gate
// Step 2: Attendee & Couple Details
// ============================================================================
function MegaEventRegistrationForm({
  isClosed,
  isCompleted,
  isEarlyReg,
  price,
  submitting,
  errorMessage,
  husbandName,
  setHusbandName,
  husbandMobile,
  setHusbandMobile,
  husbandEmail,
  setHusbandEmail,
  wifeName,
  setWifeName,
  wifeMobile,
  setWifeMobile,
  wifeEmail,
  setWifeEmail,
  surname,
  setSurname,
  anniversaryDate,
  setAnniversaryDate,
  primaryContact,
  setPrimaryContact,
  whatsappOptIn,
  setWhatsappOptIn,
  couplePhotoPreview,
  handlePhotoChange,
  fileInputRef,
  handleSubmit,
  hasZones,
  isRecordAttempt,
  recordTitle,
  isGuinnessAttempt,
  recordAttemptLogoUrl,
  zones,
  capacity,
  selectedZoneId,
  setSelectedZoneId,
  promoCode,
  setPromoCode,
  appliedPromo,
  discountAmount = 0,
  isVerifyingPromo,
  validateAndApply,
  removePromoCode,
  ambassadorInfo,
  trackingLinkInfo,
  referralCode,
  isMegaEvent
}: RegistrationFormProps) {
  // Check if opened via ambassador / tracking link / specific tier link
  const isDirectTierMode = useMemo(() => {
    // If tracking link has multiple allowed tiers, allow couple to choose between them
    if (trackingLinkInfo?.allowedTiers && trackingLinkInfo.allowedTiers.length > 1) {
      return false;
    }
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get('tier')) {
        return true;
      }
    }
    // Single-tier tracking link is locked to its single tier
    if (trackingLinkInfo && (!trackingLinkInfo.allowedTiers || trackingLinkInfo.allowedTiers.length <= 1)) {
      return true;
    }
    if (ambassadorInfo) {
      const activeTiers = (ambassadorInfo as any).activeTiers;
      if (Array.isArray(activeTiers) && activeTiers.length === 1) {
        return true;
      }
    }
    return false;
  }, [referralCode, ambassadorInfo, trackingLinkInfo]);

  // Step State: 'tier' (Step 1) or 'details' (Step 2)
  const [step, setStep] = useState<'tier' | 'details'>(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get('tier')) return 'details';
    }
    return 'tier';
  });

  // Lock funnel step to 'details' immediately if link is for an ambassador or single locked tier
  useEffect(() => {
    if (isDirectTierMode) {
      setStep('details');
    }
  }, [isDirectTierMode]);

  // Exactly 5 Canonical Tiers (Consolidate any legacy variants into single zone-heartbeat)
  const cleanZones = useMemo(() => {
    if (!zones || zones.length === 0) return [];
    const seen = new Set<string>();
    const list: RegistrationZone[] = [];

    const fallbackSubtitles: Record<string, string> = {
      'zone-forever-love': 'The Ultimate Ek Duje Ke Liye Experience',
      'zone-beloved': 'A Premium Couple Experience',
      'zone-pure-love': 'Closer to the Stage, Closer to the Experience',
      'zone-warm-hug': 'A Beautiful Experience for Two',
      'zone-heartbeat': 'Be Part of History Together'
    };

    for (const zone of zones) {
      if (zone.id?.toLowerCase().includes('vvip') || (zone as any).isPublic === false) {
        continue;
      }
      let normalizedId = zone.id;
      let normalizedName = zone.name.split('—')[0].split('-')[0].trim();

      if (normalizedId.startsWith('zone-heartbeat') || normalizedName.toLowerCase() === 'heartbeat') {
        normalizedId = 'zone-heartbeat';
        normalizedName = 'Heartbeat';
      }

      if (!seen.has(normalizedId)) {
        seen.add(normalizedId);
        list.push({
          ...zone,
          id: normalizedId,
          name: normalizedName,
          capacity: zone.capacity || (normalizedId === 'zone-heartbeat' ? 1400 : 0),
          subtitle: zone.subtitle || fallbackSubtitles[normalizedId] || '',
          badge: zone.badge || (normalizedId === 'zone-heartbeat' ? 'World Record Couple Pass' : '')
        });
      }
    }
    return list;
  }, [zones]);

  // If a specific tier is locked via URL or ambassador referral link, restrict to only that tier
  const displayZones = useMemo(() => {
    // 1. If tracking link specifies allowedTiers, restrict to only those tiers
    if (trackingLinkInfo?.allowedTiers && Array.isArray(trackingLinkInfo.allowedTiers) && trackingLinkInfo.allowedTiers.length > 0) {
      const allowed = cleanZones.filter(z =>
        trackingLinkInfo.allowedTiers!.includes(z.id) ||
        (z.id.includes('heartbeat') && trackingLinkInfo.allowedTiers!.some((t: string) => t.includes('heartbeat')))
      );
      if (allowed.length > 0) return allowed;
    }

    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const tierParam = (urlParams.get('tier') || '').trim();
      if (tierParam) {
        const matched = cleanZones.filter(
          z => z.id === tierParam ||
            z.id.replace(/-[cd]$/, '') === tierParam ||
            (tierParam.toLowerCase().includes('heartbeat') && z.id.includes('heartbeat'))
        );
        if (matched.length > 0) return matched;
      }
    }
    // If ambassador has activeTiers specified, filter to only those tiers
    if (ambassadorInfo && (ambassadorInfo as any).activeTiers && Array.isArray((ambassadorInfo as any).activeTiers) && (ambassadorInfo as any).activeTiers.length > 0) {
      const allowed = cleanZones.filter(z =>
        (ambassadorInfo as any).activeTiers?.includes(z.id) ||
        (z.id.includes('heartbeat') && (ambassadorInfo as any).activeTiers?.some((t: string) => t.includes('heartbeat')))
      );
      if (allowed.length > 0) return allowed;
    }
    return cleanZones;
  }, [cleanZones, ambassadorInfo, trackingLinkInfo]);

  // Determine active zone object and effective pricing
  const selectedZoneObj = useMemo(() => {
    const pool = displayZones.length > 0 ? displayZones : cleanZones;
    if (!pool || pool.length === 0) return null;
    const isYarituAmbassador = Boolean(
      ambassadorInfo?.referralCode === 'YARITU' ||
      (ambassadorInfo as any)?.code === 'YARITU' ||
      trackingLinkInfo?.code === 'YARITU' ||
      (typeof window !== 'undefined' && ['YARITU', 'YARRITU', 'GJ05', 'GJ-05'].includes((new URLSearchParams(window.location.search).get('ref') || '').toUpperCase()))
    );

    const availablePublic = pool.filter(z => {
      const isHeartbeatZone = z.id.includes('heartbeat') || z.price === 999;
      const isWarmHugZone = Boolean(isMegaEvent && (z.id.includes('warm-hug') || z.price === 1499));
      // Warm Hug (₹1,499) is 100% housefull for everyone on Mega Event
      if (isWarmHugZone) return false;
      // Heartbeat (₹999) is housefull for everyone except Ambassador YARITU on Mega Event
      if (isHeartbeatZone && !isYarituAmbassador && isMegaEvent) return false;
      const isFull = Boolean(z.capacity && (z.bookedCouples || 0) >= z.capacity) || (z as any).status === 'housefull';
      return !isFull;
    }).sort((a, b) => a.price - b.price);

    const publicDefault = availablePublic[0]
      || pool.find((z) => z.id === 'zone-pure-love' || z.price === 2999)
      || pool.find((z) => z.id === 'zone-beloved' || z.price === 3499)
      || pool.find((z) => z.id === 'zone-forever-love' || z.price === 4999)
      || pool[0];

    const ambassadorDefault = isYarituAmbassador
      ? (pool.find((z) => (z.id === 'zone-heartbeat' || z.price === 999) && ((z.bookedCouples || 0) < (z.capacity || 889))) || publicDefault)
      : publicDefault;
    const baseZone = isYarituAmbassador ? ambassadorDefault : publicDefault;
    return pool.find((z) => z.id === selectedZoneId || (z.id === 'zone-heartbeat' && selectedZoneId?.startsWith('zone-heartbeat'))) || baseZone;
  }, [cleanZones, displayZones, selectedZoneId, ambassadorInfo, trackingLinkInfo]);

  const baseTierPrice = selectedZoneObj ? selectedZoneObj.price : price;
  const effectiveTierPrice = Math.max(0, baseTierPrice - (discountAmount || 0));
  const effectiveTierName = selectedZoneObj ? selectedZoneObj.name.split('—')[0].split('-')[0].trim() : 'Selected Pass';

  const goToDetails = () => {
    if (!selectedZoneId && displayZones && displayZones.length > 0 && setSelectedZoneId) {
      const poolToUse = displayZones;
      const isYarituAmbassador = Boolean(
        ambassadorInfo?.referralCode === 'YARITU' ||
        (ambassadorInfo as any)?.code === 'YARITU' ||
        trackingLinkInfo?.code === 'YARITU' ||
        (typeof window !== 'undefined' && ['YARITU', 'YARRITU', 'GJ05', 'GJ-05'].includes((new URLSearchParams(window.location.search).get('ref') || '').toUpperCase()))
      );
      const isHeartbeatAllowed = isYarituAmbassador && poolToUse.some(z => z.id === 'zone-heartbeat' || z.price === 999);

      const availablePublic = poolToUse.filter(z => {
        const isHeartbeatZone = z.id.includes('heartbeat') || z.price === 999;
        const isWarmHugZone = Boolean(isMegaEvent && (z.id.includes('warm-hug') || z.price === 1499));
        if (isWarmHugZone) return false;
        if (isHeartbeatZone && !isYarituAmbassador && isMegaEvent) return false;
        const isFull = Boolean(z.capacity && (z.bookedCouples || 0) >= z.capacity) || (z as any).status === 'housefull';
        return !isFull;
      }).sort((a, b) => a.price - b.price);

      const publicDefault = availablePublic[0]
        || poolToUse.find((z) => (z.id === 'zone-pure-love' || z.price === 2999) && (z.bookedCouples || 0) < (z.capacity || 9999))
        || poolToUse.find((z) => (z.id === 'zone-beloved' || z.price === 3499) && (z.bookedCouples || 0) < (z.capacity || 9999))
        || poolToUse.find((z) => (z.id === 'zone-forever-love' || z.price === 4999) && (z.bookedCouples || 0) < (z.capacity || 9999))
        || poolToUse[0];

      const defaultZone = (isHeartbeatAllowed && poolToUse.find((z) => (z.id === 'zone-heartbeat' || z.price === 999) && (z.bookedCouples || 0) < (z.capacity || 889)))
        || publicDefault;
      if (defaultZone) setSelectedZoneId(defaultZone.id);
    }
    setStep('details');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const goToTier = () => {
    if (isDirectTierMode) {
      // Locked to this tier link; do not show general tier selection
      return;
    }
    setStep('tier');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Custom record badge logo URL if configured (excluding deprecated guinness images)
  const customLogoUrl =
    recordAttemptLogoUrl && !recordAttemptLogoUrl.includes('guinness')
      ? recordAttemptLogoUrl
      : '';

  return (
    <div className="w-full bg-white border border-stone-200 rounded-3xl p-4 sm:p-7 lg:p-9 shadow-md space-y-6 font-sans">
      {/* 1. Funnel Progress Steps */}
      <div className="p-2 sm:p-3 bg-[#FAF8F5] border border-stone-200/80 rounded-2xl grid grid-cols-3 gap-1 sm:gap-3 text-xs font-bold">
        {isDirectTierMode ? (
          <div className="px-3 py-2 rounded-xl text-center bg-rose-50 text-rose-800 border border-rose-200/80 flex items-center justify-center gap-1.5 shadow-2xs">
            <span className="text-[10px] bg-rose-200/80 text-rose-900 rounded px-1.5 py-0.5 font-black">✓ Pass Locked</span>
            <span className="truncate">{effectiveTierName} (₹{effectiveTierPrice})</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={goToTier}
            className={`px-3 py-2 rounded-xl transition-all text-center cursor-pointer ${step === 'tier'
                ? 'bg-gradient-to-r from-rose-600 to-amber-600 text-white shadow-xs'
                : 'text-rose-700 hover:underline bg-rose-50/50'
              }`}
          >
            1. Select Tier {step === 'details' ? '✓' : ''}
          </button>
        )}
        <button
          type="button"
          onClick={goToDetails}
          className={`px-3 py-2 rounded-xl transition-all text-center ${isDirectTierMode ? 'cursor-default' : 'cursor-pointer'
            } ${step === 'details'
              ? 'bg-gradient-to-r from-rose-600 to-amber-600 text-white shadow-xs'
              : 'text-stone-400 bg-stone-100 hover:bg-stone-200/60'
            }`}
        >
          {isDirectTierMode ? '1. Couple Details' : '2. Couple Details'}
        </button>
        <div className="px-3 py-2 rounded-xl text-stone-400 bg-stone-100 text-center select-none">
          {isDirectTierMode ? '2. Instant Pass' : '3. Instant Pass'}
        </div>
      </div>

      {/* Team 100 Ambassador Personalized Welcome Banner */}
      {ambassadorInfo && (
        <div className="p-4 bg-gradient-to-r from-amber-500/10 via-rose-500/10 to-amber-500/5 border border-amber-300 rounded-2xl flex items-center justify-between gap-3 shadow-xs animate-fadeIn">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-[#D4AF37] text-black font-black flex items-center justify-center shadow-sm shrink-0">
              <StarIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-900 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-full inline-block">
                  Special Ambassador Invitation
                </span>
              </div>
              <p className="text-sm font-extrabold text-stone-900 mt-0.5">
                તમને <span className="text-rose-700 underline font-black">{ambassadorInfo.name}</span> તરફથી વિશેષ આમંત્રણ મળ્યું છે!
              </p>
              <p className="text-[11px] text-stone-600 font-medium">
                અધિકૃત ટીમ 100 એમ્બેસેડર રેફરલ દ્વારા સીધું રજીસ્ટ્રેશન
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Tracking Link Partner Personalized Welcome Banner */}
      {trackingLinkInfo && (
        <div className="p-4 bg-gradient-to-r from-rose-500/10 via-amber-500/10 to-rose-500/5 border border-rose-300 rounded-2xl flex items-center justify-between gap-3 shadow-xs animate-fadeIn">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-600 to-amber-600 text-white font-black flex items-center justify-center shadow-sm shrink-0">
              <LinkIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-rose-900 bg-rose-100 border border-rose-300 px-2 py-0.5 rounded-full inline-block">
                  Special Campaign Partner Link
                </span>
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded-full">
                  Razorpay Online
                </span>
              </div>
              <p className="text-sm font-extrabold text-stone-900 mt-0.5">
                તમને <span className="text-rose-700 underline font-black">{trackingLinkInfo.name}</span> તરફથી વિશેષ ઓનલાઇન આમંત્રણ મળ્યું છે!
              </p>
              <p className="text-[11px] text-stone-600 font-medium">
                {trackingLinkInfo.allowedTiers && trackingLinkInfo.allowedTiers.length > 1
                  ? 'અધિકૃત પાર્ટનર લિંક દ્વારા તમારા મનપસંદ પાસ પસંદ કરીને ઓનલાઇન રજીસ્ટ્રેશન કન્ફર્મ કરો.'
                  : `અધિકૃત ટ્રેકિંગ લિંક દ્વારા ${trackingLinkInfo.targetZoneName || 'હાર્ટબીટ પાસ'} (₹${trackingLinkInfo.targetPrice || 999}) ઓનલાઇન કન્ફર્મ કરો.`}
              </p>
            </div>
          </div>
        </div>
      )}

      {isClosed ? (
        <div className="p-8 bg-stone-50 border border-stone-200 rounded-3xl text-center space-y-4 max-w-xl mx-auto shadow-sm">
          <div className="w-14 h-14 rounded-full bg-stone-200 text-stone-700 flex items-center justify-center mx-auto font-black">
            {isCompleted ? <BuildingIcon className="w-6 h-6" /> : <LockIcon className="w-6 h-6" />}
          </div>
          <h3 className="text-lg font-black text-stone-900">
            {isCompleted
              ? 'Event Concluded / કાર્યક્રમ સંપન્ન થયો'
              : (ambassadorInfo ? 'Ambassador Pass Quota Full / Housefull' : 'Registration Closed / Housefull')}
          </h3>
          <p className="text-xs sm:text-sm text-stone-600 leading-relaxed font-medium">
            {isCompleted
              ? 'આ મેગા સેમિનાર સફળતાપૂર્વક સંપન્ન થઈ ગયેલ છે અને નવા રજીસ્ટ્રેશન બંધ કરવામાં આવ્યા છે. આગામી સેમિનારમાં ભાગ લેવા માટે કૃપા કરીને નીચે આપેલ બટન પર ક્લિક કરો. (This seminar has successfully concluded. Public registrations are closed. Explore our upcoming seminars in Jamnagar and other cities).'
              : (ambassadorInfo
                ? `આ એમ્બેસેડર (${ambassadorInfo.name}) માટે ફાળવેલ તમામ બેઠકો પૂર્ણ (Housefull) થઈ ગઈ છે. કૃપા કરીને એમ્બેસેડર અથવા આયોજકનો સંપર્ક કરો.`
                : 'Online registrations for this seminar are currently full. Please explore other upcoming dates on our homepage.')}
          </p>
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/links"
              className="w-full sm:w-auto px-6 py-3 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white text-xs font-bold rounded-2xl transition-all shadow-md shadow-rose-600/20"
            >
              આગામી સેમિનાર જુઓ (View Upcoming Events) &rarr;
            </Link>
            <Link
              href="/"
              className="w-full sm:w-auto px-5 py-3 bg-white border border-stone-300 hover:bg-stone-100 text-stone-700 text-xs font-bold rounded-2xl transition-all"
            >
              મુખ્ય પેજ (Home)
            </Link>
          </div>
        </div>
      ) : step === 'tier' ? (
        /* ================================================================== */
        /* STEP 1: TIER SELECTION (All Deliverables Visible, Record Seal)     */
        /* ================================================================== */
        <div className="space-y-6">
          {/* Header & World Record Official Attempt Banner */}
          <div className="space-y-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] uppercase tracking-wider font-extrabold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-full">
                  1 Pass = 1 Couple (2 Persons)
                </span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-stone-900 tracking-tight">
                Choose Your Couple Pass Tier
              </h2>
              <p className="text-xs sm:text-sm text-stone-600 mt-1 font-medium">
                Select your preferred seating tier. Every pass admits both husband &amp; wife.
              </p>
            </div>

            {/* Official World Record Attempt Hero Seal Banner */}
            {(isRecordAttempt || isGuinnessAttempt) && (
              <div className="p-4 sm:p-5 bg-gradient-to-br from-rose-50/40 via-white to-amber-50/40 border-2 border-rose-200/80 rounded-2xl flex flex-col sm:flex-row items-center sm:items-start gap-4 shadow-sm">
                <div className="flex-shrink-0">
                  {customLogoUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={customLogoUrl}
                      alt={recordTitle || "Official World Record Attempt"}
                      className="w-20 h-20 sm:w-24 sm:h-24 object-contain drop-shadow-md"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                  ) : (
                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-amber-100/90 border border-amber-300 p-2.5 sm:p-3 flex items-center justify-center">
                      <WorldRecordSealIcon className="w-full h-full text-amber-600 drop-shadow-sm" />
                    </div>
                  )}
                </div>
                <div className="flex-1 text-center sm:text-left min-w-0 space-y-1">
                  <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
                    <span className="text-xs font-black tracking-wider uppercase text-rose-800 bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-md">
                      {recordTitle || 'Official World Record Attempt'}
                    </span>
                    <span className="text-xs font-bold text-amber-900 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-md shadow-2xs">
                      Couples Only Pass
                    </span>
                  </div>
                  <h3 className="text-base sm:text-lg font-black text-stone-900">
                    Surat 2026 World Record Couple Seminar
                  </h3>
                  <p className="text-xs text-stone-600 leading-relaxed font-medium">
                    Official record verification and mass couple milestone. Admitted couples receive official pass verification, commemorative seminar kit, and designated stadium entry.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Interactive Indoor Stadium Map (Pandit Dindayal Upadhyay Indoor Stadium, Athwalines, Surat) */}
          {hasZones && displayZones && displayZones.length > 1 && (
            <IndoorStadiumMap
              zones={displayZones}
              selectedZoneId={selectedZoneId}
              onSelectZone={(zoneId) => setSelectedZoneId?.(zoneId)}
              isAmbassador={Boolean(ambassadorInfo || trackingLinkInfo)}
            />
          )}

          {/* Seating Tiers Grid - Render displayZones */}
          {hasZones && displayZones && displayZones.length > 0 && (
            <div className={`grid gap-5 items-stretch ${displayZones.length === 1 ? 'grid-cols-1 max-w-xl mx-auto' : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'}`}>
              {displayZones.map((zone) => {
                const isSelected = selectedZoneId === zone.id || (zone.id === 'zone-heartbeat' && selectedZoneId?.startsWith('zone-heartbeat'));
                const isHeartbeatZone = Boolean(isMegaEvent && (zone.id === 'zone-heartbeat' || zone.id.includes('heartbeat') || zone.price === 999));
                const isWarmHugZone = Boolean(isMegaEvent && (zone.id === 'zone-warm-hug' || zone.id.includes('warm-hug') || zone.price === 1499));
                const isYarituAmbassador = Boolean(
                  ambassadorInfo?.referralCode === 'YARITU' ||
                  (ambassadorInfo as any)?.code === 'YARITU' ||
                  trackingLinkInfo?.code === 'YARITU' ||
                  (typeof window !== 'undefined' && ['YARITU', 'YARRITU', 'GJ05', 'GJ-05'].includes((new URLSearchParams(window.location.search).get('ref') || '').toUpperCase()))
                );
                // On Mega Event: Warm Hug is strictly housefull for everyone; Heartbeat is housefull for everyone except YARITU
                const isTierPolicyLocked = isWarmHugZone || (isHeartbeatZone && !isYarituAmbassador);
                const isFull = isTierPolicyLocked || Boolean(zone.capacity && (zone.bookedCouples || 0) >= zone.capacity) || (zone as any).status === 'housefull';

                const handleTierClick = () => {
                  if (isFull) return;
                  setSelectedZoneId?.(zone.id);
                };

                return (
                  <div
                    key={zone.id}
                    onClick={handleTierClick}
                    className={`p-5 rounded-2xl border-2 transition-all cursor-pointer h-full flex flex-col justify-between ${isFull
                        ? 'bg-stone-100 border-stone-200 opacity-60 cursor-not-allowed'
                        : isSelected
                          ? 'bg-white border-rose-600 ring-4 ring-rose-600/10 shadow-lg'
                          : 'bg-white border-stone-200 hover:border-rose-400 hover:shadow-md'
                      }`}
                  >
                    <div>
                      {/* Top Header Row */}
                      <div className="flex items-start justify-between gap-3 pb-3 border-b border-stone-100">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all ${isSelected ? 'border-rose-600 bg-rose-600' : 'border-stone-300 bg-white'
                                }`}
                            >
                              {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                            </span>
                            <h3 className="text-lg font-black text-stone-900 tracking-tight">
                              {zone.name}
                            </h3>
                          </div>
                          {zone.subtitle && (
                            <div className="pl-7">
                              <span className="text-[11px] font-bold text-rose-700 tracking-tight block">
                                {zone.subtitle}
                              </span>
                            </div>
                          )}
                          {zone.badge && (
                            <div className="pl-7 mt-0.5">
                              <span className="text-[10px] font-bold text-amber-900 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                                {zone.badge}
                              </span>
                            </div>
                          )}
                          {(isTierPolicyLocked || isFull) && (
                            <div className="pl-7 mt-1">
                              <span className="text-[10px] font-extrabold text-rose-800 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md inline-flex items-center gap-1">
                                <LockIcon className="w-3 h-3 shrink-0" />
                                <span>Housefull / Sold Out</span>
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="text-right flex-shrink-0">
                          <span className="text-xl sm:text-2xl font-black text-stone-900 tracking-tight">
                            ₹{zone.price.toLocaleString('en-IN')}
                          </span>
                          <span className="text-[10px] text-stone-500 font-bold block uppercase tracking-wider">
                            Couple Pass
                          </span>
                        </div>
                      </div>

                      {/* Description */}
                      {zone.description && (
                        <p className="text-xs text-stone-600 mt-3 font-medium leading-relaxed">
                          {zone.description}
                        </p>
                      )}

                      {/* ALL DELIVERABLES OPEN & FULLY VISIBLE (NO ACCORDION) */}
                      {zone.amenities && zone.amenities.length > 0 && (
                        <div className="mt-4 pt-3 border-t border-stone-100">
                          <p className="text-[10px] uppercase tracking-wider font-black text-stone-500 mb-2.5 flex items-center gap-1.5">
                            <SparklesIcon className="w-3.5 h-3.5 text-amber-500" />
                            <span>All Deliverables Included ({zone.amenities.length} Items):</span>
                          </p>
                          <div className="space-y-2 text-xs text-stone-700">
                            {zone.amenities.map((item, idx) => (
                              <div key={idx} className="flex items-start gap-2">
                                <CheckBadge className="w-4 h-4 text-rose-600 mt-0.5" />
                                <span className={`leading-snug ${/interaction|photo with mv|frame|planner|candle|gift|chalisa|book|rose/i.test(item) ? 'font-bold text-stone-900' : 'font-medium'}`}>
                                  {item}
                                </span>
                              </div>
                            ))}
                          </div>

                          {/* Heartbeat Candle Exclusion Notice */}
                          {(zone.id.includes('heartbeat') || zone.name.toLowerCase().includes('heartbeat')) && (
                            <div className="mt-3 p-2.5 bg-amber-50/90 border border-amber-200/80 rounded-xl text-[11px] font-semibold text-amber-900 leading-snug flex items-start gap-1.5">
                              <span className="text-amber-600 font-bold">&bull;</span>
                              <span>MV Signature Love Candle is not included in this tier.</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Bottom Card Select CTA */}
                    <div className="mt-5 pt-3 border-t border-stone-100">
                      <button
                        type="button"
                        disabled={isFull}
                        onClick={handleTierClick}
                        className={`w-full py-2.5 min-h-[42px] rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center ${isFull
                            ? 'bg-stone-200 text-stone-400 cursor-not-allowed border border-stone-300'
                            : isSelected
                              ? 'bg-gradient-to-r from-rose-600 to-amber-600 text-white shadow-xs cursor-pointer'
                              : 'bg-stone-100 text-stone-700 hover:bg-stone-200 cursor-pointer'
                          }`}
                      >
                        {isTierPolicyLocked || isFull
                          ? (
                            <span className="inline-flex items-center gap-1.5">
                              <LockIcon className="w-3.5 h-3.5" />
                              <span>Housefull / Sold Out</span>
                            </span>
                          )
                          : isSelected
                            ? '✓ Selected Tier'
                            : 'Select This Tier'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Primary Step 1 Continuation Bar (Sticky Desktop & Mobile) */}
          <div className="pt-2 sticky bottom-2.5 sm:bottom-4 z-30">
            <div className="bg-white/95 sm:bg-gradient-to-r sm:from-rose-50/95 sm:via-white/95 sm:to-amber-50/90 backdrop-blur-xl border-2 border-rose-300/90 rounded-2xl p-2.5 sm:p-4 shadow-2xl shadow-rose-950/15 flex items-center justify-between gap-2.5 sm:gap-4">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-r from-rose-600 to-amber-600 text-white flex items-center justify-center font-bold text-xs uppercase shadow-md shadow-rose-600/20 flex-shrink-0">
                  <TicketIcon className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-rose-700 bg-rose-50 border border-rose-200 px-1.5 sm:px-2 py-0.5 rounded-full">
                      Selected Pass
                    </span>
                    <span className="text-[9px] sm:text-[10px] font-bold text-amber-900 bg-amber-50 border border-amber-200 px-1.5 sm:px-2 py-0.5 rounded-md hidden xs:inline-block">
                      2 Attendees
                    </span>
                  </div>
                  <div className="flex items-baseline gap-1.5 truncate">
                    <span className="text-base sm:text-lg font-black text-rose-600">
                      ₹{effectiveTierPrice.toLocaleString('en-IN')}
                    </span>
                    <span className="text-xs sm:text-base font-black text-stone-900 truncate">
                      {effectiveTierName}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex-shrink-0">
                <button
                  type="button"
                  onClick={goToDetails}
                  disabled={!selectedZoneObj}
                  className="px-4 sm:px-8 py-3 sm:py-3.5 min-h-[44px] bg-gradient-to-r from-rose-600 via-rose-500 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white font-extrabold text-xs sm:text-sm tracking-wide uppercase rounded-xl transition-all shadow-lg shadow-rose-600/25 flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span className="hidden sm:inline">Continue to Couple Details</span>
                  <span className="sm:hidden inline">Continue</span>
                  <span>&rarr;</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ================================================================== */
        /* STEP 2: ATTENDEE & COUPLE DETAILS (Clean, Focused, Rock-Solid)      */
        /* ================================================================== */
        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          {/* Prominent Error Alert Banner (Top) */}
          {errorMessage && (
            <div className="p-4 bg-red-50 border-2 border-red-300 text-red-900 text-xs sm:text-sm font-bold rounded-2xl flex items-start gap-3 shadow-xs">
              <AlertTriangleIcon className="w-5 h-5 flex-shrink-0 text-red-600 mt-0.5" />
              <div className="flex-1 leading-snug">{errorMessage}</div>
            </div>
          )}

          {/* Selected Tier Summary Banner with Instant Change Tier Option (Mobile Optimized) */}
          <div className="p-3 sm:p-5 bg-gradient-to-r from-rose-50/90 via-white to-amber-50/70 border-2 border-rose-300/90 rounded-2xl flex items-center justify-between gap-2.5 sm:gap-4 shadow-sm">
            <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0 flex-1">
              <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl bg-gradient-to-r from-rose-600 to-amber-600 text-white flex items-center justify-center font-black text-xs uppercase flex-shrink-0 shadow-md shadow-rose-600/20">
                <TicketIcon className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 mb-0.5">
                  <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-rose-700 bg-rose-50 border border-rose-200 px-1.5 sm:px-2 py-0.5 rounded-full">
                    Selected Couple Pass
                  </span>
                  {(isRecordAttempt || isGuinnessAttempt) && (
                    <span className="text-[9px] sm:text-[10px] font-bold text-amber-900 bg-amber-50 border border-amber-300 px-1.5 sm:px-2 py-0.5 rounded-md flex items-center gap-1">
                      <WorldRecordSealIcon className="w-2.5 h-2.5 flex-shrink-0" size={10} />
                      <span>Record Attempt</span>
                    </span>
                  )}
                  <span className="text-[9px] sm:text-[10px] font-bold text-amber-900 bg-amber-50 border border-amber-200 px-1.5 sm:px-2 py-0.5 rounded-md hidden xs:inline-block">
                    2 Attendees
                  </span>
                </div>
                <div className="flex items-baseline gap-1.5 sm:gap-2.5 truncate">
                  <span className="text-base sm:text-xl font-black text-stone-900 uppercase tracking-tight truncate">
                    {effectiveTierName}
                  </span>
                  <span className="text-sm sm:text-lg font-black text-rose-600 flex items-baseline gap-1.5">
                    <span>₹{effectiveTierPrice.toLocaleString('en-IN')}</span>
                    {discountAmount > 0 && (
                      <span className="text-xs text-stone-400 line-through font-normal">
                        ₹{baseTierPrice.toLocaleString('en-IN')}
                      </span>
                    )}
                  </span>
                </div>
              </div>
            </div>

            {!isDirectTierMode ? (
              <button
                type="button"
                onClick={goToTier}
                className="text-xs font-extrabold text-rose-700 hover:text-white bg-white hover:bg-rose-600 border border-rose-300 hover:border-rose-600 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl transition-all shadow-xs cursor-pointer flex-shrink-0 whitespace-nowrap active:scale-95 min-h-[38px] flex items-center justify-center"
              >
                Change Tier ▾
              </button>
            ) : (
              <div className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold flex items-center gap-1.5 flex-shrink-0">
                <LockIcon className="w-3.5 h-3.5 shrink-0" />
                <span>Tier Locked</span>
              </div>
            )}
          </div>

          {/* Desktop Two-Column Side-by-Side: Partner 1 & Partner 2 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Partner 1: Husband */}
            <div className="p-5 bg-[#FAF9F6] border border-stone-200 rounded-2xl space-y-4 shadow-xs">
              <div className="pb-2 border-b border-stone-200 flex items-center justify-between">
                <h3 className="text-xs font-black text-stone-900 uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-rose-600" />
                  Partner 1: Husband (પતિ)
                </h3>
                <span className="text-[10px] font-bold text-stone-500 uppercase">Required</span>
              </div>

              <div>
                <label className="text-xs font-bold text-stone-700 block mb-1">
                  Husband&apos;s Name (પતિનું નામ) *
                </label>
                <FastBufferedInput
                  type="text"
                  value={husbandName}
                  onCommit={setHusbandName}
                  placeholder="e.g. Ramesh Patel"
                  className="w-full bg-white border border-stone-300 focus:border-rose-600 focus:ring-2 focus:ring-rose-500/20 rounded-xl px-3.5 py-2.5 text-sm sm:text-base text-stone-900 outline-none transition-all min-h-[44px]"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-stone-700 block mb-1">
                  Husband&apos;s 10-Digit Mobile Number (પતિનો મોબાઇલ નંબર)
                </label>
                <FastBufferedInput
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={10}
                  value={husbandMobile}
                  onCommit={setHusbandMobile}
                  formatter={cleanPhoneInput}
                  placeholder="e.g. 9825100000"
                  className="w-full bg-white border border-stone-300 focus:border-rose-600 focus:ring-2 focus:ring-rose-500/20 rounded-xl px-3.5 py-2.5 text-sm sm:text-base text-stone-900 outline-none transition-all min-h-[44px]"
                />
                <span className="text-[10px] text-stone-500 mt-1 block">Valid 10-digit Indian mobile number</span>
              </div>

              <div>
                <label className="text-xs font-bold text-stone-700 flex items-center justify-between mb-1">
                  <span>Husband&apos;s Email Address (પતિનું ઈમેલ)</span>
                  <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${wifeEmail.trim()
                      ? 'text-stone-500 bg-stone-100 border-stone-200'
                      : 'text-amber-800 bg-amber-50 border-amber-200'
                    }`}>
                    {wifeEmail.trim() ? 'Optional (વૈકલ્પિક)' : 'Any 1 Email Required *'}
                  </span>
                </label>
                <FastBufferedInput
                  type="email"
                  value={husbandEmail}
                  onCommit={setHusbandEmail}
                  placeholder="e.g. ramesh@example.com"
                  className="w-full bg-white border border-stone-300 focus:border-rose-600 focus:ring-2 focus:ring-rose-500/20 rounded-xl px-3.5 py-2.5 text-sm sm:text-base text-stone-900 outline-none transition-all min-h-[44px]"
                />
                <span className="text-[10px] text-stone-500 mt-1 block">
                  {wifeEmail.trim()
                    ? 'Optional since wife\'s email is provided (પત્નીનું ઈમેલ આપેલું હોવાથી વૈકલ્પિક છે)'
                    : 'Husband or wife email required (પતિ અથવા પત્નીમાંથી કોઈ પણ એક ઈમેલ જરૂરી છે)'}
                </span>
              </div>
            </div>

            {/* Partner 2: Wife */}
            <div className="p-4 sm:p-5 bg-[#FAF9F6] border border-stone-200 rounded-2xl space-y-4 shadow-xs">
              <div className="pb-2 border-b border-stone-200 flex items-center justify-between">
                <h3 className="text-xs font-black text-stone-900 uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-rose-600" />
                  Partner 2: Wife (પત્ની)
                </h3>
                <span className="text-[10px] font-bold text-stone-500 uppercase">Required</span>
              </div>

              <div>
                <label className="text-xs font-bold text-stone-700 block mb-1">
                  Wife&apos;s Name (પત્નીનું નામ) *
                </label>
                <FastBufferedInput
                  type="text"
                  value={wifeName}
                  onCommit={setWifeName}
                  placeholder="e.g. Geeta Patel"
                  className="w-full bg-white border border-stone-300 focus:border-rose-600 focus:ring-2 focus:ring-rose-500/20 rounded-xl px-3.5 py-2.5 text-sm sm:text-base text-stone-900 outline-none transition-all min-h-[44px]"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-stone-700 block mb-1">
                  Wife&apos;s 10-Digit Mobile Number (પત્નીનો મોબાઇલ નંબર)
                </label>
                <FastBufferedInput
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={10}
                  value={wifeMobile}
                  onCommit={setWifeMobile}
                  formatter={cleanPhoneInput}
                  placeholder="e.g. 9825100001"
                  className="w-full bg-white border border-stone-300 focus:border-rose-600 focus:ring-2 focus:ring-rose-500/20 rounded-xl px-3.5 py-2.5 text-sm sm:text-base text-stone-900 outline-none transition-all min-h-[44px]"
                />
                <span className="text-[10px] text-stone-500 mt-1 block">Valid 10-digit Indian mobile number</span>
              </div>

              <div>
                <label className="text-xs font-bold text-stone-700 flex items-center justify-between mb-1">
                  <span>Wife&apos;s Email Address (પત્નીનું ઈમેલ)</span>
                  <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${husbandEmail.trim()
                      ? 'text-stone-500 bg-stone-100 border-stone-200'
                      : 'text-amber-800 bg-amber-50 border-amber-200'
                    }`}>
                    {husbandEmail.trim() ? 'Optional (વૈકલ્પિક)' : 'Any 1 Email Required *'}
                  </span>
                </label>
                <FastBufferedInput
                  type="email"
                  value={wifeEmail}
                  onCommit={setWifeEmail}
                  placeholder="e.g. geeta@example.com"
                  className="w-full bg-white border border-stone-300 focus:border-rose-600 focus:ring-2 focus:ring-rose-500/20 rounded-xl px-3.5 py-2.5 text-sm sm:text-base text-stone-900 outline-none transition-all min-h-[44px]"
                />
                <span className="text-[10px] text-stone-500 mt-1 block">
                  {husbandEmail.trim()
                    ? 'Optional since husband\'s email is provided (પતિનું ઈમેલ આપેલું હોવાથી વૈકલ્પિક છે)'
                    : 'Husband or wife email required (પતિ અથવા પત્નીમાંથી કોઈ પણ એક ઈમેલ જરૂરી છે)'}
                </span>
              </div>
            </div>
          </div>

          {/* Couple Details & Primary WhatsApp Selector */}
          <div className="p-4 sm:p-5 bg-[#FAF9F6] border border-stone-200 rounded-2xl space-y-4 shadow-xs">
            <div className="pb-2 border-b border-stone-200 flex items-center justify-between">
              <h3 className="text-xs font-black text-stone-900 uppercase tracking-wider flex items-center gap-1.5">
                <TicketIcon className="w-4 h-4 text-rose-600" />
                Couple Details &amp; Pass Delivery
              </h3>
              <span className="text-[10px] font-bold text-stone-500 uppercase">Verification Info</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="text-xs font-bold text-stone-700 block mb-1">
                  Family Surname (અટક) *
                </label>
                <FastBufferedInput
                  type="text"
                  value={surname}
                  onCommit={setSurname}
                  placeholder="e.g. Patel"
                  className="w-full bg-white border border-stone-300 focus:border-rose-600 focus:ring-2 focus:ring-rose-500/20 rounded-xl px-3.5 py-2.5 text-sm sm:text-base text-stone-900 outline-none transition-all min-h-[44px]"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-stone-700 block mb-1">
                  Anniversary Date (લગ્ન તારીખ) *
                </label>
                <input
                  type="date"
                  max="2035-12-31"
                  value={anniversaryDate}
                  onChange={(e) => setAnniversaryDate(e.target.value)}
                  className="w-full bg-white border border-stone-300 focus:border-rose-600 focus:ring-2 focus:ring-rose-500/20 rounded-xl px-3.5 py-2.5 text-sm sm:text-base text-stone-900 outline-none transition-all min-h-[44px]"
                />
                <span className="text-[10px] text-stone-400 font-mono mt-0.5 block">dd-mm-yyyy</span>
              </div>

              <div>
                <label className="text-xs font-bold text-stone-700 block mb-1">
                  Primary WhatsApp Pass Delivery *
                </label>
                <div className="grid grid-cols-2 gap-2 mt-1">
                  <button
                    type="button"
                    onClick={() => setPrimaryContact('husband')}
                    className={`py-2 px-3 rounded-xl text-xs font-extrabold border transition-all cursor-pointer min-h-[42px] flex items-center justify-center ${primaryContact === 'husband'
                        ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                        : 'bg-white text-stone-700 border-stone-300 hover:border-stone-400'
                      }`}
                  >
                    Husband
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrimaryContact('wife')}
                    className={`py-2 px-3 rounded-xl text-xs font-extrabold border transition-all cursor-pointer min-h-[42px] flex items-center justify-center ${primaryContact === 'wife'
                        ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                        : 'bg-white text-stone-700 border-stone-300 hover:border-stone-400'
                      }`}
                  >
                    Wife
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Couple Photo Upload Section (Frictionless / Optional at Checkout) */}
          <div className="p-5 bg-[#FAF9F6] border border-stone-200 rounded-2xl space-y-3 shadow-xs">
            <div className="flex items-center justify-between pb-2 border-b border-stone-200">
              <label className="text-xs font-black text-stone-900 uppercase tracking-wider flex items-center gap-1.5">
                <CameraIcon className="w-4 h-4 text-rose-600" />
                Couple Photo (કપલ ફોટો)
              </label>
              <span className="text-[10px] text-stone-500 font-semibold bg-stone-100 px-2 py-0.5 rounded">
                Optional at Checkout
              </span>
            </div>

            <div className="flex items-center gap-3.5 sm:gap-4 pt-1">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="w-18 h-18 sm:w-24 sm:h-24 rounded-2xl border-2 border-dashed border-stone-300 hover:border-rose-500 bg-white flex flex-col items-center justify-center cursor-pointer transition-all overflow-hidden flex-shrink-0 shadow-xs group"
              >
                {couplePhotoPreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={couplePhotoPreview}
                    alt="Couple Preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-stone-400 group-hover:text-rose-600">
                    <CameraIcon className="w-5 h-5 sm:w-6 sm:h-6 mb-0.5" />
                    <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider">Upload</span>
                  </div>
                )}
              </div>

              <div className="space-y-1 text-left flex-grow min-w-0">
                <p className="text-xs sm:text-sm text-stone-800 font-bold truncate">
                  {couplePhotoPreview ? '✓ Photo selected successfully' : 'Upload a portrait photo of couple.'}
                </p>
                <p className="text-[10px] sm:text-[11px] text-stone-500 font-medium leading-relaxed line-clamp-2">
                  Printed on your digital pass &amp; verified at stadium check-in. Can be updated anytime.
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-[11px] sm:text-xs font-black text-rose-600 hover:underline inline-block pt-0.5 cursor-pointer"
                >
                  {couplePhotoPreview ? 'Change Photo' : 'Select Photo from Device'}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
              </div>
            </div>
          </div>

          {/* WhatsApp Confirmation Opt-in */}
          <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-xl flex items-start gap-3">
            <input
              type="checkbox"
              id="whatsappOptIn"
              checked={whatsappOptIn}
              onChange={(e) => setWhatsappOptIn(e.target.checked)}
              className="mt-1 w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-stone-300 cursor-pointer"
            />
            <label htmlFor="whatsappOptIn" className="text-xs text-stone-800 font-medium cursor-pointer leading-tight">
              <span className="font-black text-stone-900 block mb-0.5">
                Receive digital pass and venue directions on WhatsApp
              </span>
              Official digital QR pass and venue directions will be dispatched instantly to the selected primary number.
            </label>
          </div>



          {/* Prominent Error Alert Banner (Bottom - directly above Pay button) */}
          {errorMessage && (
            <div className="p-4 bg-red-50 border-2 border-red-300 text-red-900 text-xs sm:text-sm font-bold rounded-2xl flex items-start gap-3 shadow-xs">
              <AlertTriangleIcon className="w-5 h-5 flex-shrink-0 text-red-600 mt-0.5" />
              <div className="flex-1 leading-snug">{errorMessage}</div>
            </div>
          )}

          {/* Action Buttons: Proceed to Payment & Back to Tier */}
          <div className="space-y-3 pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-4 bg-gradient-to-r from-rose-600 via-rose-500 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white font-extrabold text-sm sm:text-base tracking-wide uppercase rounded-2xl transition-all shadow-xl shadow-rose-600/25 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {submitting ? (
                <span className="flex items-center gap-2">
                  <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  {ambassadorInfo ? 'Confirming Registration & Allocating Pass...' : 'Opening Razorpay Gateway...'}
                </span>
              ) : isEarlyReg ? (
                <span>Complete Early Registration &rarr;</span>
              ) : trackingLinkInfo ? (
                <span>Pay ₹{effectiveTierPrice.toLocaleString('en-IN')} via Razorpay &bull; Confirm Couple Pass &rarr;</span>
              ) : (ambassadorInfo) ? (
                <span>Confirm Couple Pass (Cash Quota) &rarr;</span>
              ) : (
                <span>Pay ₹{effectiveTierPrice.toLocaleString('en-IN')} via Razorpay &bull; Confirm Couple Pass &rarr;</span>
              )}
            </button>

            {!isDirectTierMode && (
              <button
                type="button"
                onClick={goToTier}
                className="w-full py-2.5 text-xs font-bold text-stone-600 hover:text-stone-900 transition-colors text-center cursor-pointer"
              >
                &larr; Back to Tier Selection
              </button>
            )}
          </div>

          {/* Trust Strip */}
          <div className="flex items-center justify-center gap-4 sm:gap-6 pt-1 text-[11px] text-stone-500 font-bold flex-wrap">
            <span className="flex items-center gap-1.5">
              <ShieldCheckIcon className="w-4 h-4 text-emerald-600" />
              100% Encrypted &amp; Secure
            </span>
            <span>&bull;</span>
            <span>{ambassadorInfo ? 'Team 100 Authorized Cash Quota' : 'Official Razorpay Gateway'}</span>
            <span>&bull;</span>
            <span>Instant Digital Pass</span>
          </div>
        </form>
      )}
    </div>
  );
}

// ============================================================================
// 2. CLASSIC REGISTRATION FORM (For all 19+ Bhavnagar & older production events)
// ============================================================================
function ClassicRegistrationForm(props: RegistrationFormProps) {
  const {
    isClosed,
    isCompleted,
    isEarlyReg,
    price,
    submitting,
    errorMessage,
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
    couplePhotoPreview,
    handlePhotoChange,
    fileInputRef,
    handleSubmit,
    hasZones,
    zones,
    selectedZoneId,
    setSelectedZoneId,
    promoCode,
    setPromoCode,
    appliedPromo,
    discountAmount = 0,
    isVerifyingPromo,
    validateAndApply,
    removePromoCode,
    ambassadorInfo,
    referralCode
  } = props;

  const isMultiTier = Boolean(hasZones && zones && zones.length > 0);
  const [step, setStep] = useState<'details' | 'tier'>('details');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (isMultiTier && !selectedZoneId && zones && zones.length > 0 && setSelectedZoneId) {
      setSelectedZoneId(zones[0].id);
    }
  }, [isMultiTier, selectedZoneId, zones, setSelectedZoneId]);

  const selectedZoneObj = useMemo(() => {
    if (!isMultiTier || !zones || zones.length === 0) return null;
    return zones.find(z => z.id === selectedZoneId) || zones[0];
  }, [isMultiTier, zones, selectedZoneId]);

  const activePrice = selectedZoneObj ? selectedZoneObj.price : price;
  const effectivePrice = Math.max(0, activePrice - (discountAmount || 0));

  const handleProceedToTier = () => {
    setLocalError(null);
    if (!husbandName.trim()) {
      setLocalError('કૃપા કરીને પતિનું નામ દાખલ કરો! (Husband name is required)');
      return;
    }
    if (!wifeName.trim()) {
      setLocalError('કૃપા કરીને પત્નીનું નામ દાખલ કરો! (Wife name is required)');
      return;
    }
    if (!surname.trim()) {
      setLocalError('કૃપા કરીને અટક દાખલ કરો! (Surname is required)');
      return;
    }
    const cleanPhone = (phoneNumber || '').replace(/\D/g, '').slice(-10);
    if (!cleanPhone || cleanPhone.length !== 10) {
      setLocalError('કૃપા કરીને સાચો 10-આંકડાનો મોબાઇલ નંબર દાખલ કરો! (Valid 10-digit mobile number required)');
      return;
    }

    // Background lead capture to MongoDB so inquiry appears in Admin Panel if user drops off at Step 2
    try {
      const fd = new FormData();
      fd.append('husbandName', husbandName.trim());
      fd.append('wifeName', wifeName.trim());
      fd.append('surname', surname.trim());
      fd.append('phoneNumber', cleanPhone);
      if (selectedZoneId || zones?.[0]?.id) {
        fd.append('zoneId', selectedZoneId || zones?.[0]?.id || '');
      }
      fd.append('whatsappOptIn', whatsappOptIn ? 'true' : 'false');
      fetch('/api/submit', { method: 'POST', body: fd }).catch(() => { });
    } catch (_) { }

    setStep('tier');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 120, behavior: 'smooth' });
    }
  };

  const isDirectTierMode = useMemo(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get('tier') || urlParams.get('ref') || urlParams.get('promo') || urlParams.get('referrer') || urlParams.get('referral')) {
        return true;
      }
    }
    return Boolean(referralCode || ambassadorInfo);
  }, [referralCode, ambassadorInfo]);

  return (
    <div className="lg:col-span-7 bg-white border border-stone-200/90 rounded-3xl p-6 md:p-8 shadow-xl space-y-6">
      {ambassadorInfo && (
        <div className="p-4 bg-gradient-to-r from-amber-500/10 via-rose-500/10 to-amber-500/5 border border-amber-300 rounded-2xl flex items-center gap-3 shadow-xs">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-[#D4AF37] text-black font-black flex items-center justify-center shadow-sm shrink-0">
            <StarIcon className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-900 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-full inline-block">
              Ambassador Invitation
            </span>
            <p className="text-sm font-extrabold text-stone-900 mt-0.5">
              તમને <span className="text-rose-700 underline font-black">{ambassadorInfo.name}</span> તરફથી આમંત્રણ મળ્યું છે!
            </p>
          </div>
        </div>
      )}
      <div>
        <h2 className="text-xl md:text-2xl font-extrabold text-stone-900">
          {isEarlyReg ? 'Early Registration' : 'Couple Seminar Registration'}
        </h2>
        <p className="text-xs text-stone-600 mt-1 font-medium">
          {isEarlyReg
            ? 'Fill in your details now. Payment link will be sent to your WhatsApp once online payment opens.'
            : 'Fill in your details to register and reserve your official couple pass.'}
        </p>
        <div className="mt-3 p-3 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-700 font-medium">
          You are registering for Ek Duje Ke Liye couple program conducted by Mr. Manish Vaghasiya.
        </div>
      </div>

      {isClosed ? (
        <div className="p-6 bg-stone-50 border border-stone-200 rounded-2xl text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-stone-200 text-stone-700 flex items-center justify-center mx-auto font-black">
            {isCompleted ? <BuildingIcon className="w-5 h-5" /> : <LockIcon className="w-5 h-5" />}
          </div>
          <h3 className="text-lg font-bold text-stone-900">
            {isCompleted ? 'Event Concluded / કાર્યક્રમ સંપન્ન થયો' : 'Registration Closed / Housefull'}
          </h3>
          <p className="text-xs text-stone-600 leading-relaxed font-medium">
            {isCompleted
              ? 'આ કાર્યક્રમ સફળતાપૂર્વક સંપન્ન થઈ ગયેલ છે અને રજીસ્ટ્રેશન બંધ છે (This event has concluded. Registrations are closed).'
              : 'Online registrations for this batch are currently full. Please explore other upcoming dates on our homepage.'}
          </p>
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/links"
              className="inline-block px-5 py-2.5 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white text-xs font-bold rounded-xl transition-all shadow-md shadow-rose-600/20"
            >
              આગામી સેમિનાર જુઓ (View Upcoming Events) &rarr;
            </Link>
            <Link href="/" className="inline-block px-4 py-2.5 bg-white border border-stone-300 text-xs font-bold text-stone-700 rounded-xl hover:bg-stone-50 transition-all">
              મુખ્ય પેજ (Home)
            </Link>
          </div>
        </div>
      ) : isMultiTier && step === 'details' ? (
        /* ================================================================== */
        /* STEP 1 (ZONED EVENT): COUPLE & ATTENDEE DETAILS                    */
        /* ================================================================== */
        <div className="space-y-5">
          {/* Progress Step Bar */}
          <div className="flex items-center justify-between gap-2 p-3 sm:p-4 bg-stone-50 border border-stone-200 rounded-2xl text-xs font-bold">
            <div className="flex items-center gap-1.5 text-rose-700 font-black">
              <span className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-black bg-rose-600 text-white shadow-xs">
                1
              </span>
              <span>Couple Details (વિગતો)</span>
            </div>

            <span className="text-stone-300">➔</span>

            <button
              type="button"
              onClick={handleProceedToTier}
              className="flex items-center gap-1.5 text-stone-400 hover:text-stone-700 transition-all cursor-pointer"
            >
              <span className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-black bg-stone-200 text-stone-500">
                2
              </span>
              <span>Seating Category (સીટ પસંદગી)</span>
            </button>
          </div>

          {(localError || errorMessage) && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs font-semibold">
              {localError || errorMessage}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
            <div>
              <label className="text-xs font-bold text-stone-700 block mb-1.5">
                Husband&apos;s Name (પતિનું નામ) *
              </label>
              <FastBufferedInput
                type="text"
                required
                value={husbandName}
                onCommit={setHusbandName}
                placeholder="e.g. Ramesh Patel"
                className="w-full bg-stone-50 border border-stone-300 focus:bg-white focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 rounded-xl px-4 py-3 text-base text-stone-900 outline-none transition-all"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-stone-700 block mb-1.5">
                Wife&apos;s Name (પત્નીનું નામ) *
              </label>
              <FastBufferedInput
                type="text"
                required
                value={wifeName}
                onCommit={setWifeName}
                placeholder="e.g. Geeta Patel"
                className="w-full bg-stone-50 border border-stone-300 focus:bg-white focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 rounded-xl px-4 py-3 text-base text-stone-900 outline-none transition-all"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
            <div>
              <label className="text-xs font-bold text-stone-700 block mb-1.5">
                Family Surname (અટક) *
              </label>
              <FastBufferedInput
                type="text"
                required
                value={surname}
                onCommit={setSurname}
                placeholder="e.g. Patel"
                className="w-full bg-stone-50 border border-stone-300 focus:bg-white focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 rounded-xl px-4 py-3 text-base text-stone-900 outline-none transition-all"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-stone-700 block mb-1.5">
                10-Digit Mobile Number (મોબાઇલ નંબર) *
              </label>
              <FastBufferedInput
                type="tel"
                inputMode="numeric"
                pattern="[0-9]*"
                required
                maxLength={10}
                value={phoneNumber}
                onCommit={setPhoneNumber}
                formatter={cleanPhoneInput}
                placeholder="e.g. 9825100000"
                className="w-full bg-stone-50 border border-stone-300 focus:bg-white focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 rounded-xl px-4 py-3 text-base text-stone-900 outline-none transition-all"
              />
            </div>
          </div>

          {/* Couple Photo Upload */}
          <div>
            <label className="text-xs font-bold text-stone-700 block mb-1.5">
              Couple Photo (કપલ ફોટો) *
            </label>
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-stone-300 hover:border-rose-400 rounded-2xl p-4 text-center cursor-pointer transition-all bg-stone-50 hover:bg-white flex flex-col items-center justify-center min-h-[120px]"
            >
              {couplePhotoPreview ? (
                <div className="flex items-center gap-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={couplePhotoPreview}
                    alt="Couple Preview"
                    className="w-20 h-20 object-cover rounded-xl border border-rose-300 shadow-md"
                  />
                  <div className="text-left">
                    <span className="text-xs font-bold text-rose-700 block">Photo Selected ✓</span>
                    <span className="text-[11px] text-stone-500 font-medium">Click here to change photo</span>
                  </div>
                </div>
              ) : (
                <div className="space-y-1">
                  <CameraIcon className="w-8 h-8 text-rose-500 mx-auto" />
                  <span className="text-xs font-bold text-stone-800 block">Click to select Couple Photo</span>
                  <span className="text-[11px] text-stone-500">JPG, PNG (Front facing couple photo)</span>
                </div>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="hidden"
              />
            </div>
          </div>

          <label className="flex items-start gap-3 p-3.5 bg-stone-50 border border-stone-200 rounded-2xl text-xs text-stone-700 cursor-pointer">
            <input
              type="checkbox"
              checked={whatsappOptIn}
              onChange={(e) => setWhatsappOptIn(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-stone-300 text-rose-600 focus:ring-rose-500"
            />
            <span className="leading-relaxed font-medium">
              I agree to receive registration, payment, digital pass and event-related updates on WhatsApp.
            </span>
          </label>

          <div className="pt-2 space-y-2">
            <button
              type="button"
              onClick={handleProceedToTier}
              className="w-full py-4 px-4 min-h-[50px] bg-gradient-to-r from-rose-600 via-rose-500 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white font-extrabold text-sm sm:text-base rounded-2xl transition-all shadow-xl shadow-rose-600/25 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] text-center"
            >
              <span>Continue to Select Seats (સીટ પસંદ કરવા આગળ વધો)</span>
              <span>&rarr;</span>
            </button>
            <p className="text-[11px] text-stone-500 text-center font-medium">
              Next step: Choose between Warm Hug (₹1,500) and Pure Love (₹3,000)
            </p>
          </div>
        </div>
      ) : isMultiTier && step === 'tier' ? (
        /* ================================================================== */
        /* STEP 2 (ZONED EVENT): CHOOSE CATEGORY & PROCEED TO PAYMENT          */
        /* ================================================================== */
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Progress Step Bar */}
          <div className="flex items-center justify-between gap-2 p-3 sm:p-4 bg-stone-50 border border-stone-200 rounded-2xl text-xs font-bold">
            <button
              type="button"
              onClick={() => setStep('details')}
              className="flex items-center gap-1.5 text-stone-600 hover:text-stone-900 transition-all cursor-pointer"
            >
              <span className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-black bg-emerald-600 text-white shadow-xs">
                ✓
              </span>
              <span>Couple Details (વિગતો)</span>
            </button>

            <span className="text-stone-300">➔</span>

            <div className="flex items-center gap-1.5 text-rose-700 font-black">
              <span className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-black bg-rose-600 text-white shadow-xs">
                2
              </span>
              <span>Seating Category (સીટ પસંદગી)</span>
            </div>
          </div>

          {errorMessage && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs font-semibold">
              {errorMessage}
            </div>
          )}

          {/* Registered Couple Details Summary Banner */}
          <div className="p-4 bg-gradient-to-r from-rose-50/90 via-white to-amber-50/70 border-2 border-rose-300/90 rounded-2xl flex items-center justify-between gap-3 shadow-xs">
            <div className="min-w-0 flex-1">
              <span className="text-[10px] font-black uppercase tracking-wider text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full inline-block mb-1">
                Registered Couple
              </span>
              <h3 className="text-base sm:text-lg font-black text-stone-900 truncate">
                {husbandName} &amp; {wifeName} {surname}
              </h3>
              <p className="text-xs text-stone-600 font-semibold mt-0.5 inline-flex items-center gap-1">
                <PhoneIcon className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                <span>{phoneNumber}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStep('details')}
              className="text-xs font-bold text-rose-700 hover:text-white bg-white hover:bg-rose-600 border border-rose-300 hover:border-rose-600 px-3.5 py-2 rounded-xl transition-all shadow-xs cursor-pointer flex-shrink-0"
            >
              ← Edit Details
            </button>
          </div>

          {/* Category Selection Header */}
          <div className="space-y-1">
            <h3 className="text-lg sm:text-xl font-extrabold text-stone-900 flex items-center gap-2">
              <TicketIcon className="w-5 h-5 text-rose-600 flex-shrink-0" />
              <span>Select Seating Category / બેઠક શ્રેણી પસંદ કરો</span>
            </h3>
            <p className="text-xs text-stone-600 font-medium">
              બંને શ્રેણીઓમાં ૧ પાસ પર ૧ કપલ (૨ વ્યક્તિ) પ્રવેશ મળશે.
            </p>
          </div>

          {/* Category Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {zones?.map((zone) => {
              const isSelected = selectedZoneId === zone.id || (zone.id === 'zone-warm-hug' && !selectedZoneId);
              const isPureLove = zone.id === 'zone-pure-love' || zone.name.toLowerCase().includes('pure') || zone.price === 3000;

              return (
                <div
                  key={zone.id}
                  onClick={() => setSelectedZoneId?.(zone.id)}
                  className={`p-5 rounded-2xl border-2 transition-all cursor-pointer relative flex flex-col justify-between ${isSelected
                      ? isPureLove
                        ? 'border-amber-500 bg-gradient-to-br from-amber-500/10 via-amber-50 to-rose-50/50 shadow-lg ring-2 ring-amber-400/30'
                        : 'border-rose-600 bg-rose-50/70 shadow-lg ring-2 ring-rose-500/20'
                      : 'border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50/50'
                    }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span className={`inline-flex items-center gap-1 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${isPureLove
                          ? 'bg-amber-100 text-amber-900 border border-amber-300'
                          : 'bg-rose-100 text-rose-800 border border-rose-200'
                        }`}>
                        {isPureLove ? <CrownIcon className="w-3 h-3" /> : <SparklesIcon className="w-3 h-3" />}
                        <span>{isPureLove ? 'Premium Couple Pass' : 'Classic Couple Pass'}</span>
                      </span>
                      <div className={`w-5 h-5 rounded-full border flex items-center justify-center text-xs font-black ${isSelected ? 'bg-rose-600 border-rose-600 text-white' : 'border-stone-300 text-transparent'
                        }`}>
                        ✓
                      </div>
                    </div>

                    <h4 className="text-lg font-black text-stone-900 flex items-center gap-1.5">
                      <span>{zone.name}</span>
                      <span className="text-xs font-bold text-stone-500">
                        ({isPureLove ? 'પ્યોર લવ' : 'વૉર્મ હગ'})
                      </span>
                    </h4>

                    <div className="mt-1.5 flex items-baseline gap-1.5">
                      <span className="text-2xl font-black text-rose-600">₹{zone.price.toLocaleString('en-IN')}</span>
                      <span className="text-xs text-stone-500 font-semibold">/ couple (1 કપલ)</span>
                    </div>

                    {/* Inclusions */}
                    <ul className="mt-3.5 space-y-2 text-xs text-stone-700 font-medium">
                      {isPureLove ? (
                        <>
                          <li className="flex items-start gap-1.5 font-bold text-amber-950">
                            <StarIcon className="w-3.5 h-3.5 text-amber-600 flex-shrink-0 mt-0.5" />
                            <span>Near-Stage Priority Seating (સ્ટેજની નજીક પ્રાયોરિટી બેઠક)</span>
                          </li>
                          <li className="text-[11px] text-amber-900 bg-amber-100/70 p-2 rounded-xl font-medium leading-relaxed border border-amber-300/80">
                            <strong>નાની નોંધ:</strong> બેઠક વ્યવસ્થા ૩જી હરોળથી શરૂ થશે (૧લી અને ૨જી રો માનવંતા અતિથિઓ/VVIPs માટે આરક્ષિત છે)
                          </li>
                          <li className="flex items-start gap-1.5">
                            <span className="text-rose-600 flex-shrink-0">✓</span>
                            <span>એક દૂજે કે લિયે પુસ્તક (Ek Duje Ke Liye Book)</span>
                          </li>
                          <li className="flex items-start gap-1.5">
                            <span className="text-rose-600 flex-shrink-0">✓</span>
                            <span>સંપૂર્ણ ગિફ્ટ કિટ (ગોલ્ડન રોઝ, વર્કબુક, હનુમાન ચાલીસા, પેન, બેગ, કાર્ડ્સ)</span>
                          </li>
                          <li className="flex items-start gap-1.5">
                            <span className="text-rose-600 flex-shrink-0">✓</span>
                            <span>ફાસ્ટ-ટ્રેક પ્રાયોરિટી પાસ &amp; એન્ટ્રી</span>
                          </li>
                        </>
                      ) : (
                        <>
                          <li className="flex items-start gap-1.5">
                            <span className="text-rose-600 flex-shrink-0">✓</span>
                            <span>જનરલ કપલ બેઠક વ્યવસ્થા (General Couple Seating)</span>
                          </li>
                          <li className="flex items-start gap-1.5">
                            <span className="text-rose-600 flex-shrink-0">✓</span>
                            <span>ગોલ્ડન રોઝ + રિલેશનશિપ વર્કબુક + હનુમાન ચાલીસા</span>
                          </li>
                          <li className="flex items-start gap-1.5">
                            <span className="text-rose-600 flex-shrink-0">✓</span>
                            <span>કપલ પેન + કપલ બેગ</span>
                          </li>
                          <li className="flex items-start gap-1.5">
                            <span className="text-rose-600 flex-shrink-0">✓</span>
                            <span>પ્રોમિસ કાર્ડ &amp; થેંક યુ કાર્ડ</span>
                          </li>
                        </>
                      )}
                    </ul>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Non-Refundable & Non-Transferable Warning Box */}
          <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl text-center space-y-1.5">
            <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-amber-900">
              <AlertTriangleIcon className="w-4 h-4 text-amber-600 flex-shrink-0" />
              <span>Non-Refundable &amp; No Event Transfer Policy</span>
            </div>
            <p className="text-[11px] text-amber-800 leading-relaxed font-medium">
              સેમિનાર ફી 100% નોન-રિફંડેબલ છે અને આગામી ઇવેન્ટમાં ટ્રાન્સફર થશે નહીં. જો તમે ન આવી શકો તો તમારી જાતે અન્ય કપલને પાસ આપી શકો છો (ઓર્ગેનાઇઝર દ્વારા ટ્રાન્સફર નહીં થાય, અને પર્સનલાઇઝ્ડ ગિફ્ટ/ફોટો નવા કપલના નામથી મળશે નહીં).
            </p>
          </div>

          {/* Promo Code & Coupon Section */}
          {appliedPromo && (
            <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl flex items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-mono font-bold text-emerald-900">{appliedPromo.code}</span>
                <span className="text-emerald-700 ml-2">✓ Verified</span>
              </div>
              <button
                type="button"
                onClick={removePromoCode}
                className="text-xs font-bold text-rose-600 hover:underline"
              >
                Remove
              </button>
            </div>
          )}

          {/* Submit CTA */}
          <div className="pt-2 space-y-3">
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-4 px-4 min-h-[50px] bg-gradient-to-r from-rose-600 via-rose-500 to-amber-600 hover:from-rose-700 hover:to-amber-700 disabled:opacity-50 text-white font-extrabold text-xs sm:text-base rounded-2xl transition-all shadow-xl shadow-rose-600/25 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] text-center"
            >
              {submitting ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>{isEarlyReg ? 'Submitting Registration...' : 'Processing Order...'}</span>
                </>
              ) : (
                <>
                  <span>
                    {isEarlyReg
                      ? 'Complete Registration (હમણાં નોંધણી કરો)'
                      : `Pay ₹${effectivePrice.toLocaleString('en-IN')} & Register for Seminar`}
                  </span>
                  <TicketIcon className="w-4 h-4 flex-shrink-0" />
                </>
              )}
            </button>

            <div className="flex items-center justify-center gap-2 text-[11px] text-stone-500 font-medium">
              <ShieldCheckIcon className="w-3.5 h-3.5 text-stone-500" />
              <span>256-Bit SSL Encrypted</span>
              <span>&bull;</span>
              <span>{isEarlyReg ? 'Payment Opens Shortly' : 'Powered by Razorpay'}</span>
              <span>&bull;</span>
              <span>{isEarlyReg ? 'WhatsApp Updates' : 'Instant Digital Pass'}</span>
            </div>
          </div>
        </form>
      ) : (
        /* ================================================================== */
        /* CLASSIC SINGLE-STEP FORM (For legacy / single-tier events)         */
        /* ================================================================== */
        <form onSubmit={handleSubmit} className="space-y-5">
          {errorMessage && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs font-semibold">
              {errorMessage}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
            <div>
              <label className="text-xs font-bold text-stone-700 block mb-1.5">
                Husband&apos;s Name (પતિનું નામ) *
              </label>
              <FastBufferedInput
                type="text"
                required
                value={husbandName}
                onCommit={setHusbandName}
                placeholder="e.g. Ramesh Patel"
                className="w-full bg-stone-50 border border-stone-300 focus:bg-white focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 rounded-xl px-4 py-3 text-base text-stone-900 outline-none transition-all"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-stone-700 block mb-1.5">
                Wife&apos;s Name (પત્નીનું નામ) *
              </label>
              <FastBufferedInput
                type="text"
                required
                value={wifeName}
                onCommit={setWifeName}
                placeholder="e.g. Geeta Patel"
                className="w-full bg-stone-50 border border-stone-300 focus:bg-white focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 rounded-xl px-4 py-3 text-base text-stone-900 outline-none transition-all"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
            <div>
              <label className="text-xs font-bold text-stone-700 block mb-1.5">
                Family Surname (અટક) *
              </label>
              <FastBufferedInput
                type="text"
                required
                value={surname}
                onCommit={setSurname}
                placeholder="e.g. Patel"
                className="w-full bg-stone-50 border border-stone-300 focus:bg-white focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 rounded-xl px-4 py-3 text-base text-stone-900 outline-none transition-all"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-stone-700 block mb-1.5">
                10-Digit Mobile Number (મોબાઇલ નંબર) *
              </label>
              <FastBufferedInput
                type="tel"
                inputMode="numeric"
                pattern="[0-9]*"
                required
                maxLength={10}
                value={phoneNumber}
                onCommit={setPhoneNumber}
                formatter={cleanPhoneInput}
                placeholder="e.g. 9825100000"
                className="w-full bg-stone-50 border border-stone-300 focus:bg-white focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 rounded-xl px-4 py-3 text-base text-stone-900 outline-none transition-all"
              />
            </div>
          </div>

          {/* Couple Photo Upload */}
          <div>
            <label className="text-xs font-bold text-stone-700 block mb-1.5">
              Couple Photo (કપલ ફોટો) *
            </label>
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-stone-300 hover:border-rose-400 rounded-2xl p-4 text-center cursor-pointer transition-all bg-stone-50 hover:bg-white flex flex-col items-center justify-center min-h-[120px]"
            >
              {couplePhotoPreview ? (
                <div className="flex items-center gap-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={couplePhotoPreview}
                    alt="Couple Preview"
                    className="w-20 h-20 object-cover rounded-xl border border-rose-300 shadow-md"
                  />
                  <div className="text-left">
                    <span className="text-xs font-bold text-rose-700 block">Photo Selected ✓</span>
                    <span className="text-[11px] text-stone-500 font-medium">Click here to change photo</span>
                  </div>
                </div>
              ) : (
                <div className="space-y-1">
                  <CameraIcon className="w-8 h-8 text-rose-500 mx-auto" />
                  <span className="text-xs font-bold text-stone-800 block">Click to select Couple Photo</span>
                  <span className="text-[11px] text-stone-500">JPG, PNG (Front facing couple photo)</span>
                </div>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="hidden"
              />
            </div>
          </div>

          <label className="flex items-start gap-3 p-3.5 bg-stone-50 border border-stone-200 rounded-2xl text-xs text-stone-700 cursor-pointer">
            <input
              type="checkbox"
              checked={whatsappOptIn}
              onChange={(e) => setWhatsappOptIn(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-stone-300 text-rose-600 focus:ring-rose-500"
            />
            <span className="leading-relaxed font-medium">
              I agree to receive registration, payment, digital pass and event-related updates on WhatsApp.
            </span>
          </label>

          {/* Early Registration Clarification Box */}
          {isEarlyReg && (
            <div className="p-3.5 bg-rose-50/80 border border-rose-200 rounded-2xl text-xs text-stone-800 space-y-1.5">
              <div className="font-extrabold text-rose-900 flex items-center gap-1.5">
                <SparklesIcon className="w-4 h-4 text-rose-700 flex-shrink-0" />
                <span>Early Registration Clarification:</span>
              </div>
              <p className="text-[11px] text-stone-700 leading-relaxed font-medium">
                <strong>English:</strong> By registering now, I understand that this is an early registration and my seat will be confirmed only after successful payment.
              </p>
              <p className="text-[11px] text-stone-700 leading-relaxed font-medium">
                <strong>ગુજરાતી:</strong> હું સમજું છું કે આ વહેલી નોંધણી છે અને સફળ પેમેન્ટ થયા પછી જ મારી સીટ કન્ફર્મ થશે.
              </p>
            </div>
          )}

          {/* Non-Refundable & Non-Transferable Warning Box */}
          <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl text-center space-y-1.5">
            <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-amber-900">
              <AlertTriangleIcon className="w-4 h-4 text-amber-600 flex-shrink-0" />
              <span>Non-Refundable &amp; No Event Transfer Policy</span>
            </div>
            <p className="text-[11px] text-amber-800 leading-relaxed font-medium">
              સેમિનાર ફી 100% નોન-રિફંડેબલ છે અને આગામી ઇવેન્ટમાં ટ્રાન્સફર થશે નહીં. જો તમે ન આવી શકો તો તમારી જાતે અન્ય કપલને પાસ આપી શકો છો (ઓર્ગેનાઇઝર દ્વારા ટ્રાન્સફર નહીં થાય, અને પર્સનલાઇઝ્ડ ગિફ્ટ/ફોટો નવા કપલના નામથી મળશે નહીં).
            </p>
          </div>

          {/* Promo Code & Coupon Section - Manual input hidden from public registration form */}
          {appliedPromo && (
            <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl flex items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-mono font-bold text-emerald-900">{appliedPromo.code}</span>
                <span className="text-emerald-700 ml-2">✓ Verified</span>
              </div>
              <button
                type="button"
                onClick={removePromoCode}
                className="text-xs font-bold text-rose-600 hover:underline"
              >
                Remove
              </button>
            </div>
          )}

          {/* Submit CTA */}
          <div className="pt-2 space-y-3">
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-4 px-4 min-h-[50px] bg-gradient-to-r from-rose-600 via-rose-500 to-amber-600 hover:from-rose-700 hover:to-amber-700 disabled:opacity-50 text-white font-extrabold text-xs sm:text-base rounded-2xl transition-all shadow-xl shadow-rose-600/25 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] text-center"
            >
              {submitting ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>{isEarlyReg ? 'Submitting Registration...' : 'Processing Order...'}</span>
                </>
              ) : (
                <>
                  <span>{isEarlyReg ? 'Complete Registration (હમણાં નોંધણી કરો)' : `Pay ₹${effectivePrice} & Register for Seminar`}</span>
                  <TicketIcon className="w-4 h-4 flex-shrink-0" />
                </>
              )}
            </button>

            <div className="flex items-center justify-center gap-2 text-[11px] text-stone-500 font-medium">
              <ShieldCheckIcon className="w-3.5 h-3.5 text-stone-500" />
              <span>256-Bit SSL Encrypted</span>
              <span>&bull;</span>
              <span>{isEarlyReg ? 'Payment Opens Shortly' : 'Powered by Razorpay'}</span>
              <span>&bull;</span>
              <span>{isEarlyReg ? 'WhatsApp Updates' : 'Instant Digital Pass'}</span>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
