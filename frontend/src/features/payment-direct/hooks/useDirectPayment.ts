'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { API_BASE_URL } from '../../../config';
import { openRazorpayModal } from '../../../components/RazorpayModal';
import { PaymentStatusResponse } from '../types';
import toast from 'react-hot-toast';

export function useDirectPayment() {
  const params = useParams();
  const router = useRouter();
  const inquiryId = (params?.inquiryId as string) || '';

  const [statusData, setStatusData] = useState<PaymentStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const [paySuccess, setPaySuccess] = useState(false);
  const [redirectCountdown, setRedirectCountdown] = useState<number | null>(null);
  const [phonePeModalOpen, setPhonePeModalOpen] = useState(false);

  useEffect(() => {
    if (!inquiryId) return;
    fetchStatus();
  }, [inquiryId]);

  useEffect(() => {
    if (!statusData || paySuccess || statusData.passAvailable) return;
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
  }, [statusData, paySuccess, router]);

  const fetchStatus = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(
        `${API_BASE_URL}/api/payments/status/${encodeURIComponent(inquiryId)}`
      );
      if (!res.ok) {
        throw new Error('Registration record not found.');
      }
      const data = await res.json();
      setStatusData(data);
      if (data.passAvailable || data.paymentStatus === 'captured') {
        setPaySuccess(true);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to retrieve payment information.');
    } finally {
      setLoading(false);
    }
  };

  // Temporarily turned off PhonePe modal; defaulting to Razorpay checkout system per user request.
  // Can be re-enabled via NEXT_PUBLIC_PHONEPE_ENABLED='true' or by switching this flag back.
  const isPhonePeEvent = Boolean(
    process.env.NEXT_PUBLIC_PHONEPE_ENABLED === 'true' &&
    (statusData?.programId === 'prog-25oct-mega-seminar-2026' ||
     statusData?.programSlug === 'couple-seminar-25-october-2026' ||
     (statusData?.programId && statusData.programId.includes('25oct')))
  );

  const openRazorpayCheckout = async () => {
    if (!statusData) return;
    setPaying(true);
    setError(null);

    try {
      const orderRes = await fetch(`${API_BASE_URL}/api/payments/create-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inquiryId: statusData.inquiryId })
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
    if (isPhonePeEvent) {
      setPhonePeModalOpen(true);
      return;
    }
    await openRazorpayCheckout();
  };

  const handleUnpaidTierChange = async (targetZoneId: string) => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/payments/upgrade/update-unpaid-tier`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inquiryId,
          targetZoneId
        })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update ticket tier.');
      }
      setStatusData((prev) =>
        prev
          ? {
              ...prev,
              amount: data.amount,
              price: data.amount,
              zoneName: data.zoneName,
              gate: data.gate
            }
          : null
      );
      toast.success(`Ticket tier updated to ${data.zoneName} (₹${data.amount})!`);
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not change ticket tier.';
      toast.error(msg);
      return false;
    }
  };

  const coupleDisplayName =
    statusData?.husbandName && statusData?.wifeName
      ? `${statusData.husbandName} & ${statusData.wifeName} ${statusData.surname || ''}`.trim()
      : statusData?.coupleName || 'Registered Couple';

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
    handlePayNow,
    handleUnpaidTierChange
  };
}
