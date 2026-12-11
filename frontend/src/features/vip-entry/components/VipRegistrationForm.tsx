'use client';

import React, { ChangeEvent, FormEvent, RefObject } from 'react';
import {
  AlertTriangleIcon,
  CrownIcon,
  SparklesIcon
} from '@/components/Icons';
import { SharedCoupleFormFields } from '@/components/forms/SharedCoupleFormFields';
import { DynamicTierSelector } from '@/components/forms/DynamicTierSelector';
import { FreeSeatZoneOption } from '@/types/freeSeats';

interface VipRegistrationFormProps {
  husbandName: string;
  setHusbandName: (v: string) => void;
  wifeName: string;
  setWifeName: (v: string) => void;
  surname: string;
  setSurname: (v: string) => void;
  phoneNumber: string;
  setPhoneNumber: (v: string) => void;
  whatsappOptIn: boolean;
  setWhatsappOptIn: (v: boolean) => void;
  photoPreview: string | null;
  photoSizeKb?: number | null;
  compressingPhoto?: boolean;
  fileInputRef: RefObject<HTMLInputElement | null>;
  handlePhotoSelect: (e: ChangeEvent<HTMLInputElement>) => void;
  handleRemovePhoto?: (e: React.MouseEvent) => void;
  submitting: boolean;
  errorMessage: string | null;
  handleSubmit: (e: FormEvent) => void;
  allowAnyTier?: boolean;
  availableZones?: FreeSeatZoneOption[];
  selectedZoneId?: string;
  setSelectedZoneId?: (id: string) => void;
}

export function VipRegistrationForm({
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
  photoSizeKb,
  compressingPhoto = false,
  fileInputRef,
  handlePhotoSelect,
  handleRemovePhoto,
  submitting,
  errorMessage,
  handleSubmit,
  allowAnyTier = false,
  availableZones = [],
  selectedZoneId = '',
  setSelectedZoneId
}: VipRegistrationFormProps) {
  return (
    <div className="lg:col-span-7 bg-white border border-amber-200/90 rounded-3xl p-6 md:p-8 shadow-xl relative overflow-hidden">
      <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-amber-400 via-rose-500 to-amber-500" />
      <div className="mb-6 pb-4 border-b border-stone-100 flex items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-black text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full uppercase tracking-wider mb-1.5">
            <CrownIcon className="w-3 h-3 text-amber-700" />
            Royal VIP Desk
          </span>
          <h3 className="text-xl font-black text-stone-900">
            VIP યુગલ નોંધણી ફોર્મ
          </h3>
          <p className="text-xs text-stone-500 font-medium mt-0.5">
            કૃપા કરીને આપની વિગતો દાખલ કરો. (યુગલ ફોટો વૈકલ્પિક છે.)
          </p>
        </div>
      </div>

      {errorMessage && (
        <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-semibold flex items-center gap-2">
          <AlertTriangleIcon className="w-5 h-5 text-rose-600 flex-shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {allowAnyTier && availableZones.length > 0 && setSelectedZoneId && (
          <DynamicTierSelector
            zones={availableZones}
            selectedZoneId={selectedZoneId}
            onSelect={setSelectedZoneId}
            badgeText="VIP Complimentary"
            passPriceBadge="VIP PASS"
          />
        )}

        <SharedCoupleFormFields
          idPrefix="vip"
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
          photoSizeKb={photoSizeKb}
          compressingPhoto={compressingPhoto}
          whatsappOptIn={whatsappOptIn}
          setWhatsappOptIn={setWhatsappOptIn}
        />

        {/* Submit Button */}
        <div className="pt-2">
          <button
            type="submit"
            disabled={submitting || compressingPhoto}
            className="w-full min-h-[48px] py-4 bg-gradient-to-r from-rose-600 via-rose-500 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white font-extrabold rounded-2xl text-sm transition-all shadow-lg shadow-rose-600/25 flex items-center justify-center gap-2 cursor-pointer active:scale-98 disabled:opacity-50"
          >
            {submitting ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>વિનંતી સબમિટ થઈ રહી છે...</span>
              </>
            ) : (
              <>
                <SparklesIcon className="w-4 h-4" />
                <span>કન્ફર્મ કરો અને VIP પાસ મેળવો (Confirm &amp; Get VIP Pass)</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
