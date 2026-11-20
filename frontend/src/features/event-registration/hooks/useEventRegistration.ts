'use client';

import { useState, useEffect, useRef, ChangeEvent, FormEvent } from 'react';
import { useParams, useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { API_BASE_URL } from '../../../config';
import { openRazorpayModal, loadRazorpayScript } from '../../../components/RazorpayModal';
import { safeSessionStorage } from '@/utils/safeStorage';
import { ProgramDetail, PaymentStatus } from '../types';
import { FALLBACK_EVENT_CATALOG } from '../constants';
import { compressImage } from '../utils/imageCompression';
import {
  trackViewEvent,
  trackBeginRegistration,
  trackRegistrationComplete,
  trackBeginCheckout,
  trackPurchase
} from '@/utils/analytics';

export function useEventRegistration() {
  const params = useParams();
  const router = useRouter();
  const slug = (params?.slug as string) || '';

  // Instant SWR State: initialize immediately from cache if available to eliminate full-page spinner flashes
  const [event, setEvent] = useState<ProgramDetail | null>(() => {
    if (typeof window !== 'undefined' && slug) {
      const cached = safeSessionStorage.getItem(`edkl_event_${slug.toLowerCase()}`);
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          if (parsed) return parsed;
        } catch (_) {}
      }
      const allCached = safeSessionStorage.getItem('edkl_events');
      if (allCached) {
        try {
          const list: ProgramDetail[] = JSON.parse(allCached);
          const found = list.find((p) => (p.slug && p.slug.toLowerCase() === slug.toLowerCase()) || p.id === slug);
          if (found) return found;
        } catch (_) {}
      }
    }
    return null;
  });
  const [loading, setLoading] = useState<boolean>(() => !event);
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [husbandName, setHusbandName] = useState('');
  const [husbandMobile, setHusbandMobile] = useState('');
  const [husbandEmail, setHusbandEmail] = useState('');
  const [wifeName, setWifeName] = useState('');
  const [wifeMobile, setWifeMobile] = useState('');
  const [wifeEmail, setWifeEmail] = useState('');
  const [surname, setSurname] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [anniversaryDate, setAnniversaryDate] = useState('');
  const [primaryContact, setPrimaryContact] = useState<'husband' | 'wife'>('husband');
  const [whatsappOptIn, setWhatsappOptIn] = useState(true);
  const [couplePhoto, setCouplePhoto] = useState<File | null>(null);
  const [couplePhotoPreview, setCouplePhotoPreview] = useState<string | null>(null);
  const [selectedZoneId, setSelectedZoneId] = useState<string>('');

  // Team 100 Ambassador & Referral State
  const [referralCode, setReferralCode] = useState<string>('');
  const [ambassadorInfo, setAmbassadorInfo] = useState<{
    id?: string;
    name: string;
    maskedPhone?: string;
    referralCode: string;
    allocatedSeats?: number;
    registeredCount?: number;
    remainingSeats?: number;
    isHousefull?: boolean;
    isOpen?: boolean;
    status?: string;
    promoCodes?: Array<{ tierId?: string; tierName: string; code: string; price?: number; tierPrice?: number; zoneId?: string; isActive?: boolean }>;
  } | null>(null);
  const [ambassadorError, setAmbassadorError] = useState<string | null>(null);
  const [isAmbassadorLoading, setIsAmbassadorLoading] = useState(false);
  const [trackingLinkInfo, setTrackingLinkInfo] = useState<{
    id: string;
    name: string;
    code: string;
    targetZoneId: string;
    targetZoneName: string;
    targetPrice: number;
    allowedTiers?: string[];
    paymentMode: 'ONLINE_ONLY';
  } | null>(null);

  // Promo Code & Coupon State
  const [promoCode, setPromoCode] = useState<string>('');
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    discountType: string;
    discountValue: number;
    discountAmount: number;
    finalAmount: number;
    message?: string;
  } | null>(null);
  const [isVerifyingPromo, setIsVerifyingPromo] = useState(false);

  // Submission & Payment State
  const [submitting, setSubmitting] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('idle');
  const [createdInquiryId, setCreatedInquiryId] = useState<string | null>(null);
  const [createdCustomerToken, setCreatedCustomerToken] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [phonePeModalOpen, setPhonePeModalOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const trackedEventViewRef = useRef<string | null>(null);
  const trackedBeginRegRef = useRef(false);

  // Track view_event when event details are loaded
  useEffect(() => {
    if (event && event.id && trackedEventViewRef.current !== event.id) {
      trackedEventViewRef.current = event.id;
      trackViewEvent({
        event_id: event.id,
        event_slug: event.slug,
        event_name: event.name,
        event_city: event.city,
        price: event.price
      });
    }
  }, [event]);

  // Track begin_registration on first user form interaction
  useEffect(() => {
    if (event && (husbandName || wifeName || phoneNumber || selectedZoneId) && !trackedBeginRegRef.current) {
      trackedBeginRegRef.current = true;
      trackBeginRegistration({
        event_id: event.id,
        event_slug: event.slug,
        ticket_tier: selectedZoneId
      });
    }
  }, [event, husbandName, wifeName, phoneNumber, selectedZoneId]);

  // Auto-detect referral code and promo from URL on mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const urlParams = new URLSearchParams(window.location.search);
    const ref = (urlParams.get('ref') || urlParams.get('referrer') || urlParams.get('referral') || '').trim();
    if (ref) {
      setReferralCode(ref);
      setIsAmbassadorLoading(true);

      // Check TrackingLink first
      fetch(`${API_BASE_URL}/api/public/tracking/resolve?code=${encodeURIComponent(ref)}`)
        .then((res) => res.json())
        .then((trackData) => {
          if (trackData.success && trackData.isFreeSeat && trackData.redirectUrl) {
            window.location.replace(trackData.redirectUrl);
            return;
          }
          if (trackData.success && trackData.isTrackingLink && trackData.trackingLink) {
            setTrackingLinkInfo(trackData.trackingLink);
            setAmbassadorInfo(null);
            setAmbassadorError(null);
            if (trackData.trackingLink.targetZoneId) {
              setSelectedZoneId(trackData.trackingLink.targetZoneId);
            }
          } else {
            // Not a tracking link, check Team 100 Ambassador
            return fetch(`${API_BASE_URL}/api/team100/ambassador/${encodeURIComponent(ref)}`)
              .then((res) => res.json())
              .then((data) => {
                if (data.success && data.isFreeSeat && data.redirectUrl) {
                  window.location.replace(data.redirectUrl);
                  return;
                }
                if (data.success && data.ambassador) {
                  setAmbassadorInfo(data.ambassador);
                  setAmbassadorError(null);
                } else {
                  setAmbassadorInfo(null);
                  setAmbassadorError(data.error || 'This referral link is inactive or has been removed.');
                }
              });
          }
        })
        .catch(() => {
          // Fallback to Team 100 check
          fetch(`${API_BASE_URL}/api/team100/ambassador/${encodeURIComponent(ref)}`)
            .then((res) => res.json())
            .then((data) => {
              if (data.success && data.ambassador) {
                setAmbassadorInfo(data.ambassador);
                setAmbassadorError(null);
              } else {
                setAmbassadorInfo(null);
                setAmbassadorError('This referral link is inactive or has been removed.');
              }
            })
            .catch(() => {
              setAmbassadorInfo(null);
              setAmbassadorError('This referral link is inactive or has been removed.');
            });
        })
        .finally(() => {
          setIsAmbassadorLoading(false);
        });
    }

    const promoParam = (urlParams.get('promo') || urlParams.get('code') || '').trim();
    if (promoParam) {
      setPromoCode(promoParam.toUpperCase());
    }
  }, []);

  useEffect(() => {
    if (event?.hasZones && event.zones && event.zones.length > 0) {
      const isMega = Boolean(event.isMegaEvent || event.id === 'prog-25oct-mega-seminar-2026' || event.slug?.includes('25-october'));
      const isAmbassadorAttendee = Boolean((referralCode && !ambassadorError) || trackingLinkInfo);

      const availablePublicTiers = (event.zones || []).filter(z => {
        if (!z || z.price <= 0 || (z as any).isPublic === false) return false;
        if (z.id?.toLowerCase().includes('vvip')) return false;
        const isLocked = isMega && !isAmbassadorAttendee && (z.id.includes('heartbeat') || z.price === 999 || z.id.includes('warm-hug') || z.price === 1499);
        if (isLocked) return false;
        const isFull = Boolean(z.capacity && (z.bookedCouples || 0) >= z.capacity) || (z as any).status === 'housefull';
        return !isFull;
      }).sort((a, b) => a.price - b.price);

      const publicDefaultZone = availablePublicTiers[0]
        || event.zones.find(z => z.id === 'zone-pure-love' || z.price === 2999)
        || event.zones.find(z => z.id === 'zone-beloved' || z.price === 3499)
        || event.zones.find(z => z.id === 'zone-forever-love' || z.price === 4999)
        || event.zones[0];

      const ambassadorDefaultZone = event.zones.find(z => z.id === 'zone-heartbeat' || z.id.includes('heartbeat') || z.price === 999)
        || event.zones.find(z => z.id === 'zone-warm-hug' || z.price === 1499)
        || publicDefaultZone;

      const baseZone = isAmbassadorAttendee ? ambassadorDefaultZone : publicDefaultZone;

      if (typeof window !== 'undefined') {
        const urlParams = new URLSearchParams(window.location.search);
        const tierParam = urlParams.get('tier');
        if (tierParam) {
          const isClosedPublicParam = isMega && (tierParam === 'zone-heartbeat' || tierParam.toLowerCase().includes('heartbeat') ||
            tierParam === 'zone-warm-hug' || tierParam.toLowerCase().includes('warm-hug'));
          // If public visitor has tier=zone-heartbeat or zone-warm-hug in URL, ignore it since both are housefull for public on mega event
          if (!isClosedPublicParam || isAmbassadorAttendee) {
            const match = event.zones.find(z => z.id === tierParam || z.id.replace(/-[cd]$/, '') === tierParam) ||
              (tierParam.toLowerCase().includes('heartbeat') ? event.zones.find(z => z.id.includes('heartbeat')) : null) ||
              (tierParam.toLowerCase().includes('warm-hug') ? event.zones.find(z => z.id.includes('warm-hug')) : null);
            if (match) {
              if (selectedZoneId !== match.id) {
                setSelectedZoneId(match.id);
              }
              return;
            }
          }
        }
      }

      if (!selectedZoneId) {
        setSelectedZoneId(baseZone.id);
      } else {
        // If currently selected zone is Heartbeat or Warm Hug on Mega Event but user is public without ambassador, switch to public default
        const isSelectedClosedPublic = isMega && (selectedZoneId === 'zone-heartbeat' || selectedZoneId.includes('heartbeat') ||
          selectedZoneId === 'zone-warm-hug' || selectedZoneId.includes('warm-hug'));
        if (!isAmbassadorAttendee && isSelectedClosedPublic) {
          setSelectedZoneId(publicDefaultZone.id);
          return;
        }
        // Validate currently selected zone still exists in event.zones
        const exists = event.zones.some(z => z.id === selectedZoneId || z.id.replace(/-[cd]$/, '') === selectedZoneId);
        if (!exists) {
          setSelectedZoneId(baseZone.id);
        }
      }
    }
  }, [event, selectedZoneId, referralCode, ambassadorError, trackingLinkInfo]);

  const selectedZone = event?.hasZones && event.zones
    ? (event.zones.find(z => z.id === selectedZoneId || (selectedZoneId === 'zone-heartbeat' && z.id.includes('heartbeat'))) || null)
    : null;
  const basePrice = selectedZone ? selectedZone.price : (event?.price !== undefined ? event.price : 1500);

  const isTrackingTier = Boolean(
    trackingLinkInfo &&
    trackingLinkInfo.targetPrice &&
    (trackingLinkInfo.targetZoneId === selectedZoneId || !trackingLinkInfo.allowedTiers || trackingLinkInfo.allowedTiers.includes(selectedZoneId || ''))
  );
  const trackingDiscount = (isTrackingTier && trackingLinkInfo?.targetPrice && basePrice > trackingLinkInfo.targetPrice)
    ? (basePrice - trackingLinkInfo.targetPrice)
    : 0;

  const discountAmount = appliedPromo?.discountAmount || trackingDiscount;
  const effectivePrice = Math.max(0, basePrice - discountAmount);

  // Validate and apply promo code
  const validateAndApply = async (codeToApply?: string, showToast = true): Promise<boolean> => {
    const code = (codeToApply || promoCode).trim().toUpperCase();
    if (!code) {
      if (showToast) toast.error('કૃપા કરીને પ્રોમો કોડ દાખલ કરો');
      return false;
    }

    setIsVerifyingPromo(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/payments/promo/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          baseAmount: basePrice,
          eventId: event?.id,
          zoneId: selectedZoneId
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        if (showToast) toast.error(data.error || 'અમાન્ય પ્રોમો કોડ');
        return false;
      }

      setAppliedPromo(data);
      setPromoCode(code);
      if (showToast) {
        if (data.discountAmount > 0) {
          toast.success(`કોડ ${code} લાગુ થયો! ₹${data.discountAmount} ડિસ્કાઉન્ટ મળ્યું.`);
        } else {
          toast.success(`એમ્બેસેડર કોડ ${code} કન્ફર્મ થયો!`);
        }
      }
      return true;
    } catch (err: any) {
      if (showToast) toast.error(err.message || 'પ્રોમો કોડ ચકાસવામાં ભૂલ આવી');
      return false;
    } finally {
      setIsVerifyingPromo(false);
    }
  };

  const removePromoCode = () => {
    setAppliedPromo(null);
    setPromoCode('');
    toast.success('પ્રોમો કોડ દૂર કરવામાં આવ્યો છે.');
  };

  // When ambassador is loaded or selected tier changes, auto-suggest or apply ambassador's tier code silently
  useEffect(() => {
    if (ambassadorInfo && Array.isArray(ambassadorInfo.promoCodes) && ambassadorInfo.promoCodes.length > 0 && selectedZoneId) {
      const match = ambassadorInfo.promoCodes.find((p: any) =>
        p.tierId === selectedZoneId ||
        p.zoneId === selectedZoneId ||
        (selectedZoneId && p.tierId && (selectedZoneId.includes(p.tierId) || p.tierId.includes(selectedZoneId))) ||
        (selectedZone && p.tierPrice === selectedZone.price)
      );
      if (match && match.code && match.isActive !== false) {
        if (!appliedPromo || appliedPromo.code !== match.code) {
          setPromoCode(match.code);
          validateAndApply(match.code, false);
        }
      }
    }
  }, [ambassadorInfo, selectedZoneId, selectedZone]);

  // Preload Razorpay Checkout SDK ahead of time so the checkout modal opens with zero delay on submit
  useEffect(() => {
    loadRazorpayScript().catch(() => {});
  }, []);

  useEffect(() => {
    if (!slug) return;

    let hasCached = false;
    const cached = safeSessionStorage.getItem(`edkl_event_${slug.toLowerCase()}`);
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (parsed) {
          setEvent(parsed);
          setLoading(false);
          hasCached = true;
        }
      } catch (_) {}
    } else {
      const allCached = safeSessionStorage.getItem('edkl_events');
      if (allCached) {
        try {
          const list: ProgramDetail[] = JSON.parse(allCached);
          const found = list.find((p) => (p.slug && p.slug.toLowerCase() === slug.toLowerCase()) || p.id === slug);
          if (found) {
            setEvent(found);
            setLoading(false);
            hasCached = true;
          }
        } catch (_) {}
      }
    }

    fetchEventDetails(hasCached);
  }, [slug]);

  const fetchEventDetails = async (hasCachedData = false) => {
    try {
      if (!hasCachedData) {
        setLoading(true);
      }
      setError(null);

      // Try fetching by slug first
      const res = await fetch(`${API_BASE_URL}/api/programs/slug/${encodeURIComponent(slug)}`);

      if (!res.ok) {
        // Fallback: search in all programs
        const allRes = await fetch(`${API_BASE_URL}/api/programs`);
        if (allRes.ok) {
          const programs: ProgramDetail[] = await allRes.json();
          const match = programs.find((p) => (p.slug && p.slug.toLowerCase() === slug.toLowerCase()) || p.id === slug);
          if (match) {
            setEvent(match);
            safeSessionStorage.setItem(`edkl_event_${slug.toLowerCase()}`, JSON.stringify(match));
            return;
          }
        }
        if (!hasCachedData) {
          throw new Error('Event not found or registration is closed.');
        }
        return;
      }

      const data = await res.json();
      setEvent(data);
      safeSessionStorage.setItem(`edkl_event_${slug.toLowerCase()}`, JSON.stringify(data));
    } catch (err: any) {
      if (!hasCachedData) {
        setError(err.message || 'Failed to load event details.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const originalFile = e.target.files[0];
      try {
        const compressed = await compressImage(originalFile);
        setCouplePhoto(compressed);
        const url = URL.createObjectURL(compressed);
        setCouplePhotoPreview(url);
      } catch {
        setCouplePhoto(originalFile);
        setCouplePhotoPreview(URL.createObjectURL(originalFile));
      }
    }
  };

  // Strictly Razorpay online payment only (PhonePe disabled per user requirement)
  const isPhonePeEvent = false;

  const openRazorpayCheckout = async (inquiryId: string, token?: string) => {
    try {
      setPaymentStatus('created');
      setSubmitting(true);

      const orderRes = await fetch(`${API_BASE_URL}/api/payments/create-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inquiryId, customerToken: token })
      });

      const orderData = await orderRes.json();
      if (!orderRes.ok) {
        throw new Error(orderData.error || 'Failed to create payment order.');
      }

      if (orderData.alreadyPaid) {
        setPaymentStatus('success');
        return;
      }
      if (!orderData.keyId || !orderData.orderId || !orderData.amount) {
        throw new Error('Payment gateway returned an incomplete checkout order. Please try again.');
      }

      // Track checkout initiation
      trackBeginCheckout({
        event_id: event?.id,
        event_slug: event?.slug,
        ticket_tier: selectedZone?.name || selectedZoneId,
        value: Number(orderData.amount) / 100,
        currency: orderData.currency || 'INR',
        inquiry_id: inquiryId
      });

      // Open Razorpay checkout modal
      const checkoutOpened = await openRazorpayModal({
        keyId: orderData.keyId,
        orderId: orderData.orderId,
        amount: orderData.amount,
        currency: orderData.currency || 'INR',
        name: 'Ek Duje Ke Liye',
        description: `Registration fee for ${event?.name || 'Ek Duje Ke Liye couple program'}`,
        prefill: {
          name: orderData.customerName,
          contact: orderData.phoneNumber,
          email: (primaryContact === 'wife' && wifeEmail.trim()) || husbandEmail.trim() || wifeEmail.trim() || ''
        },
        notes: {
          inquiryId
        },
        onSuccess: async (response) => {
          setPaymentStatus('verifying');
          try {
            const verifyRes = await fetch(`${API_BASE_URL}/api/payments/verify`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                inquiryId,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                orderId: response.razorpay_order_id,
                paymentId: response.razorpay_payment_id,
                signature: response.razorpay_signature
              })
            });

            const verifyData = await verifyRes.json();
            if (verifyRes.ok && verifyData.success) {
              setPaymentStatus('success');
              trackPurchase({
                transaction_id: String(verifyData.paymentId || response.razorpay_payment_id || response.razorpay_order_id),
                event_id: event?.id,
                event_slug: event?.slug,
                ticket_tier: selectedZone?.name || selectedZoneId,
                value: (verifyData.amount || Number(orderData.amount) / 100 || effectivePrice),
                currency: 'INR',
                payment_method: 'razorpay',
                inquiry_id: inquiryId
              });
              toast.success('પેમેન્ટ સફળતાપૂર્વક પૂર્ણ થયું છે! (Payment successful)');
            } else {
              // Check payment status once as fallback in case background webhook beat checkout verification
              try {
                const statusRes = await fetch(`${API_BASE_URL}/api/payments/status/${inquiryId}`);
                if (statusRes.ok) {
                  const statusData = await statusRes.json();
                  if (statusData.isPaid || statusData.status === 'approved' || statusData.paymentStatus === 'captured') {
                    setPaymentStatus('success');
                    trackPurchase({
                      transaction_id: String(statusData.paymentId || inquiryId),
                      event_id: event?.id,
                      event_slug: event?.slug,
                      ticket_tier: selectedZone?.name || selectedZoneId,
                      value: (statusData.amount || Number(orderData.amount) / 100 || effectivePrice),
                      currency: 'INR',
                      payment_method: 'razorpay',
                      inquiry_id: inquiryId
                    });
                    return;
                  }
                }
              } catch (_) {}

              setPaymentStatus('pending');
              const errText = verifyData.error || 'Payment confirmation pending. Please check status.';
              setErrorMessage(errText);
              toast.error(errText);
            }
          } catch (verifyErr: any) {
            try {
              const statusRes = await fetch(`${API_BASE_URL}/api/payments/status/${inquiryId}`);
              if (statusRes.ok) {
                const statusData = await statusRes.json();
                if (statusData.isPaid || statusData.status === 'approved' || statusData.paymentStatus === 'captured') {
                  setPaymentStatus('success');
                  trackPurchase({
                    transaction_id: String(statusData.paymentId || inquiryId),
                    event_id: event?.id,
                    event_slug: event?.slug,
                    ticket_tier: selectedZone?.name || selectedZoneId,
                    value: (statusData.amount || Number(orderData.amount) / 100 || effectivePrice),
                    currency: 'INR',
                    payment_method: 'razorpay',
                    inquiry_id: inquiryId
                  });
                  return;
                }
              }
            } catch (_) {}

            setPaymentStatus('pending');
            const errText = verifyErr?.message || 'Payment confirmation pending. Please check status.';
            setErrorMessage(errText);
            toast.error(errText);
          }
        },
        onFailure: (err) => {
          console.warn('Razorpay payment failed or cancelled:', err);
          setPaymentStatus('pending');
          setErrorMessage('Payment was not completed. You can retry anytime using the button below.');
        },
        onDismiss: () => {
          setPaymentStatus('pending');
          setErrorMessage('Payment window closed. Your registration is saved. Please complete payment to get your pass.');
        }
      });
      if (!checkoutOpened) {
        throw new Error('Payment window could not open. Check your connection or browser content blocker, then try again.');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error initializing payment.');
      setPaymentStatus('failed');
    } finally {
      setSubmitting(false);
    }
  };

  const initiatePaymentForInquiry = async (inquiryId: string, token?: string) => {
    await openRazorpayCheckout(inquiryId, token);
  };

  const openRazorpayFallback = async () => {
    if (!createdInquiryId) return;
    await openRazorpayCheckout(createdInquiryId, createdCustomerToken || undefined);
  };

  const checkPaymentStatus = async (inquiryIdToCheck?: string) => {
    const targetId = inquiryIdToCheck || createdInquiryId;
    if (!targetId) return;
    try {
      setSubmitting(true);
      const res = await fetch(`${API_BASE_URL}/api/payments/status/${targetId}`);
      if (res.ok) {
        const data = await res.json();
        if (data.isPaid || data.status === 'approved' || data.paymentStatus === 'captured') {
          setPaymentStatus('success');
          setErrorMessage(null);
          toast.success('પેમેન્ટ સફળતાપૂર્વક ચકાસાઈ ગયું છે! (Payment confirmed)');
          return true;
        } else {
          toast('પેમેન્ટ હજી કન્ફર્મ થયું નથી. જો ખાતામાંથી રકમ કપાઈ ગઈ હોય તો થોડી ક્ષણો રાહ જુઓ. (Payment is still pending)', { icon: '⏳' });
        }
      }
    } catch (err: any) {
      toast.error('સ્ટેટસ તપાસવામાં ક્ષતિ આવી છે. (Failed to check status)');
    } finally {
      setSubmitting(false);
    }
    return false;
  };

  const normalizePhone = (raw: string) => {
    let digits = (raw || '').replace(/\D/g, '');
    if (digits.length === 11 && digits.startsWith('0')) {
      digits = digits.slice(1);
    } else if (digits.length === 12 && digits.startsWith('91')) {
      digits = digits.slice(2);
    } else if (digits.length > 10) {
      digits = digits.slice(-10);
    }
    return digits;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!event) return;
    const requiresDualContact = event.isMegaEvent === true;

    const showError = (msg: string) => {
      setErrorMessage(msg);
      toast.error(msg);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 100, behavior: 'smooth' });
      }
    };

    if (!husbandName.trim()) {
      showError('કૃપા કરીને પતિનું નામ દાખલ કરો! (Husband name is required)');
      return;
    }

    const cleanHMobile = normalizePhone(husbandMobile);
    const cleanWMobile = normalizePhone(wifeMobile);
    const cleanLegacyPhone = normalizePhone(phoneNumber);

    const effectiveHMobile = cleanHMobile || (!requiresDualContact ? cleanLegacyPhone : '');
    const effectiveWMobile = cleanWMobile;

    if (requiresDualContact) {
      if (!effectiveHMobile && !effectiveWMobile) {
        showError('કૃપા કરીને પતિ અથવા પત્નીમાંથી કોઈ એકનો સાચો 10-આંકડાનો મોબાઇલ નંબર દાખલ કરો! (At least one 10-digit mobile number is required)');
        return;
      }
      if (effectiveHMobile && !/^\d{10}$/.test(effectiveHMobile)) {
        showError('કૃપા કરીને પતિનો સાચો 10-આંકડાનો મોબાઇલ નંબર દાખલ કરો! (Valid 10-digit mobile for husband required)');
        return;
      }
      if (effectiveWMobile && !/^\d{10}$/.test(effectiveWMobile)) {
        showError('કૃપા કરીને પત્નીનો સાચો 10-આંકડાનો મોબાઇલ નંબર દાખલ કરો! (Valid 10-digit mobile for wife required)');
        return;
      }
    } else {
      const cleanSinglePhone = effectiveHMobile || cleanLegacyPhone;
      if (!/^\d{10}$/.test(cleanSinglePhone)) {
        showError('કૃપા કરીને સાચો 10-આંકડાનો મોબાઇલ નંબર દાખલ કરો! (Valid 10-digit mobile number required)');
        return;
      }
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const hEmailClean = husbandEmail.trim();
    const wEmailClean = wifeEmail.trim();

    if (requiresDualContact) {
      if (!hEmailClean && !wEmailClean) {
        showError('કૃપા કરીને પતિ અથવા પત્નીમાંથી કોઈ એકનું ઈમેલ સરનામું દાખલ કરો! (At least one email address is required)');
        return;
      }
      if (hEmailClean && !emailRegex.test(hEmailClean)) {
        showError('કૃપા કરીને પતિનું સાચું ઈમેલ સરનામું દાખલ કરો! (Please enter a valid email for husband)');
        return;
      }
      if (wEmailClean && !emailRegex.test(wEmailClean)) {
        showError('કૃપા કરીને પત્નીનું સાચું ઈમેલ સરનામું દાખલ કરો! (Please enter a valid email for wife)');
        return;
      }
    }

    if (!wifeName.trim()) {
      showError('કૃપા કરીને પત્નીનું નામ દાખલ કરો! (Wife name is required)');
      return;
    }

    if (!surname.trim()) {
      showError('કૃપા કરીને અટક દાખલ કરો! (Surname is required)');
      return;
    }

    if (requiresDualContact && !anniversaryDate) {
      showError('કૃપા કરીને તમારી લગ્ન તારીખ પસંદ કરો! (Anniversary date is required)');
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);

    try {
      const effectivePrimaryPhone = requiresDualContact
        ? (primaryContact === 'wife' && effectiveWMobile ? effectiveWMobile : (effectiveHMobile || effectiveWMobile))
        : (effectiveHMobile || effectiveWMobile || cleanLegacyPhone);

      const effectivePrimaryContact = (primaryContact === 'wife' && effectiveWMobile) || !effectiveHMobile ? 'wife' : 'husband';

      const formData = new FormData();
      formData.append('husbandName', husbandName.trim());
      if (effectiveHMobile) formData.append('husbandMobile', effectiveHMobile);
      if (requiresDualContact && hEmailClean) formData.append('husbandEmail', hEmailClean.toLowerCase());
      formData.append('wifeName', wifeName.trim());
      if (effectiveWMobile) formData.append('wifeMobile', effectiveWMobile);
      if (requiresDualContact && wEmailClean) formData.append('wifeEmail', wEmailClean.toLowerCase());
      formData.append('surname', surname.trim());
      formData.append('phoneNumber', effectivePrimaryPhone);
      if (requiresDualContact) formData.append('anniversaryDate', anniversaryDate);
      formData.append('primaryContact', effectivePrimaryContact);
      formData.append('programId', event.id);
      formData.append('whatsappOptIn', whatsappOptIn ? 'true' : 'false');

      // Append couplePhoto only if selected
      if (couplePhoto) {
        formData.append('couplePhoto', couplePhoto);
      }

      formData.append('husband', JSON.stringify({
        name: husbandName.trim(),
        mobile: cleanHMobile,
        phone: cleanHMobile,
        email: hEmailClean ? hEmailClean.toLowerCase() : null
      }));

      formData.append('wife', JSON.stringify({
        name: wifeName.trim(),
        mobile: cleanWMobile,
        phone: cleanWMobile,
        email: wEmailClean ? wEmailClean.toLowerCase() : null
      }));

      // Ensure a valid zoneId is provided if the event has zones
      const isMega = Boolean(event.isMegaEvent || event.id === 'prog-25oct-mega-seminar-2026' || event.slug?.includes('25-october'));
      const isAmbassadorAttendee = Boolean(referralCode && !ambassadorError);
      const availablePublicTiers = (event.zones || []).filter(z => {
        if (!z || z.price <= 0 || (z as any).isPublic === false) return false;
        if (z.id?.toLowerCase().includes('vvip')) return false;
        const isLocked = isMega && !isAmbassadorAttendee && (z.id.includes('heartbeat') || z.price === 999 || z.id.includes('warm-hug') || z.price === 1499);
        if (isLocked) return false;
        const isFull = Boolean(z.capacity && (z.bookedCouples || 0) >= z.capacity) || (z as any).status === 'housefull';
        return !isFull;
      }).sort((a, b) => a.price - b.price);

      const publicDefaultZone = availablePublicTiers[0]
        || event.zones?.find(z => z.id === 'zone-pure-love' || z.price === 2999)
        || event.zones?.find(z => z.id === 'zone-beloved' || z.price === 3499)
        || event.zones?.find(z => z.id === 'zone-forever-love' || z.price === 4999);
      const baseZone = (isAmbassadorAttendee
        ? (event.zones?.find(z => z.id === 'zone-heartbeat' || z.id.includes('heartbeat') || z.price === 999) ||
           event.zones?.find(z => z.id === 'zone-warm-hug' || z.price === 1499))
        : publicDefaultZone) || event.zones?.[0];
      const zoneToSend = selectedZoneId || baseZone?.id || '';
      if (zoneToSend) {
        formData.append('zoneId', zoneToSend);
      }

      if (appliedPromo?.code) {
        formData.append('promoCode', appliedPromo.code);
      } else if (promoCode.trim()) {
        formData.append('promoCode', promoCode.trim().toUpperCase());
      } else if (ambassadorInfo && Array.isArray(ambassadorInfo.promoCodes)) {
        const match = ambassadorInfo.promoCodes.find((p: any) =>
          p.tierId === selectedZoneId ||
          p.zoneId === selectedZoneId ||
          (selectedZoneId && p.tierId && (selectedZoneId.includes(p.tierId) || p.tierId.includes(selectedZoneId))) ||
          (selectedZone && p.tierPrice === selectedZone.price)
        );
        if (match?.code) {
          formData.append('promoCode', match.code);
        }
      }

      if (referralCode.trim()) {
        formData.append('referralCode', referralCode.trim());
      }

      // If user registered via an ambassador referral (and not an online-only tracking link), declare cash quota payment mode
      if (ambassadorInfo || (referralCode.trim() && !trackingLinkInfo)) {
        formData.append('paymentMode', 'cash');
      }

      const res = await fetch(`${API_BASE_URL}/api/submit`, {
        method: 'POST',
        body: formData
      });

      const data = await res.json();
      if (!res.ok) {
        if (data.alreadyRegistered && data.inquiryId) {
          if (data.statusType === 'approved') {
            toast.success('તમારો પાસ પહેલેથી જ કન્ફર્મ થયેલ છે! (Your pass is already confirmed!)');
            router.push(`/pass/${data.inquiryId}`);
            return;
          }
          router.push(`/payment/${data.inquiryId}`);
          return;
        }
        throw new Error(data.error || 'Registration failed. Please try again.');
      }

      setCreatedInquiryId(data.inquiryId);
      setCreatedCustomerToken(data.customerToken);

      trackRegistrationComplete({
        event_id: event.id,
        event_slug: event.slug,
        event_city: event.city,
        ticket_tier: selectedZone?.name || selectedZoneId,
        inquiry_id: data.inquiryId
      });

      const isEarlyReg = Boolean(data.earlyRegistration || event.earlyRegistrationMode || event.isPaymentEnabled === false);
      const isTeam100Cash = Boolean(data.isTeam100Cash);

      if (isTeam100Cash) {
        setSubmitting(false);
        if (data.isAutoApproved) {
          setPaymentStatus('success');
          toast.success(`નોંધણી સફળતાપૂર્વક કન્ફર્મ થઈ ગઈ છે! (રોકડ ચુકવણી: ${ambassadorInfo?.name || data.team100MemberName || 'એમ્બેસેડર'})`, { duration: 6000 });
        } else {
          setPaymentStatus('early_received');
          toast(`નોંધણી પ્રાપ્ત થઈ છે! (રોકડ ચુકવણી ચકાસણી બાકી - ${ambassadorInfo?.name || data.team100MemberName || 'એમ્બેસેડર'})`, { icon: '⏳', duration: 6000 });
        }
        return;
      }

      if (isEarlyReg) {
        setPaymentStatus('early_received');
        setSubmitting(false);
      } else {
        await initiatePaymentForInquiry(data.inquiryId, data.customerToken);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'An error occurred during registration.');
      setSubmitting(false);
    }
  };

  return {
    slug,
    event,
    loading,
    error,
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
    phoneNumber,
    setPhoneNumber,
    anniversaryDate,
    setAnniversaryDate,
    primaryContact,
    setPrimaryContact,
    whatsappOptIn,
    setWhatsappOptIn,
    couplePhoto,
    couplePhotoPreview,
    handlePhotoChange,
    fileInputRef,
    selectedZoneId,
    setSelectedZoneId,
    selectedZone,
    effectivePrice,
    referralCode,
    setReferralCode,
    ambassadorInfo,
    ambassadorError,
    isAmbassadorLoading,
    trackingLinkInfo,
    promoCode,
    setPromoCode,
    appliedPromo,
    discountAmount,
    isVerifyingPromo,
    validateAndApply,
    removePromoCode,
    submitting,
    paymentStatus,
    setPaymentStatus,
    createdInquiryId,
    createdCustomerToken,
    errorMessage,
    phonePeModalOpen,
    setPhonePeModalOpen,
    isPhonePeEvent,
    openRazorpayFallback,
    initiatePaymentForInquiry,
    checkPaymentStatus,
    handleSubmit
  };
}
