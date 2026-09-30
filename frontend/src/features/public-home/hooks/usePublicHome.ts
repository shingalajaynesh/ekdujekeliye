'use client';

import React, { useState, useEffect, useRef } from 'react';
import { API_BASE_URL } from '../../../config';
import { safeSessionStorage } from '../../../utils/safeStorage';
import { Program, PublicConfig } from '../types';
import { FALLBACK_PROGRAMS, GALLERY_IMAGES } from '../constants';
import { parseDateToISO } from '../../../utils/dateFormat';

export function usePublicHome() {
  // Hydration-Safe State: Identical on SSR and initial client pass
  const [programs, setPrograms] = useState<Program[]>(FALLBACK_PROGRAMS);
  const [publicConfig, setPublicConfig] = useState<PublicConfig>({});
  const [selectedCity, setSelectedCity] = useState('All');
  const [loadingEvents, setLoadingEvents] = useState<boolean>(true);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedGalleryIdx, setSelectedGalleryIdx] = useState<number | null>(null);
  const [showStickyBar, setShowStickyBar] = useState(false);

  // Swipe detection for mobile gallery lightbox
  const touchStartX = useRef<number | null>(null);
  const touchEndX = useRef<number | null>(null);

  // Smooth scroll handler for all devices
  const scrollToEvents = (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    const el = document.getElementById('events');
    if (el) {
      const headerOffset = 70;
      const elementPosition = el.getBoundingClientRect().top;
      const offsetPosition = elementPosition + window.pageYOffset - headerOffset;
      window.scrollTo({
        top: offsetPosition,
        behavior: 'smooth'
      });
    }
  };

  // Keyboard navigation & body scroll lock for Lightbox
  useEffect(() => {
    if (selectedGalleryIdx === null) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedGalleryIdx(null);
      } else if (e.key === 'ArrowLeft') {
        setSelectedGalleryIdx((prev) => (prev !== null ? (prev - 1 + GALLERY_IMAGES.length) % GALLERY_IMAGES.length : null));
      } else if (e.key === 'ArrowRight') {
        setSelectedGalleryIdx((prev) => (prev !== null ? (prev + 1) % GALLERY_IMAGES.length : null));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [selectedGalleryIdx]);

  // Track scroll position for Mobile Sticky Bottom Booking Bar
  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 280) {
        setShowStickyBar(true);
      } else {
        setShowStickyBar(false);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  // Fetch initial home data and public config
  useEffect(() => {
    let isMounted = true;

    // Immediately restore cached events on client mount (safe after hydration)
    const cached = safeSessionStorage.getItem('edkl_events');
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setPrograms(parsed);
          setLoadingEvents(false);
        }
      } catch {}
    }

    const loadData = async () => {
      try {
        const [eventsRes, configRes] = await Promise.allSettled([
          fetch(`${API_BASE_URL}/api/public/home?t=${Date.now()}`, { cache: 'no-store' }),
          fetch(`${API_BASE_URL}/api/config/public?t=${Date.now()}`, { cache: 'no-store' })
        ]);

        if (!isMounted) return;

        if (configRes.status === 'fulfilled' && configRes.value.ok) {
          const configData = await configRes.value.json();
          if (isMounted) setPublicConfig(configData);
        }

        let data: any = null;
        if (eventsRes.status === 'fulfilled' && eventsRes.value.ok) {
          try {
            data = await eventsRes.value.json();
          } catch {}
        }

        // Direct backend fallback if proxy rewrite was unavailable or failed
        if (!data) {
          try {
            const fallbackUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001') + `/api/public/home?t=${Date.now()}`;
            const directRes = await fetch(fallbackUrl, { cache: 'no-store' });
            if (directRes.ok) {
              data = await directRes.json();
            }
          } catch {}
        }

        if (data) {
          const list: Program[] = Array.isArray(data) ? data : (data.programs || []);

          // Sort: upcoming events first, then TBA, then completed events
          const sorted = [...list].filter(p => {
            if (p.status === 'archived' || p.status === 'cancelled') return false;
            // Exclude synthetic test runner isolation records from public display
            const isTest = (p.name && /test|isolation|mega_isolation/i.test(p.name)) ||
                           (p.slug && /test|isolation|mega_isolation/i.test(p.slug)) ||
                           (p.id && /test|isolation|mega_isolation/i.test(p.id));
            if (isTest) return false;
            const isTbd = p.date === 'TBA' || p.date === 'TBD' || p.isDateFinal === false || !p.date || p.status === 'date_tba';
            if (isTbd && (p.status === 'registration_closed' || p.isRegistrationOpen === false || p.isInquiryClosed === true)) {
              return false;
            }
            return true;
          }).sort((a, b) => {
            const isACompleted = a.status === 'completed';
            const isBCompleted = b.status === 'completed';
            const isoA = parseDateToISO(a.date) || '';
            const isoB = parseDateToISO(b.date) || '';
            return (a.sequenceNumber || 0) - (b.sequenceNumber || 0) || isoA.localeCompare(isoB);
          });

          if (isMounted) {
            const finalPrograms = sorted.length > 0 ? sorted : list;
            setPrograms(finalPrograms);
            safeSessionStorage.setItem('edkl_events', JSON.stringify(finalPrograms));
            finalPrograms.forEach(p => {
              if (p.slug) safeSessionStorage.setItem(`edkl_event_${p.slug.toLowerCase()}`, JSON.stringify(p));
              if (p.id) safeSessionStorage.setItem(`edkl_event_${p.id.toLowerCase()}`, JSON.stringify(p));
            });
          }
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          console.error('Failed to load initial home page data:', err);
        }
      } finally {
        if (isMounted) {
          setLoadingEvents(false);
        }
      }
    };

    loadData();

    return () => {
      isMounted = false;
    };
  }, []);

  const toggleFaq = (index: number) => {
    setOpenFaqIndex(openFaqIndex === index ? null : index);
  };

  return {
    programs,
    publicConfig,
    selectedCity,
    setSelectedCity,
    loadingEvents,
    openFaqIndex,
    toggleFaq,
    mobileMenuOpen,
    setMobileMenuOpen,
    selectedGalleryIdx,
    setSelectedGalleryIdx,
    showStickyBar,
    scrollToEvents,
    touchStartX,
    touchEndX
  };
}
