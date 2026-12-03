'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { API_BASE_URL } from '../../../config';
import { openRazorpayModal, loadRazorpayScript } from '../../../components/RazorpayModal';
import { PaymentStatusResponse } from '../types';
import toast from 'react-hot-toast';
import { trackBeginCheckout, trackPurchase } from '@/utils/analytics';
import { parsePassRouteParam } from '@/utils/passLinkUtils';

export function useDirectPayment() {
  const params = useParams();
  const router = useRouter();
  const inquiryId = parsePassRouteParam(params?.inquiryId as string).inquiryId;

  const [statusData, setStatusData] = useState<PaymentStatusResponse | null>(() => {
    if (typeof window !== 'undefined' && inquiryId) {
      try {
        const cached = sessionStorage.getItem(`edkl_payment_${inquiryId}`);
        if (cached) return JSON.parse(cached);
      } catch (_) {}
    }
    return null;
  });
  const [loading, setLoading] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && inquiryId) {
      try {
        return !sessionStorage.getItem(`edkl_payment_${inquiryId}`);
      } catch (_) {}
    }
    return true;
  });
  const [error, setError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const [paySuccess, setPaySuccess] = useState(false);
  const [redirectCountdown, setRedirectCountdown] = useState<number | null>(null);
  const [phonePeModalOpen, setPhonePeModalOpen] = useState(false);

  // Upgrade Flow states
  const [upgradeTargetZoneId, setUpgradeTargetZoneId] = useState<string | null>(null);
  const [targetTier, setTargetTier] = useState<any | null>(null);
  const [deltaAmount, setDeltaAmount] = useState(0);
  const [upgradedInquiryId, setUpgradedInquiryId] = useState<string | null>(null);
  const [selectedZoneId, setSelectedZoneId] = useState<string>('');

  useEffect(() => {
    if (statusData?.hasZones && statusData.zones && statusData.zones.length > 0) {
      const isZoneFull = (z: any) =>
        Boolean(
          z?.isHousefull === true ||
          z?.isSoldOut === true ||
          z?.status === 'housefull' ||
          (Number(z?.capacity || 0) > 0 && Number(z?.bookedCouples || 0) >= Number(z.capacity))
        );
      const selectedObj = selectedZoneId ? statusData.zones.find(z => z.id === selectedZoneId) : null;
      if (!selectedObj || isZoneFull(selectedObj)) {
        const registeredZone = statusData.zoneId ? statusData.zones.find(z => z.id === statusData.zoneId) : null;
        const firstOpenZone = statusData.zones.find(z => !isZoneFull(z));
        const nextZoneId = (registeredZone && !isZoneFull(registeredZone))
          ? registeredZone.id
          : (firstOpenZone?.id || '');
        if (nextZoneId !== selectedZoneId) {
          setSelectedZoneId(nextZoneId);
        }
      }
    }
  }, [statusData, selectedZoneId]);

  // Preload Razorpay Checkout SDK ahead of time
  useEffect(() => {
    loadRazorpayScript().catch(() => {});
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const upg = sp.get('upgrade');
      if (upg) {
        setUpgradeTargetZoneId(upg);
      }
    }
  }, []);

  useEffect(() => {
    if (!inquiryId) return;
    fetchStatus();
  }, [inquiryId]);

  useEffect(() => {
    if (!statusData || paySuccess || statusData.passAvailable || upgradeTargetZoneId) return;
    if (statusData.isCompleted) {
      setRedirectCountdown(7);
      const timer = setInterval(() => {
        setRedirectCountdown((prev) => {
          if (prev === null) return null;
          if (prev <= 1) {
            clearInterval(timer);
            const target = statusData.nextUpcomingEvent?.slug
              ? `/event/${statusData.nextUpcomingEvent.slug}`
              : '/';
            router.push(target);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [statusData, paySuccess, router, upgradeTargetZoneId]);

  const fetchStatus = async () => {
    try {
      if (!statusData) {
        setLoading(true);
      }
      setError(null);
      const res = await fetch(
        `${API_BASE_URL}/api/payments/status/${encodeURIComponent(inquiryId)}`
      );
      if (!res.ok) {
        throw new Error('Registration record not found.');
      }
      const data = await res.json();
      setStatusData(data);
      if (typeof window !== 'undefined' && inquiryId) {
        try {
          sessionStorage.setItem(`edkl_payment_${inquiryId}`, JSON.stringify(data));
        } catch (_) {}
      }

      // Check if upgrade param is present in URL
      const sp = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
      const targetZoneParam = sp ? sp.get('upgrade') : null;

      if (targetZoneParam) {
        setUpgradeTargetZoneId(targetZoneParam);
        // Fetch upgrade delta details
        try {
          const upgRes = await fetch(`${API_BASE_URL}/api/payments/upgrade/options/${encodeURIComponent(inquiryId)}`);
          if (upgRes.ok) {
            const upgData = await upgRes.json();
            if (upgData && Array.isArray(upgData.upgrades) && upgData.upgrades.length > 0) {
              const matched = upgData.upgrades.find(
                (u: any) => u.id === targetZoneParam || u.tierCode?.toLowerCase() === targetZoneParam.toLowerCase()
              ) || upgData.upgrades[0];

              if (matched) {
                setTargetTier(matched);
                const currentPaid = Number(data.amount || data.price || 0);
                const isPaid = data.isPaid || data.passAvailable || data.paymentStatus === 'captured';
                const delta = isPaid ? Math.max(0, matched.price - currentPaid) : matched.price;
                setDeltaAmount(delta);
              }
            }
          }
        } catch (uErr) {
          console.warn('[useDirectPayment] Could not load upgrade details:', uErr);
        }
      } else {
        if (data.passAvailable || data.paymentStatus === 'captured') {
          setPaySuccess(true);
        }
      }
    } catch (err: any) {
      setError(err.message || 'Failed to retrieve payment information.');
    } finally {
      setLoading(false);
    }
  };

  // Strictly Razorpay online payment only (PhonePe disabled per user requirement)
  const isPhonePeEvent = false;

  const openRazorpayCheckout = async (zoneOverride?: string) => {
    if (!statusData) return;
    setPaying(true);
    setError(null);

    const effectiveZoneId = zoneOverride || selectedZoneId || undefined;

    try {
      const orderRes = await fetch(`${API_BASE_URL}/api/payments/create-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inquiryId: statusData.inquiryId,
          zoneId: effectiveZoneId
        })
      });

      const orderData = await orderRes.json();
      if (!orderRes.ok) {
        throw new Error(orderData.error || 'Failed to initialize payment.');
      }

      const coupleDisplayName =
        statusData.husbandName && statusData.wifeName
          ? `${statusData.husbandName} & ${statusData.wifeName} ${statusData.surname || ''}`.trim()
          : statusData.coupleName || 'Registered Couple';

      if (orderData.alreadyPaid) {
        setPaySuccess(true);
        return;
      }
      if (!orderData.keyId || !orderData.orderId || !orderData.amount) {
        throw new Error('Payment gateway returned an incomplete checkout order.');
      }

      trackBeginCheckout({
        event_id: statusData.programId,
        event_slug: statusData.programSlug,
        ticket_tier: statusData.zoneName || targetTier?.title,
        value: Number(orderData.amount) / 100,
        currency: orderData.currency || 'INR',
        inquiry_id: statusData.inquiryId
      });

      const checkoutOpened = await openRazorpayModal({
        keyId: orderData.keyId,
        orderId: orderData.orderId,
        amount: orderData.amount,
        currency: orderData.currency || 'INR',
        name: 'Ek Duje Ke Liye',
        description: 'Couple Seminar Registration Fee - Ek Duje Ke Liye',
        prefill: {
          name: coupleDisplayName,
          contact: statusData.phoneNumber || orderData.phoneNumber
        },
        notes: {
          inquiryId: statusData.inquiryId,
          couple: coupleDisplayName,
          phone: statusData.phoneNumber || ''
        },
        onSuccess: async (response) => {
          try {
            const verifyRes = await fetch(`${API_BASE_URL}/api/payments/verify`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                inquiryId: statusData.inquiryId,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature
              })
            });
            const verifyData = await verifyRes.json();
            if (verifyRes.ok && verifyData.success) {
              setPaySuccess(true);
              setStatusData((prev) =>
                prev ? { ...prev, passAvailable: true, paymentStatus: 'captured' } : null
              );
              trackPurchase({
                transaction_id: String(verifyData.paymentId || response.razorpay_payment_id || response.razorpay_order_id),
                event_id: statusData.programId,
                event_slug: statusData.programSlug,
                ticket_tier: statusData.zoneName || targetTier?.title,
                value: (verifyData.amount || Number(orderData.amount) / 100 || statusData.amount || 0),
                currency: 'INR',
                payment_method: 'razorpay',
                inquiry_id: statusData.inquiryId
              });
            }
          } catch (vErr) {
            console.error('Signature verification error:', vErr);
          }
        },
        onFailure: () => {
          setError('Payment was not completed. Please try again.');
        }
      });
      if (!checkoutOpened) {
        throw new Error('Payment window could not open. Check your connection or browser content blocker, then try again.');
      }
    } catch (err: any) {
      setError(err.message || 'Error opening payment gateway.');
    } finally {
      setPaying(false);
    }
  };

  const handlePayNow = async () => {
    await openRazorpayCheckout();
  };


  const handlePayUpgrade = async () => {
    if (!statusData || !targetTier) return;
    setPaying(true);
    setError(null);

    try {
      const orderRes = await fetch(`${API_BASE_URL}/api/payments/upgrade/create-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inquiryId: statusData.inquiryId,
          targetZoneId: targetTier.id
        })
      });

      const orderData = await orderRes.json();
      if (!orderRes.ok || !orderData.success) {
        throw new Error(orderData.error || 'Failed to initialize upgrade checkout order.');
      }

      const opened = await openRazorpayModal({
        keyId: orderData.keyId,
        orderId: orderData.orderId,
        amount: orderData.amount,
        currency: orderData.currency || 'INR',
        name: 'Ek Duje Ke Liye',
        description: `Upgrade to ${targetTier.name} (Delta Difference)`,
        prefill: {
          name: coupleDisplayName,
          contact: statusData.phoneNumber || ''
        },
        notes: {
          inquiryId: statusData.inquiryId,
          type: 'TIER_UPGRADE',
          upgradeType: 'TIER_UPGRADE',
          couple: coupleDisplayName,
          toZoneId: targetTier.id
        },
        onSuccess: async (response) => {
          try {
            setPaying(true);
            const verifyRes = await fetch(`${API_BASE_URL}/api/payments/upgrade/verify`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                inquiryId: statusData.inquiryId,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                targetZoneId: targetTier.id
              })
            });
            const verifyData = await verifyRes.json();
            if (verifyRes.ok && verifyData.success) {
              setUpgradedInquiryId(verifyData.inquiryId);
              setPaySuccess(true);
              toast.success(`Pass successfully upgraded to ${verifyData.zoneName}!`);
            } else {
              throw new Error(verifyData.error || 'Upgrade verification failed.');
            }
          } catch (vErr: unknown) {
            const msg = vErr instanceof Error ? vErr.message : 'Failed to finalize upgrade.';
            setError(msg);
          } finally {
            setPaying(false);
          }
        },
        onFailure: (err: any) => {
          setError(err?.message || 'Upgrade payment was not completed.');
          setPaying(false);
        }
      });

      if (!opened) {
        setPaying(false);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error launching upgrade checkout.';
      setError(msg);
      setPaying(false);
    }
  };

  const coupleDisplayName =
    statusData?.husbandName && statusData?.wifeName
      ? `${statusData.husbandName} & ${statusData.wifeName} ${statusData.surname || ''}`.trim()
      : statusData?.coupleName || 'Registered Couple';

  const isUpgradeFlow = Boolean(upgradeTargetZoneId && targetTier);

  return {
    inquiryId,
    statusData,
    setStatusData,
    loading,
    error,
    paying,
    paySuccess,
    setPaySuccess,
    redirectCountdown,
    coupleDisplayName,
    phonePeModalOpen,
    setPhonePeModalOpen,
    isPhonePeEvent,
    openRazorpayCheckout,
    handlePayNow: (zoneIdOverride?: string) => {
      if (zoneIdOverride) setSelectedZoneId(zoneIdOverride);
      return openRazorpayCheckout(zoneIdOverride);
    },
    selectedZoneId,
    setSelectedZoneId,
    isUpgradeFlow,
    targetTier,
    deltaAmount,
    upgradedInquiryId,
    handlePayUpgrade
  };
}
