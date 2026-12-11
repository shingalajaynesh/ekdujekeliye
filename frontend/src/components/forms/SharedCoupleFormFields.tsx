'use client';

import React, { ChangeEvent, RefObject } from 'react';
import { CameraIcon, CheckIcon } from '@/components/Icons';

interface SharedCoupleFormFieldsProps {
  husbandName: string;
  setHusbandName: (val: string) => void;
  wifeName: string;
  setWifeName: (val: string) => void;
  surname: string;
  setSurname: (val: string) => void;
  phoneNumber: string;
  setPhoneNumber: (val: string) => void;
  showPhotoField?: boolean;
  photoPreview?: string | null;
  fileInputRef?: RefObject<HTMLInputElement | null>;
  onPhotoSelect?: (e: ChangeEvent<HTMLInputElement>) => void;
  onRemovePhoto?: (e: React.MouseEvent) => void;
  photoSizeKb?: number | null;
  compressingPhoto?: boolean;
  whatsappOptIn: boolean;
  setWhatsappOptIn: (val: boolean) => void;
  whatsappOptInText?: string;
  idPrefix?: string;
}

function cleanIndianPhone(val: string): string {
  let digits = (val || '').replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  } else if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  }
  return digits.slice(0, 10);
}

/**
 * Unified 5-field Couple Registration Form shared across Regular Event,
 * VIP Entry, and Free Seats / VVIP registration pages.
 */
export function SharedCoupleFormFields({
  husbandName,
  setHusbandName,
  wifeName,
  setWifeName,
  surname,
  setSurname,
  phoneNumber,
  setPhoneNumber,
  showPhotoField = true,
  photoPreview = null,
  fileInputRef,
  onPhotoSelect,
  onRemovePhoto,
  photoSizeKb,
  compressingPhoto = false,
  whatsappOptIn,
  setWhatsappOptIn,
  whatsappOptInText = 'I agree to receive registration, digital pass, invitation card, and event updates on WhatsApp.',
  idPrefix = 'couple'
}: SharedCoupleFormFieldsProps) {
  const inputClass =
    'w-full min-h-[46px] px-3.5 py-2.5 bg-stone-50 border border-stone-300 focus:bg-white focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 rounded-xl text-base md:text-sm font-medium text-stone-900 outline-none transition-all';

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
        <div>
          <label
            htmlFor={`${idPrefix}-husband-name`}
            className="block text-xs font-bold text-stone-700 mb-1.5"
          >
            પતિનું નામ (Husband&apos;s Name) *
          </label>
          <input
            id={`${idPrefix}-husband-name`}
            type="text"
            required
            value={husbandName}
            onChange={(e) => setHusbandName(e.target.value)}
            placeholder="દા.ત. રમેશભાઈ"
            className={inputClass}
          />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-wife-name`}
            className="block text-xs font-bold text-stone-700 mb-1.5"
          >
            પત્નીનું નામ (Wife&apos;s Name) *
          </label>
          <input
            id={`${idPrefix}-wife-name`}
            type="text"
            required
            value={wifeName}
            onChange={(e) => setWifeName(e.target.value)}
            placeholder="દા.ત. ગીતાબેન"
            className={inputClass}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
        <div>
          <label
            htmlFor={`${idPrefix}-surname`}
            className="block text-xs font-bold text-stone-700 mb-1.5"
          >
            અટક (Family Surname) *
          </label>
          <input
            id={`${idPrefix}-surname`}
            type="text"
            required
            value={surname}
            onChange={(e) => setSurname(e.target.value)}
            placeholder="દા.ત. પટેલ"
            className={inputClass}
          />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-phone`}
            className="block text-xs font-bold text-stone-700 mb-1.5"
          >
            વોટ્સએપ મોબાઇલ નંબર (10-Digit Mobile) *
          </label>
          <input
            id={`${idPrefix}-phone`}
            type="tel"
            inputMode="numeric"
            pattern="[0-9]*"
            required
            maxLength={10}
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(cleanIndianPhone(e.target.value))}
            placeholder="10-આંકડાનો મોબાઇલ નંબર"
            className={`${inputClass} font-mono font-bold`}
          />
        </div>
      </div>

      {/* Optional Couple Photograph */}
      {showPhotoField && (
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-bold text-stone-700">
              યુગલ ફોટો (Couple Photograph)
            </label>
            <span className="text-[10px] font-semibold text-stone-500 bg-stone-100 px-2 py-0.5 rounded-full border border-stone-200">
              Optional • વૈકલ્પિક
            </span>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic,image/*"
            onChange={onPhotoSelect}
            className="hidden"
          />

          {compressingPhoto ? (
            <div className="border-2 border-dashed border-rose-300 rounded-2xl p-5 bg-rose-50/40 text-center space-y-2">
              <div className="w-7 h-7 border-2 border-rose-600 border-t-transparent rounded-full animate-spin mx-auto" />
              <span className="text-xs font-bold text-stone-700 block">
                ફોટો ઓપ્ટિમાઇઝ થઈ રહ્યો છે... (Preparing Image)
              </span>
            </div>
          ) : photoPreview ? (
            <div className="relative rounded-2xl overflow-hidden border-2 border-rose-200 p-3.5 bg-rose-50/40 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photoPreview}
                  alt="Couple Preview"
                  className="w-18 h-20 object-cover rounded-xl shadow-xs border border-white shrink-0"
                />
                <div className="space-y-1 min-w-0">
                  <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                    <CheckIcon className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>
                      ફોટો પસંદ થઈ ગયો છે{photoSizeKb ? ` (${photoSizeKb} KB)` : ''}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => fileInputRef?.current?.click()}
                    className="min-h-[34px] px-3 py-1 bg-white hover:bg-rose-100 border border-rose-200 rounded-xl text-xs text-rose-700 font-bold inline-flex items-center cursor-pointer transition-colors"
                  >
                    ફોટો બદલો (Change)
                  </button>
                </div>
              </div>

              {onRemovePhoto && (
                <button
                  type="button"
                  onClick={onRemovePhoto}
                  title="Remove Photo"
                  className="w-7 h-7 rounded-full bg-stone-900 hover:bg-rose-600 text-white text-xs font-bold flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                >
                  ✕
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef?.current?.click()}
              className="w-full border-2 border-dashed border-stone-300 hover:border-rose-400 rounded-2xl p-5 text-center cursor-pointer transition-all bg-stone-50 hover:bg-rose-50/40 group flex flex-col items-center justify-center gap-1.5"
            >
              <div className="w-9 h-9 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                <CameraIcon className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-stone-800 block">
                પતિ-પત્ની બંનેનો સાથે ફોટો અપલોડ કરો (Optional)
              </span>
              <span className="text-[11px] text-stone-500 block">
                JPG, PNG, WebP • તમારા પાસ અને આમંત્રણ કાર્ડ પર ફોટો સેટ થશે
              </span>
            </button>
          )}
        </div>
      )}

      {/* Operational WhatsApp Consent */}
      <label
        htmlFor={`${idPrefix}-whatsapp-optin`}
        className="flex items-start gap-3 p-3.5 bg-stone-50 border border-stone-200 rounded-2xl text-xs text-stone-700 cursor-pointer"
      >
        <input
          id={`${idPrefix}-whatsapp-optin`}
          type="checkbox"
          checked={whatsappOptIn}
          onChange={(e) => setWhatsappOptIn(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-stone-300 text-rose-600 focus:ring-rose-500 shrink-0"
        />
        <span className="leading-relaxed font-medium">
          {whatsappOptInText}
        </span>
      </label>
    </div>
  );
}
