'use client';

import React, { ChangeEvent, FormEvent, RefObject } from 'react';
import Link from 'next/link';
import {
  CameraIcon,
  TicketIcon,
  ShieldCheckIcon,
  AlertTriangleIcon,
  SparklesIcon
} from '../../../components/Icons';

interface RegistrationFormProps {
  isClosed: boolean;
  isEarlyReg: boolean;
  price: number;
  submitting: boolean;
  errorMessage: string | null;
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
  couplePhotoPreview: string | null;
  handlePhotoChange: (e: ChangeEvent<HTMLInputElement>) => void;
  fileInputRef: RefObject<HTMLInputElement | null>;
  handleSubmit: (e: FormEvent) => void;
}

export function RegistrationForm({
  isClosed,
  isEarlyReg,
  price,
  submitting,
  errorMessage,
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
  couplePhotoPreview,
  handlePhotoChange,
  fileInputRef,
  handleSubmit
}: RegistrationFormProps) {
  return (
    <div className="lg:col-span-7 bg-white border border-stone-200/90 rounded-3xl p-6 md:p-8 shadow-xl space-y-6">
      <div>
        <h2 className="text-xl md:text-2xl font-extrabold text-stone-900">
          {isEarlyReg ? 'Early Registration' : 'Couple Seminar Registration'}
        </h2>
        <p className="text-xs text-stone-600 mt-1 font-medium">
          {isEarlyReg
            ? 'Fill in your details now. Payment link will be sent to your WhatsApp once online payment opens.'
            : 'Fill in your details to register and reserve your official couple pass.'}
        </p>
        <div className="mt-3 p-3 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-700 font-medium">
          You are registering for Ek Duje Ke Liye couple program conducted by Manish Vaghasiya.
        </div>
      </div>

      {isClosed ? (
        <div className="p-6 bg-red-50 border border-red-200 rounded-2xl text-center space-y-3">
          <h3 className="text-lg font-bold text-red-700">Registration Closed / Housefull</h3>
          <p className="text-xs text-stone-600 leading-relaxed font-medium">
            Online registrations for this batch are currently full. Please explore other upcoming dates on our homepage.
          </p>
          <Link href="/" className="inline-block text-xs font-bold text-rose-700 hover:underline pt-2">
            View Other Upcoming Events →
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {errorMessage && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs font-semibold">
              {errorMessage}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
            <div>
              <label className="text-xs font-bold text-stone-700 block mb-1.5">
                પાર્ટનર ૧ / પતિનું નામ (Partner 1 / Husband&apos;s Name) *
              </label>
              <input
                type="text"
                required
                value={husbandName}
                onChange={(e) => setHusbandName(e.target.value)}
                placeholder="e.g. Ramesh"
                className="w-full bg-stone-50 border border-stone-300 focus:bg-white focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 rounded-xl px-4 py-3 text-base text-stone-900 outline-none transition-all"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-stone-700 block mb-1.5">
                પાર્ટનર ૨ / પત્નીનું નામ (Partner 2 / Wife&apos;s Name) *
              </label>
              <input
                type="text"
                required
                value={wifeName}
                onChange={(e) => setWifeName(e.target.value)}
                placeholder="e.g. Geeta"
                className="w-full bg-stone-50 border border-stone-300 focus:bg-white focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 rounded-xl px-4 py-3 text-base text-stone-900 outline-none transition-all"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
            <div>
              <label className="text-xs font-bold text-stone-700 block mb-1.5">
                અટક (Surname) *
              </label>
              <input
                type="text"
                required
                value={surname}
                onChange={(e) => setSurname(e.target.value)}
                placeholder="e.g. Patel"
                className="w-full bg-stone-50 border border-stone-300 focus:bg-white focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 rounded-xl px-4 py-3 text-base text-stone-900 outline-none transition-all"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-stone-700 block mb-1.5">
                મોબાઇલ નંબર (10-Digit Mobile) *
              </label>
              <input
                type="tel"
                required
                maxLength={10}
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, ''))}
                placeholder="e.g. 9876543210"
                className="w-full bg-stone-50 border border-stone-300 focus:bg-white focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 rounded-xl px-4 py-3 text-base text-stone-900 outline-none transition-all"
              />
            </div>
          </div>

          {/* Couple Photo Upload */}
          <div>
            <label className="text-xs font-bold text-stone-700 block mb-1.5">
              કપલ ફોટો (Couple Photograph for Pass) *
            </label>
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-stone-300 hover:border-rose-400 rounded-2xl p-4 text-center cursor-pointer transition-all bg-stone-50 hover:bg-white flex flex-col items-center justify-center min-h-[120px]"
            >
              {couplePhotoPreview ? (
                <div className="flex items-center gap-4">
                  <img
                    src={couplePhotoPreview}
                    alt="Couple Preview"
                    className="w-20 h-20 object-cover rounded-xl border border-rose-300 shadow-md"
                  />
                  <div className="text-left">
                    <span className="text-xs font-bold text-rose-700 block">Photo Selected ✓</span>
                    <span className="text-[11px] text-stone-500 font-medium">Click here to change photo</span>
                  </div>
                </div>
              ) : (
                <div className="space-y-1">
                  <CameraIcon className="w-8 h-8 text-rose-500 mx-auto" />
                  <span className="text-xs font-bold text-stone-800 block">Click to select Couple Photo</span>
                  <span className="text-[11px] text-stone-500">JPG, PNG (Front facing couple photo)</span>
                </div>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="hidden"
              />
            </div>
          </div>

          <label className="flex items-start gap-3 p-3.5 bg-stone-50 border border-stone-200 rounded-2xl text-xs text-stone-700 cursor-pointer">
            <input
              type="checkbox"
              checked={whatsappOptIn}
              onChange={(e) => setWhatsappOptIn(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-stone-300 text-rose-600 focus:ring-rose-500"
            />
            <span className="leading-relaxed font-medium">
              I agree to receive registration, payment, digital pass and event-related updates on WhatsApp.
            </span>
          </label>

          {/* Early Registration Clarification Box */}
          {isEarlyReg && (
            <div className="p-3.5 bg-rose-50/80 border border-rose-200 rounded-2xl text-xs text-stone-800 space-y-1.5">
              <div className="font-extrabold text-rose-900 flex items-center gap-1.5">
                <SparklesIcon className="w-4 h-4 text-rose-700 flex-shrink-0" />
                <span>Early Registration Clarification:</span>
              </div>
              <p className="text-[11px] text-stone-700 leading-relaxed font-medium">
                <strong>English:</strong> By registering now, I understand that this is an early registration and my seat will be confirmed only after successful payment.
              </p>
              <p className="text-[11px] text-stone-700 leading-relaxed font-medium">
                <strong>ગુજરાતી:</strong> હું સમજું છું કે આ વહેલી નોંધણી છે અને સફળ પેમેન્ટ થયા પછી જ મારી સીટ કન્ફર્મ થશે.
              </p>
            </div>
          )}

          {/* Non-Refundable & Non-Transferable Warning Box */}
          <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl text-center space-y-1.5">
            <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-amber-900">
              <AlertTriangleIcon className="w-4 h-4 text-amber-600 flex-shrink-0" />
              <span>Non-Refundable &amp; No Event Transfer Policy</span>
            </div>
            <p className="text-[11px] text-amber-800 leading-relaxed font-medium">
              સેમિનાર ફી 100% નોન-રિફંડેબલ છે અને આગામી ઇવેન્ટમાં ટ્રાન્સફર થશે નહીં. જો તમે ન આવી શકો તો તમારી જાતે અન્ય કપલને પાસ આપી શકો છો (ઓર્ગેનાઇઝર દ્વારા ટ્રાન્સફર નહીં થાય, અને પર્સનલાઇઝ્ડ ગિફ્ટ/ફોટો નવા કપલના નામથી મળશે નહીં).
            </p>
          </div>

          {/* Submit CTA */}
          <div className="pt-2 space-y-3">
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-4 bg-gradient-to-r from-rose-600 via-rose-500 to-amber-600 hover:from-rose-700 hover:to-amber-700 disabled:opacity-50 text-white font-extrabold rounded-2xl transition-all shadow-xl shadow-rose-600/25 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
            >
              {submitting ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>{isEarlyReg ? 'Submitting Registration...' : 'Processing Order...'}</span>
                </>
              ) : (
                <>
                  <span>{isEarlyReg ? 'Complete Registration (હમણાં નોંધણી કરો)' : `Pay ₹${price} & Register for Seminar`}</span>
                  <TicketIcon className="w-4 h-4" />
                </>
              )}
            </button>

            <div className="flex items-center justify-center gap-2 text-[11px] text-stone-500 font-medium">
              <ShieldCheckIcon className="w-3.5 h-3.5 text-stone-500" />
              <span>256-Bit SSL Encrypted</span>
              <span>&bull;</span>
              <span>{isEarlyReg ? 'Payment Opens Shortly' : 'Powered by Razorpay'}</span>
              <span>&bull;</span>
              <span>{isEarlyReg ? 'WhatsApp Updates' : 'Instant Digital Pass'}</span>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
