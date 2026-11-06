'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Book3DViewer } from '../../book/components/Book3DViewer';
import { BookCheckoutDrawer } from '../../book/components/BookCheckoutDrawer';
import {
  CheckCircleIcon,
  TruckIcon,
  ShieldCheckIcon,
  ChevronRightIcon
} from '../../../components/Icons';

export const BookShowcaseSection: React.FC = () => {
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);

  return (
    <section id="book-section" className="py-12 sm:py-20 relative overflow-hidden bg-gradient-to-b from-[#FAF9F6] via-white to-[#FAF9F6] border-y border-stone-200/80">
      {/* Background Luxury Ambient Glow */}
      <div className="absolute top-1/2 left-1/4 -translate-y-1/2 w-96 h-96 bg-rose-200/25 blur-3xl rounded-full pointer-events-none" />
      <div className="absolute top-1/3 right-1/4 -translate-y-1/2 w-80 h-80 bg-amber-200/20 blur-3xl rounded-full pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Section Header Badge */}
        <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-14">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold tracking-wide uppercase shadow-xs mb-3">
            <span>વિશેષ પ્રકાશન &bull; Relationship Guide</span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-stone-900 tracking-tight">
            દાંપત્ય જીવન પર સોનેરી સમજ આપતું પુસ્તક
          </h2>
          <p className="mt-2 text-sm sm:text-base text-stone-600 font-medium">
            સંબંધોમાં પરસ્પર પ્રેમ, આદર અને આત્મીયતાને આજીવન જીવંત રાખવા માટેનું સચોટ માર્ગદર્શન
          </p>
        </div>

        {/* Two-Column Grid: 3D Book on Left, Editorial Details on Right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Column: 3D Interactive Book Viewer */}
          <div className="lg:col-span-5 flex flex-col items-center">
            <Book3DViewer />
            <p className="text-[11px] text-stone-400 font-medium mt-3 text-center">
              &bull; 3D વ્યુમાં ફેરવીને મુખપૃષ્ઠ અને પાછળની વિગતો જુઓ &bull;
            </p>
          </div>

          {/* Right Column: Book Overview, Highlights & Direct Order */}
          <div className="lg:col-span-7 space-y-6">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="px-2.5 py-0.5 rounded-md bg-stone-900 text-white text-[11px] font-bold tracking-wider uppercase">
                  ISBN: 978-81-955350-3-3
                </span>
                <span className="text-xs text-stone-500 font-medium">લેખક: મનીષ વઘાસિયા (માનસ)</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-stone-900 leading-snug">
                'એક દૂજે કે લિયે' — સુખી લગ્નજીવનની અમૂલ્ય સંજીવની
              </h3>
            </div>

            {/* Official Back-Cover Blurb Extract */}
            <div className="p-4 sm:p-5 bg-stone-50 border border-stone-200/90 rounded-2xl relative">
              <div className="text-xs sm:text-sm text-stone-700 leading-relaxed space-y-2.5 font-medium">
                <p>
                  &lsquo;એક દૂજે કે લિયે&rsquo; પુસ્તક સંયુક્ત કુટુંબના સમન્વયથી લઈને બેડરૂમની આત્મીયતા સુધી, બાળઉછેરની ચિંતાઓથી લઈને આર્થિક આયોજન સુધી અને જીવનના કપરા પડકારો વચ્ચે એકબીજાનો અડગ હાથ પકડી રાખવાની જીવંત સંજીવની છે.
                </p>
                <p className="text-stone-600">
                  જો તમે તમારા લગ્નજીવનને પ્રેમ અને આનંદથી માણવા ઇચ્છતા હો, સંબંધોમાં ઊંડો વિશ્વાસ સીંચવા ઇચ્છતા હો, તો આ પુસ્તક તમારા માટે છે.
                </p>
              </div>
            </div>

            {/* 4 Core Life Lessons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-white border border-stone-200 shadow-xs">
                <CheckCircleIcon className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-stone-900">પરિવાર અને આત્મીયતા</h4>
                  <p className="text-[11px] text-stone-500 mt-0.5">સંયુક્ત કુટુંબમાં સુમેળ અને અંગત આત્મીયતાનું સંતુલન</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-white border border-stone-200 shadow-xs">
                <CheckCircleIcon className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-stone-900">રોમાંચ અને પ્રથમ પ્રેમ</h4>
                  <p className="text-[11px] text-stone-500 mt-0.5">વર્ષો પછી પણ એકબીજાની આંખોમાં એ જ પહેલો પ્રેમ</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-white border border-stone-200 shadow-xs">
                <CheckCircleIcon className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-stone-900">બાળઉછેર &amp; આર્થિક આયોજન</h4>
                  <p className="text-[11px] text-stone-500 mt-0.5">ચિંતાઓ વચ્ચે એકબીજાનો મજબૂત સાથ નિભાવવો</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-white border border-stone-200 shadow-xs">
                <CheckCircleIcon className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-stone-900">શ્રેષ્ઠ ભેટ (Gift Edition)</h4>
                  <p className="text-[11px] text-stone-500 mt-0.5">એનિવર્સરી કે મિત્રોના લગ્ન પ્રસંગે આપવા જેવી ભેટ</p>
                </div>
              </div>
            </div>

            {/* Pricing & Order CTA Card */}
            <div className="p-4 sm:p-5 bg-white border-2 border-rose-200 rounded-2xl shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl sm:text-3xl font-black text-rose-700">₹199</span>
                    <span className="text-xs text-stone-500 font-medium">
                      (હાર્ડકોપી પુસ્તક &bull; મર્યાદિત નકલો)
                    </span>
                  </div>
                  <p className="text-xs text-stone-600 font-medium mt-0.5">
                    સમગ્ર ગુજરાત અને ભારતમાં તમારા ઘર સુધી સુરક્ષિત કુરિયર ડિલિવરી
                  </p>
                </div>

                <div className="flex items-center gap-3 text-xs text-stone-500">
                  <span className="inline-flex items-center gap-1">
                    <TruckIcon className="w-3.5 h-3.5 text-stone-600" />
                    <span>2-4 દિવસમાં ડિલિવરી</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheckIcon className="w-3.5 h-3.5 text-emerald-600" />
                    <span>સુરક્ષિત પેમેન્ટ</span>
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setIsCheckoutOpen(true)}
                  className="flex-1 py-3 px-6 bg-gradient-to-r from-[#BE123C] to-[#E11D48] hover:from-[#E11D48] hover:to-[#F43F5E] text-white font-extrabold text-sm sm:text-base rounded-xl shadow-md hover:shadow-lg transition-all text-center cursor-pointer transform active:scale-98"
                >
                  ઓર્ડર કરો &bull; Order Now (₹199)
                </button>

                <Link
                  href="/book"
                  className="py-3 px-5 bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-xs sm:text-sm rounded-xl transition-colors text-center inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>વિસ્તૃત વિગતો જુઓ</span>
                  <ChevronRightIcon className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Instant Checkout Drawer Modal */}
      <BookCheckoutDrawer
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
      />
    </section>
  );
};

