'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Book3DViewer } from './components/Book3DViewer';
import { BookCheckoutDrawer } from './components/BookCheckoutDrawer';
import {
  CheckCircleIcon,
  TruckIcon,
  ShieldCheckIcon,
  PhoneIcon,
  WhatsappIcon,
  SearchIcon,
  ChevronRightIcon,
  StarIcon,
  HeartIcon
} from '../../components/Icons';
import { OFFICIAL_HELPLINE } from '@/constants/helpline';

export const BookLandingPage: React.FC = () => {
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [trackingIdInput, setTrackingIdInput] = useState('');

  const handleTrackingLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = trackingIdInput.trim().toUpperCase();
    if (clean) {
      window.location.href = `/book/track/${clean}`;
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-stone-900 font-sans selection:bg-rose-500/20 selection:text-rose-900">
      {/* 1. Header Navigation */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-stone-200/80 px-4 sm:px-6 lg:px-8 py-3.5 shadow-2xs">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 group">
            <img
              src="/logo.png"
              alt="Ek Duje Ke Liye Logo"
              className="h-8 sm:h-9 w-auto object-contain transition-transform group-hover:scale-105"
            />
            <div>
              <span className="text-sm sm:text-base font-black tracking-tight text-stone-900 uppercase block leading-tight">
                Ek Duje Ke Liye
              </span>
              <span className="text-[10px] text-rose-700 font-bold uppercase tracking-wider block">
                Official Book Publication
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="hidden sm:inline-flex items-center text-xs font-bold text-stone-600 hover:text-stone-900 px-3 py-1.5 rounded-lg hover:bg-stone-100 transition-colors"
            >
              મુખ્ય પેજ (Home)
            </Link>

            <button
              type="button"
              onClick={() => setIsCheckoutOpen(true)}
              className="px-4 sm:px-5 py-2 bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-700 hover:to-rose-800 text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-xs transition-all cursor-pointer transform active:scale-95"
            >
              ઓર્ડર કરો (₹199)
            </button>
          </div>
        </div>
      </header>

      {/* 2. Hero Editorial Section */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-14 space-y-12 sm:space-y-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center">
          {/* Left Column: 3D Interactive Book Viewer */}
          <div className="lg:col-span-5 flex flex-col items-center">
            <div className="w-full max-w-sm p-4 bg-white/70 border border-stone-200/80 rounded-3xl shadow-sm flex flex-col items-center">
              <Book3DViewer />
              <div className="w-full mt-4 pt-3 border-t border-stone-200/60 flex items-center justify-between text-[11px] text-stone-500 font-semibold px-2">
                <span>ISBN: 978-81-955350-3-3</span>
                <span>ભાષા: ગુજરાતી</span>
              </div>
            </div>
          </div>

          {/* Right Column: Book Story & Details */}
          <div className="lg:col-span-7 space-y-6">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold uppercase tracking-wider mb-2">
                <span>પ્રકાશક: Genius Motivational Books &bull; માનસ</span>
              </div>
              <h1 className="text-2xl sm:text-4xl font-extrabold text-stone-900 tracking-tight leading-tight">
                'એક દૂજે કે લિયે' — દાંપત્ય જીવન પર સોનેરી સમજ આપતું પુસ્તક
              </h1>
              <p className="text-sm sm:text-base text-rose-700 font-bold mt-1">
                લેખક: મનીષ વઘાસિયા (માનસ) &bull; Relationship Coach
              </p>
            </div>

            {/* Official Blurb Card */}
            <div className="p-5 sm:p-6 bg-white border border-stone-200/90 rounded-2xl shadow-xs space-y-3.5 text-sm sm:text-base text-stone-700 leading-relaxed font-medium">
              <p>
                <strong>&lsquo;એક દૂજે કે લિયે&rsquo;</strong> પુસ્તક સંયુક્ત કુટુંબના સમન્વયથી લઈને બેડરૂમની આત્મીયતા સુધી, બાળઉછેરની ચિંતાઓથી લઈને આર્થિક આયોજન સુધી અને જીવનના કપરા પડકારો વચ્ચે એકબીજાનો અડગ હાથ પકડી રાખવાની જીવંત સંજીવની છે.
              </p>
              <p className="text-stone-600">
                જો તમે તમારા લગ્નજીવનને પ્રેમ અને આનંદથી માણવા ઇચ્છતા હો, અથવા લગ્નજીવનમાંથી ખોવાયેલો રોમાંચ પાછો લાવવા માંગતા હો, સંબંધોમાં ઊંડો વિશ્વાસ સીંચવા ઇચ્છતા હો, અને વૃદ્ધાવસ્થા સુધી એકબીજાની આંખોમાં એ જ પહેલો પ્રેમ જીવંત રાખવા માંગતા હો તો આ પુસ્તક તમારા માટે છે.
              </p>
              <p className="text-stone-600 text-xs sm:text-sm italic pt-1 border-t border-stone-100">
                &ldquo;તમે તમારા મિત્રો કે સગાં-વ્હાલાના લગ્નજીવનની પ્રસન્નતા વધારવા આ પુસ્તક ભેટ સ્વરૂપે (Wedding / Anniversary Gift) આપી શકો છો.&rdquo;
              </p>
            </div>

            {/* Pricing & Checkout Card */}
            <div className="p-5 bg-gradient-to-br from-rose-50/80 via-white to-amber-50/60 border-2 border-rose-200 rounded-2xl shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-baseline gap-2.5">
                    <span className="text-3xl sm:text-4xl font-black text-rose-700">₹199</span>
                    <span className="text-xs sm:text-sm text-stone-500 font-semibold line-through">₹299</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-extrabold uppercase">
                      વિશેષ છૂટ
                    </span>
                  </div>
                  <p className="text-xs text-stone-600 font-medium mt-1">
                    પુસ્તકની કિંમત માત્ર ₹199 &bull; સમગ્ર ભારતમાં 2-4 દિવસમાં સુરક્ષિત હોમ ડિલિવરી
                  </p>
                </div>

                <div className="flex items-center gap-2 text-xs text-stone-600">
                  <div className="flex items-center gap-1">
                    <TruckIcon className="w-4 h-4 text-stone-700" />
                    <span>ઝડપી કુરિયર</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <ShieldCheckIcon className="w-4 h-4 text-emerald-600" />
                    <span>સુરક્ષિત પેકિંગ</span>
                  </div>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setIsCheckoutOpen(true)}
                  className="w-full py-3.5 px-6 bg-gradient-to-r from-[#BE123C] to-[#E11D48] hover:from-[#E11D48] hover:to-[#F43F5E] text-white font-extrabold text-sm sm:text-base rounded-xl shadow-md hover:shadow-lg transition-all text-center cursor-pointer transform active:scale-98"
                >
                  ઓર્ડર કરો &bull; Order Your Copy Now (₹199)
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 3. Key Topics & Chapters */}
        <div className="space-y-6">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
              પુસ્તકમાં આવરી લેવાયેલા મુખ્ય વિષયો
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 font-medium mt-1">
              રોજબરોજના લગ્નજીવનના વાસ્તવિક પડકારો અને તેના વ્યવહારુ ઉકેલો
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {[
              {
                title: 'સંયુક્ત કુટુંબમાં સુમેળ',
                desc: 'સાસુ-સસરા અને સંયુક્ત પરિવાર સાથે સુમેળ રાખીને પણ પતિ-પત્નીની અંગત આત્મીયતા કેવી રીતે જાળવવી.'
              },
              {
                title: 'બેડરૂમની આત્મીયતા & રોમાંચ',
                desc: 'લગ્નના વર્ષો પછી પણ પહેલો રોમાંચ, લાગણીઓની આપ-લે અને શારીરિક-માનસિક નિકટતા જીવંત રાખવાની કળા.'
              },
              {
                title: 'મતભેદો અને સંવાદ',
                desc: 'ઝઘડા કે મતભેદને મનભેદ બનતા અટકાવવા માટે મધુર અને પારદર્શક સંવાદ કેળવવાની રીતો.'
              },
              {
                title: 'બાળઉછેરની ચિંતાઓ',
                desc: 'બાળકોના ઉછેર અને ભવિષ્યની જવાબદારીઓ વચ્ચે પતિ-પત્ની એકબીજાના પૂરક કેવી રીતે બની રહે.'
              },
              {
                title: 'નાણાકીય આયોજનમાં સાથ',
                desc: 'આર્થિક પડકારો, બચત અને ખર્ચના નિર્ણયોમાં જીવનસાથી સાથે સહયોગ અને વિશ્વાસનું વાતાવરણ.'
              },
              {
                title: 'આજીવન અડગ વિશ્વાસ',
                desc: 'વૃદ્ધાવસ્થા સુધી એકબીજાની આંખોમાં એ જ પહેલો પ્રેમ અને સન્માન અખંડ રાખવાની આધ્યાત્મિક સમજ.'
              }
            ].map((item, idx) => (
              <div
                key={idx}
                className="p-4 sm:p-5 bg-white border border-stone-200/90 rounded-2xl shadow-xs space-y-2 hover:border-rose-300 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <CheckCircleIcon className="w-4 h-4 text-rose-600 shrink-0" />
                  <h3 className="text-sm sm:text-base font-bold text-stone-900">{item.title}</h3>
                </div>
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed font-medium">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* 4. About the Author */}
        <div className="p-6 sm:p-8 bg-white border border-stone-200/90 rounded-3xl shadow-xs grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-4 flex justify-center">
            <div className="w-36 h-48 sm:w-44 sm:h-56 rounded-2xl overflow-hidden border-2 border-stone-200 shadow-md">
              <img
                src="/images/book/author-manish.jpg"
                alt="Manish Vaghasiya"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="md:col-span-8 space-y-3">
            <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-extrabold uppercase tracking-wider">
              લેખક પરિચય
            </span>
            <h3 className="text-xl sm:text-2xl font-black text-stone-900">
              મનીષ વઘાસિયા (માનસ)
            </h3>
            <p className="text-xs sm:text-sm font-semibold text-rose-700">
              સંબંધ માર્ગદર્શક (Relationship Coach) &bull; Ek Duje Ke Liye ફાઉન્ડર
            </p>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed font-medium">
              શ્રી મનીષ વઘાસિયાએ સમગ્ર ગુજરાતભરમાં 24થી વધુ હાઉસફુલ સેમિનારો દ્વારા હજારો દંપતીઓના લગ્નજીવનમાં નવો વિશ્વાસ, પ્રેમ અને સંવાદનું સિંચન કર્યું છે. તેમનું આ પુસ્તક વર્ષોના અનુભવ અને દંપતીઓના જીવનની વાસ્તવિક ઘટનાઓ પર આધારિત સોનેરી માર્ગદર્શિકા છે.
            </p>
          </div>
        </div>

        {/* 5. Reader Reviews & Community Feedback */}
        <div className="p-6 sm:p-8 bg-gradient-to-br from-amber-50/50 via-white to-rose-50/40 border border-stone-200/90 rounded-3xl shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-extrabold uppercase tracking-wider">
                વાંચકોનો પ્રતિભાવ &bull; Reader Reviews
              </span>
              <h3 className="text-xl sm:text-2xl font-black text-stone-900 mt-1">
                વાંચકોના હૃદયસ્પર્શી અનુભવ
              </h3>
              <p className="text-xs text-stone-600 font-medium mt-0.5">
                ગુજરાતના સેંકડો પરિવારો અને નવદંપતીઓ માટે દાંપત્યજીવનની સાચી દિશા
              </p>
            </div>

            <Link
              href="/book/feedback"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-stone-300 hover:border-rose-300 text-stone-800 hover:text-rose-800 text-xs font-bold rounded-xl transition shadow-2xs self-start sm:self-auto cursor-pointer"
            >
              <HeartIcon className="w-4 h-4 text-rose-600" />
              <span>તમારો પ્રતિભાવ આપો (Submit Review)</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                name: 'પરેશ અને વૈશાલી પટેલ',
                city: 'સુરત',
                topic: 'સંબંધોમાં સ્વસ્થ સંવાદ',
                quote: 'લગ્નના શરૂઆતના વર્ષોમાં જે નાની-નાની ગેરસમજ થતી હતી, તે આ પુસ્તક વાંચ્યા પછી શાંતિથી બેસીને ઉકેલતા શીખ્યા. દરેક નવદંપતીએ આ પુસ્તક વાંચવું જ જોઈએ.'
              },
              {
                name: 'ભાવિક સંઘવી',
                city: 'અમદાવાદ',
                topic: 'પ્રેમ, આદર અને પારસ્પરિક સમર્પણ',
                quote: 'મનીષભાઈના પુસ્તકની સૌથી મોટી ખાસિયત એ છે કે એમાં કોઈ મોટી ફિલોસોફી નથી, પણ આપણા ઘરમાં બનતી રોજીંદી વાતોનું સોનેરી માર્ગદર્શન છે.'
              },
              {
                name: 'જિગ્નેશ & અલ્પા રૂપાપરા',
                city: 'રાજકોટ',
                topic: 'દાંપત્ય જીવનના પડકારો અને ઉકેલ',
                quote: 'અમે અમારા સગાં-વ્હાલાંના લગ્નમાં પણ આ પુસ્તક ભેટ આપવાનું શરૂ કર્યું છે. સંબંધો સાચવવાની અદભુત પુસ્તિકા છે!'
              }
            ].map((rev, idx) => (
              <div
                key={idx}
                className="p-4 bg-white rounded-2xl border border-stone-200/80 shadow-2xs flex flex-col justify-between space-y-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center gap-1 text-amber-400">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <StarIcon key={s} className="w-3.5 h-3.5 fill-current" />
                    ))}
                  </div>
                  <p className="text-xs text-stone-700 leading-relaxed font-gujarati italic">
                    "{rev.quote}"
                  </p>
                </div>
                <div className="pt-2 border-t border-stone-100 flex items-center justify-between text-[11px]">
                  <div>
                    <span className="font-bold text-stone-900 block">{rev.name}</span>
                    <span className="text-stone-400 font-medium">{rev.city}</span>
                  </div>
                  <span className="text-[10px] text-rose-700 font-bold bg-rose-50 px-2 py-0.5 rounded-full">
                    વેરિફાઇડ રીડર
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 6. Existing Order Live Tracking Box */}
        <div className="p-6 bg-stone-100 border border-stone-200/80 rounded-2xl max-w-xl mx-auto text-center space-y-3">
          <h4 className="text-sm font-bold text-stone-900">
            શું તમે અગાઉ પુસ્તક ઓર્ડર કર્યું છે?
          </h4>
          <p className="text-xs text-stone-500 font-medium">
            તમારો Order ID (દા.ત. EDK-BK-10001) દાખલ કરીને લાઈવ કુરિયર ટ્રેકિંગ સ્ટેટસ જુઓ
          </p>
          <form onSubmit={handleTrackingLookup} className="flex gap-2 max-w-sm mx-auto">
            <input
              type="text"
              required
              value={trackingIdInput}
              onChange={(e) => setTrackingIdInput(e.target.value)}
              placeholder="EDK-BK-10001"
              className="flex-1 px-3.5 py-2 bg-white border border-stone-300 rounded-xl text-xs sm:text-sm uppercase font-mono focus:outline-none focus:border-rose-600"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <SearchIcon className="w-3.5 h-3.5" />
              <span>ટ્રેક કરો</span>
            </button>
          </form>
        </div>
      </main>

      {/* 6. Footer */}
      <footer className="mt-16 border-t border-stone-200 bg-white py-8 px-4 text-center text-xs text-stone-500 space-y-2">
        <p>&copy; {new Date().getFullYear()} Ek Duje Ke Liye &bull; All Rights Reserved.</p>
        <p>પુસ્તક સહાય હેલ્પલાઇન: {OFFICIAL_HELPLINE.display}</p>
      </footer>

      {/* Checkout Drawer */}
      <BookCheckoutDrawer
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
      />
    </div>
  );
};

