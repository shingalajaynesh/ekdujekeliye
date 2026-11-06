'use client';

import React from 'react';
import { usePublicHome } from './hooks/usePublicHome';
import { NavigationHeader } from './components/NavigationHeader';
import { HeroSection } from './components/HeroSection';
import { GujaratTourMilestoneSection } from './components/GujaratTourMilestoneSection';
import { UpcomingEventsSection } from './components/UpcomingEventsSection';
import { BookShowcaseSection } from './components/BookShowcaseSection';
import { CoupleConnectionQuizSection } from './components/CoupleConnectionQuizSection';
import { TheExperienceSection } from './components/TheExperienceSection';
import { RegistrationStepsSection } from './components/RegistrationStepsSection';
import { RealCoupleStoriesSection } from './components/RealCoupleStoriesSection';
import { AboutHostSection } from './components/AboutHostSection';
import { GallerySection } from './components/GallerySection';
import { FaqSection } from './components/FaqSection';
import { FooterSection } from './components/FooterSection';
import { StickyBottomBar } from './components/StickyBottomBar';

export default function PublicHomePage() {
  const {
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
  } = usePublicHome();

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-stone-900 font-sans selection:bg-rose-500/20 selection:text-rose-900 relative overflow-x-hidden">
      {/* Subtle Warm Luxury Ambient Glows (Native GPU Vector Gradients - 0 MB memory overhead) */}
      <div
        className="fixed inset-0 pointer-events-none z-0 opacity-70"
        style={{
          backgroundImage: `
            radial-gradient(ellipse 65% 55% at 25% 10%, rgba(254, 205, 211, 0.45) 0%, transparent 70%),
            radial-gradient(ellipse 55% 45% at 85% 35%, rgba(254, 243, 199, 0.45) 0%, transparent 70%),
            radial-gradient(ellipse 60% 50% at 10% 85%, rgba(254, 215, 170, 0.35) 0%, transparent 70%)
          `,
          willChange: 'transform',
          transform: 'translateZ(0)'
        }}
      />

      {/* 1. Navbar Header */}
      <NavigationHeader
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
        scrollToEvents={scrollToEvents}
      />

      {/* 2. Hero Section */}
      <HeroSection scrollToEvents={scrollToEvents} />

      {/* 2.5 Gujarat Tour Milestone Section (23 Housefull Seminars) */}
      <GujaratTourMilestoneSection />

      {/* 3. Interactive 60-Second Couple Connection Quiz */}
      <CoupleConnectionQuizSection />

      {/* 4. Upcoming Events Section */}
      <UpcomingEventsSection
        programs={programs}
        loadingEvents={loadingEvents}
        selectedCity={selectedCity}
        setSelectedCity={setSelectedCity}
      />

      {/* 4.5 Dedicated Book Showcase Section */}
      <BookShowcaseSection />

      {/* 5. The 4 Pillars Experience */}
      <TheExperienceSection />

      {/* 5. 5-Step Registration Process */}
      <RegistrationStepsSection />

      {/* 6. Real Couple Testimonials */}
      <RealCoupleStoriesSection />

      {/* 7. Keynote Host Bio */}
      <AboutHostSection />

      {/* 8. Photo Gallery & Lightbox */}
      <GallerySection
        selectedGalleryIdx={selectedGalleryIdx}
        setSelectedGalleryIdx={setSelectedGalleryIdx}
        touchStartX={touchStartX}
        touchEndX={touchEndX}
      />

      {/* 9. FAQ Accordion */}
      <FaqSection
        openFaqIndex={openFaqIndex}
        toggleFaq={toggleFaq}
      />

      {/* 10. Footer Section */}
      <FooterSection publicConfig={publicConfig} />

      {/* 11. Mobile Sticky Booking Bar */}
      <StickyBottomBar
        showStickyBar={showStickyBar}
        programs={programs}
        scrollToEvents={scrollToEvents}
      />

      {/* Structured Data (JSON-LD) for Event Organization */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Organization",
            "name": publicConfig.brandName || "Ek Duje Ke Liye",
            "description": "A special interactive program for couples led by Mr. Manish Vaghasiya.",
            "url": "https://www.ekdujekeliye.in",
            "areaServed": "IN"
          })
        }}
      />
    </div>
  );
}
