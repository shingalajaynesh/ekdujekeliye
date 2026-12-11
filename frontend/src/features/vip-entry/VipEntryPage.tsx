'use client';

import React, { Suspense } from 'react';
import { RefreshCwIcon, CrownIcon } from '@/components/Icons';
import { useVipEntry } from './hooks/useVipEntry';
import { VipHeader } from './components/VipHeader';
import { VipFooter } from './components/VipFooter';
import { VipRequiredCard } from './components/VipRequiredCard';
import { VipClosedCard } from './components/VipClosedCard';
import { VipSuccessCard } from './components/VipSuccessCard';
import { VipDetailsCard } from './components/VipDetailsCard';
import { VipRegistrationForm } from './components/VipRegistrationForm';

function VipEntryContent() {
  const {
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
  } = useVipEntry();

  const categoryBadgeLabel = getCategoryBadgeLabel();

  return (
    <div className="min-h-dvh bg-[#FAF9F6] text-stone-900 font-sans flex flex-col justify-between selection:bg-rose-500/20 selection:text-rose-900 relative overflow-x-clip">
      {/* Subtle Warm Luxury Ambient Glows */}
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

      {/* Official Website Header */}
      <VipHeader />

      {/* Main Content Area */}
      <main className="flex-grow max-w-6xl mx-auto px-4 sm:px-6 py-8 md:py-12 w-full z-10">
        {loadingLink ? (
          <div className="py-24 text-center space-y-4 max-w-md mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto animate-spin">
              <RefreshCwIcon className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold text-stone-600">
              VIP લિંક ચકાસાઈ રહી છે... (Checking VIP Status)
            </p>
          </div>
        ) : !rawCode || !linkInfo?.found ? (
          <VipRequiredCard />
        ) : !linkInfo?.isOpen ? (
          <VipClosedCard linkInfo={linkInfo} />
        ) : submittedData ? (
          <VipSuccessCard
            submittedData={submittedData}
            categoryBadgeLabel={categoryBadgeLabel}
            onReset={resetForm}
          />
        ) : (
          <div className="space-y-6">
            {/* Sponsor / VIP Category Top Banner */}
            <div className="bg-gradient-to-r from-amber-500/15 via-rose-500/10 to-amber-500/15 border border-amber-300 rounded-3xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-200 text-amber-950 flex items-center justify-center flex-shrink-0 shadow-xs border border-amber-300">
                  <CrownIcon className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-black uppercase tracking-wider text-amber-900 bg-amber-200/80 px-2 py-0.5 rounded-full border border-amber-300">
                      {categoryBadgeLabel}
                    </span>
                    {linkInfo.allowAnyTier ? (
                      <span className="text-[10px] font-black uppercase tracking-wider text-purple-900 bg-purple-100 px-2 py-0.5 rounded-full border border-purple-200">
                        Any Tier (Dynamic Selection)
                      </span>
                    ) : (
                      linkInfo.targetZoneName && (
                        <span className="text-[10px] font-black uppercase tracking-wider text-rose-900 bg-rose-100 px-2 py-0.5 rounded-full border border-rose-300">
                          {linkInfo.targetZoneName} {linkInfo.zoneGate ? `(${linkInfo.zoneGate})` : ''}
                        </span>
                      )
                    )}
                  </div>
                  <h3 className="text-sm sm:text-base font-extrabold text-stone-900 mt-1">
                    {linkInfo.inviterName
                      ? `તમને ${linkInfo.inviterName} તરફથી વિશેષ આમંત્રણ છે`
                      : linkInfo.sponsorName
                      ? `Reserved for ${linkInfo.sponsorName}`
                      : linkInfo.name}
                  </h3>
                  {linkInfo.inviterName && linkInfo.sponsorName && (
                    <span className="text-[11px] text-stone-500 font-semibold block">
                      {linkInfo.sponsorName}
                    </span>
                  )}
                </div>
              </div>
              {linkInfo.maxSeats && linkInfo.maxSeats > 0 ? (
                <span className="px-3.5 py-1.5 bg-amber-200/90 border border-amber-300 rounded-xl text-amber-950 font-black text-xs self-end sm:self-center shadow-2xs whitespace-nowrap">
                  {linkInfo.remainingSeats ?? 0} બેઠકો ઉપલબ્ધ (Seats Left)
                </span>
              ) : null}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <VipDetailsCard linkInfo={linkInfo} />
              <VipRegistrationForm
                husbandName={husbandName}
                setHusbandName={setHusbandName}
                wifeName={wifeName}
                setWifeName={setWifeName}
                surname={surname}
                setSurname={setSurname}
                phoneNumber={phoneNumber}
                setPhoneNumber={setPhoneNumber}
                whatsappOptIn={whatsappOptIn}
                setWhatsappOptIn={setWhatsappOptIn}
                photoPreview={photoPreview}
                compressingPhoto={compressingPhoto}
                fileInputRef={fileInputRef}
                handlePhotoSelect={handlePhotoSelect}
                handleRemovePhoto={handleRemovePhoto}
                submitting={submitting}
                errorMessage={errorMessage}
                handleSubmit={handleSubmit}
                allowAnyTier={Boolean(linkInfo.allowAnyTier)}
                availableZones={linkInfo.availableZones || []}
                selectedZoneId={selectedZoneId}
                setSelectedZoneId={setSelectedZoneId}
              />
            </div>
          </div>
        )}
      </main>

      <VipFooter />
    </div>
  );
}

export function VipEntryPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-[#FAF9F6] flex items-center justify-center">
          <div className="w-10 h-10 border-3 border-rose-600 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <VipEntryContent />
    </Suspense>
  );
}

export default VipEntryPage;
