'use client';

import React, { ChangeEvent, FormEvent, RefObject } from 'react';
import {
  AlertTriangleIcon,
  CheckIcon,
  CameraIcon,
  SparklesIcon
} from '@/components/Icons';

interface VipRegistrationFormProps {
  husbandName: string;
  setHusbandName: (v: string) => void;
  wifeName: string;
  setWifeName: (v: string) => void;
  surname: string;
  setSurname: (v: string) => void;
  phoneNumber: string;
  setPhoneNumber: (v: string) => void;
  photoPreview: string | null;
  fileInputRef: RefObject<HTMLInputElement | null>;
  handlePhotoSelect: (e: ChangeEvent<HTMLInputElement>) => void;
  submitting: boolean;
  errorMessage: string | null;
  handleSubmit: (e: FormEvent) => void;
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
  photoPreview,
  fileInputRef,
  handlePhotoSelect,
  submitting,
  errorMessage,
  handleSubmit
}: VipRegistrationFormProps) {
  return (
    <div className="lg:col-span-7 bg-white border border-stone-200/90 rounded-3xl p-6 md:p-8 shadow-xl">
      <div className="mb-6 pb-4 border-b border-stone-100">
        <span className="text-xs font-bold text-amber-600 uppercase tracking-wider block mb-1">
          Registration Form
        </span>
        <h3 className="text-xl font-black text-stone-900">
          VIP યુગલ નોંધણી ફોર્મ
        </h3>
        <p className="text-xs text-stone-500 font-medium mt-0.5">
          કૃપા કરીને આપની વિગતો અને યુગલ ફોટો અપલોડ કરો.
        </p>
      </div>

      {errorMessage && (
        <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-semibold flex items-center gap-2">
          <AlertTriangleIcon className="w-5 h-5 text-rose-600 flex-shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1.5">
              પતિનું નામ (Husband's Name) *
            </label>
            <input
              type="text"
              required
              value={husbandName}
              onChange={(e) => setHusbandName(e.target.value)}
              placeholder="દા.ત. રમેશભાઈ"
              className="w-full min-h-[46px] px-4 py-3 bg-stone-50 border border-stone-300 focus:bg-white focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 rounded-xl text-base md:text-sm font-medium outline-none transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1.5">
              પત્નીનું નામ (Wife&apos;s Name) *
            </label>
            <input
              type="text"
              required
              value={wifeName}
              onChange={(e) => setWifeName(e.target.value)}
              placeholder="દા.ત. ગીતાબેન"
              className="w-full min-h-[46px] px-4 py-3 bg-stone-50 border border-stone-300 focus:bg-white focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 rounded-xl text-base md:text-sm font-medium outline-none transition-all"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1.5">
              અટક (Surname) *
            </label>
            <input
              type="text"
              required
              value={surname}
              onChange={(e) => setSurname(e.target.value)}
              placeholder="દા.ત. પટેલ"
              className="w-full min-h-[46px] px-4 py-3 bg-stone-50 border border-stone-300 focus:bg-white focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 rounded-xl text-base md:text-sm font-medium outline-none transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1.5">
              વોટ્સએપ નંબર (WhatsApp No.) *
            </label>
            <input
              type="tel"
              required
              maxLength={10}
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, ''))}
              placeholder="10-આંકડાનો મોબાઇલ નંબર"
              className="w-full min-h-[46px] px-4 py-3 bg-stone-50 border border-stone-300 focus:bg-white focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 rounded-xl text-base md:text-sm font-bold font-mono outline-none transition-all"
            />
          </div>
        </div>

        {/* Couple Photo Upload */}
        <div>
          <label className="block text-xs font-bold text-stone-700 mb-1.5">
            યુગલ ફોટો (Couple Photograph) *
          </label>
          <input
            type="file"
            ref={fileInputRef}
            accept="image/*"
            onChange={handlePhotoSelect}
            className="hidden"
          />

          {photoPreview ? (
            <div className="relative rounded-2xl overflow-hidden border-2 border-rose-300 p-3 bg-rose-50/50 flex items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photoPreview}
                alt="Couple Preview"
                className="w-20 h-24 object-cover rounded-xl shadow-xs shrink-0"
              />
              <div className="space-y-1.5">
                <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                  <CheckIcon className="w-4 h-4 text-emerald-600" />
                  <span>ફોટો પસંદ થઈ ગયો છે!</span>
                </span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[36px] px-3 py-1 bg-white hover:bg-rose-100 border border-rose-200 rounded-xl text-xs text-rose-700 hover:text-rose-800 font-bold inline-flex items-center cursor-pointer transition-colors"
                >
                  બીજો ફોટો પસંદ કરો (Change)
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full border-2 border-dashed border-stone-300 hover:border-rose-400 rounded-2xl p-6 text-center cursor-pointer transition-colors bg-stone-50 hover:bg-rose-50/40 group flex flex-col items-center justify-center"
            >
              <CameraIcon className="w-8 h-8 text-stone-400 group-hover:text-rose-500 mx-auto mb-2 transition-colors" />
              <span className="text-xs font-bold text-stone-700 block">
                પતિ-પત્ની બંનેનો સાથે ફોટો અપલોડ કરો
              </span>
              <span className="text-[11px] text-stone-400 mt-1 block">
                (Click to select couple photo from gallery or camera)
              </span>
            </button>
          )}
        </div>

        {/* Submit Button */}
        <div className="pt-2">
          <button
            type="submit"
            disabled={submitting}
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
                <span>VIP પાસ માટે વિનંતી કરો (Submit VIP Request)</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
