'use client';

import { useState, useEffect, useRef, ChangeEvent, FormEvent } from 'react';
import { useParams, useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { API_BASE_URL } from '../../../config';
import { openRazorpayModal } from '../../../components/RazorpayModal';
import { safeSessionStorage } from '@/utils/safeStorage';
import { ProgramDetail, PaymentStatus } from '../types';
import { FALLBACK_EVENT_CATALOG } from '../constants';
import { compressImage } from '../utils/imageCompression';

export function useEventRegistration() {
  const params = useParams();
  const router = useRouter();
  const slug = (params?.slug as string) || '';

  // Instant SWR Cache & Fallback Initialization (Zero Delay on iOS Safari)
  const [event, setEvent] = useState<ProgramDetail | null>(() => {
    if (!slug) return null;
    const cached = safeSessionStorage.getItem(`edkl_event_${slug.toLowerCase()}`);
    if (cached) {
      try {
        return JSON.parse(cached);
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
    if (FALLBACK_EVENT_CATALOG[slug.toLowerCase()]) {
      return FALLBACK_EVENT_CATALOG[slug.toLowerCase()];
    }
    return null;
  });

  const [loading, setLoading] = useState(() => {
    if (!slug) return true;
    const cached = safeSessionStorage.getItem(`edkl_event_${slug.toLowerCase()}`);
    if (cached) return false;
    const allCached = safeSessionStorage.getItem('edkl_events');
    if (allCached) {
      try {
        const list: ProgramDetail[] = JSON.parse(allCached);
        const found = list.find((p) => (p.slug && p.slug.toLowerCase() === slug.toLowerCase()) || p.id === slug);
        if (found) return false;
      } catch (_) {}
    }
    if (FALLBACK_EVENT_CATALOG[slug.toLowerCase()]) {
      return false;
    }
    return true;
  });

  const [error, setError] = useState<string | null>(null);

  // Form State
  const [husbandName, setHusbandName] = useState('');
  const [wifeName, setWifeName] = useState('');
  const [surname, setSurname] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [whatsappOptIn, setWhatsappOptIn] = useState(true);
  const [couplePhoto, setCouplePhoto] = useState<File | null>(null);
  const [couplePhotoPreview, setCouplePhotoPreview] = useState<string | null>(null);

  // Submission & Payment State
  const [submitting, setSubmitting] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('idle');
  const [createdInquiryId, setCreatedInquiryId] = useState<string | null>(null);
  const [createdCustomerToken, setCreatedCustomerToken] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!slug) return;
    fetchEventDetails();
  }, [slug]);

  const fetchEventDetails = async () => {
    try {
      if (!event) {
        setLoading(true);
      }
      setError(null);

      // Try fetching by slug first
      const res = await fetch(`${API_BASE_URL}/api/programs/slug/${encodeURIComponent(slug)}?t=${Date.now()}`, {
        cache: 'no-store'
      });

      if (!res.ok) {
        // Fallback: search in all programs
        const allRes = await fetch(`${API_BASE_URL}/api/programs?t=${Date.now()}`, { cache: 'no-store' });
        if (allRes.ok) {
          const programs: ProgramDetail[] = await allRes.json();
          const match = programs.find((p) => (p.slug && p.slug.toLowerCase() === slug.toLowerCase()) || p.id === slug);
          if (match) {
            setEvent(match);
            safeSessionStorage.setItem(`edkl_event_${slug.toLowerCase()}`, JSON.stringify(match));
            return;
          }
        }
        if (!event) {
          throw new Error('Event not found or registration is closed.');
        }
        return;
      }

      const data = await res.json();
      setEvent(data);
      safeSessionStorage.setItem(`edkl_event_${slug.toLowerCase()}`, JSON.stringify(data));
    } catch (err: any) {
      if (!event) {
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

  const initiatePaymentForInquiry = async (inquiryId: string, token?: string) => {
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

      // Open Razorpay checkout modal
      await openRazorpayModal({
        keyId: orderData.keyId,
        orderId: orderData.orderId,
        amount: orderData.amount,
        currency: orderData.currency || 'INR',
        name: 'Ek Duje Ke Liye',
        description: `Registration fee for ${event?.name || 'Ek Duje Ke Liye couple program'}`,
        prefill: {
          name: orderData.customerName,
          contact: orderData.phoneNumber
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
                razorpay_signature: response.razorpay_signature
              })
            });

            const verifyData = await verifyRes.json();
            if (verifyRes.ok && verifyData.success) {
              setPaymentStatus('success');
            } else {
              setPaymentStatus('pending');
              setErrorMessage(verifyData.error || 'Payment received. Awaiting server confirmation.');
            }
          } catch (verifyErr) {
            setPaymentStatus('pending');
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
    } catch (err: any) {
      setErrorMessage(err.message || 'Error initializing payment.');
      setPaymentStatus('failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!event) return;

    if (!husbandName.trim() || !wifeName.trim() || !surname.trim()) {
      toast.error('કૃપા કરીને પતિ, પત્ની અને અટકનું નામ દાખલ કરો!');
      return;
    }

    if (!/^[6-9]\d{9}$/.test(phoneNumber.trim())) {
      toast.error('કૃપા કરીને સાચો 10-આંકડાનો મોબાઇલ નંબર દાખલ કરો!');
      return;
    }

    if (!couplePhoto) {
      toast.error('કૃપા કરીને તમારો કપલ ફોટો અપલોડ કરો!');
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);

    try {
      const formData = new FormData();
      formData.append('husbandName', husbandName.trim());
      formData.append('wifeName', wifeName.trim());
      formData.append('surname', surname.trim());
      formData.append('phoneNumber', phoneNumber.trim());
      formData.append('programId', event.id);
      formData.append('whatsappOptIn', whatsappOptIn ? 'true' : 'false');
      formData.append('couplePhoto', couplePhoto);

      const res = await fetch(`${API_BASE_URL}/api/submit`, {
        method: 'POST',
        body: formData
      });

      const data = await res.json();
      if (!res.ok) {
        if (data.alreadyRegistered && data.inquiryId) {
          router.push(`/payment/${data.inquiryId}`);
          return;
        }
        throw new Error(data.error || 'Registration failed. Please try again.');
      }

      setCreatedInquiryId(data.inquiryId);
      setCreatedCustomerToken(data.customerToken);

      const isEarlyReg = Boolean(data.earlyRegistration || event.earlyRegistrationMode || event.isPaymentEnabled === false);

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
    wifeName,
    setWifeName,
    surname,
    setSurname,
    phoneNumber,
    setPhoneNumber,
    whatsappOptIn,
    setWhatsappOptIn,
    couplePhoto,
    couplePhotoPreview,
    handlePhotoChange,
    fileInputRef,
    submitting,
    paymentStatus,
    createdInquiryId,
    createdCustomerToken,
    errorMessage,
    initiatePaymentForInquiry,
    handleSubmit
  };
}
