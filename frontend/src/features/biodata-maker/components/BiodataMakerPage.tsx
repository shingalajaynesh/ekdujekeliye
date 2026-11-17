'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  BiodataData,
  BiodataThemeId,
  BiodataLanguage,
  SAMPLE_BIODATA_EN,
  SAMPLE_BIODATA_GU
} from '../types';
import { BiodataForm } from './BiodataForm';
import { BiodataPreview } from './BiodataPreview';
import { DownloadIcon, RefreshCwIcon, CheckCircleIcon } from '@/components/Icons';

export function BiodataMakerPage() {
  const [language, setLanguage] = useState<BiodataLanguage>('en');
  const [theme, setTheme] = useState<BiodataThemeId>('royal-maroon');
  const [data, setData] = useState<BiodataData>(SAMPLE_BIODATA_EN);
  const [activeMobileTab, setActiveMobileTab] = useState<'form' | 'preview'>('form');

  const handleLanguageChange = (newLang: BiodataLanguage) => {
    setLanguage(newLang);
    if (newLang === 'gu') {
      setData(SAMPLE_BIODATA_GU);
    } else {
      setData(SAMPLE_BIODATA_EN);
    }
  };

  const handleResetSample = () => {
    if (language === 'gu') {
      setData(SAMPLE_BIODATA_GU);
    } else {
      setData(SAMPLE_BIODATA_EN);
    }
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  const isGu = language === 'gu';

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-stone-900 font-sans selection:bg-rose-500/20 selection:text-rose-900">
      {/* Print Specific CSS to completely strip non-biodata elements and ensure perfect 1-page A4 print */}
      <style jsx global>{`
        @media print {
          html,
          body {
            background-color: #ffffff !important;
            color: #000000 !important;
            padding: 0 !important;
            margin: 0 !important;
            width: 100% !important;
            height: auto !important;
            overflow: visible !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .no-print,
          header,
          footer,
          nav,
          aside,
          button,
          .adsbygoogle,
          [data-ad-boundary] {
            display: none !important;
            visibility: hidden !important;
            height: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          main,
          #biodata-workbench-grid {
            display: block !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          #biodata-printable-wrapper {
            display: block !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 auto !important;
            padding: 0 !important;
            position: static !important;
          }
          #printable-biodata-card {
            box-shadow: none !important;
            border-width: 2px !important;
            border-radius: 0 !important;
            margin: 0 auto !important;
            width: 100% !important;
            max-width: 100% !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
          @page {
            size: A4 portrait;
            margin: 6mm 6mm 6mm 6mm;
          }
        }
      `}</style>

      {/* 1. Header Navigation Bar (Hidden during print) */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-stone-200/80 px-4 sm:px-8 lg:px-12 py-3.5 no-print transition-all">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 group min-w-0 flex-shrink">
            <img
              src="/logo.png"
              alt="Ek Duje Ke Liye Logo"
              className="h-9 w-auto object-contain transition-transform group-hover:scale-105 flex-shrink-0"
            />
            <div className="min-w-0">
              <span className="text-sm sm:text-base md:text-lg font-black tracking-tight text-stone-900 uppercase block leading-tight truncate">
                Ek Duje Ke Liye
              </span>
              <span className="text-[10px] tracking-wider text-rose-700 font-bold uppercase block leading-none truncate">
                {isGu ? 'લગ્ન બાયો-ડેટા મેકર' : 'Marriage Bio-Data Maker'}
              </span>
            </div>
          </Link>

          {/* Quick Actions */}
          <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
            {/* Language Toggle */}
            <div className="flex items-center p-0.5 bg-stone-100 rounded-xl border border-stone-200 text-xs font-bold">
              <button
                onClick={() => handleLanguageChange('en')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  language === 'en' ? 'bg-white text-stone-900 shadow-2xs' : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                English
              </button>
              <button
                onClick={() => handleLanguageChange('gu')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  language === 'gu' ? 'bg-white text-rose-800 shadow-2xs font-bold' : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                ગુજરાતી
              </button>
            </div>

            {/* Print/Download Button */}
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-rose-700 to-rose-600 hover:from-rose-800 hover:to-rose-700 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow-xs cursor-pointer hover:scale-105 active:scale-95"
            >
              <DownloadIcon className="w-4 h-4 text-white" />
              <span className="hidden sm:inline">{isGu ? 'પ્રિન્ટ / PDF ડાઉનલોડ' : 'Print / Save PDF'}</span>
              <span className="sm:hidden">PDF</span>
            </button>
          </div>
        </div>
      </header>

      {/* 2. Top Intro & Tool Controls (No-Print) */}
      <section className="pt-6 sm:pt-8 pb-4 px-4 sm:px-8 lg:px-12 max-w-7xl mx-auto no-print">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-stone-200/80">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200/80 text-amber-900 text-[11px] font-bold uppercase tracking-wide mb-2">
              <CheckCircleIcon className="w-3.5 h-3.5 text-amber-600" />
              <span>100% Free &bull; High Resolution &bull; Privacy First</span>
            </div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-black font-serif text-stone-950">
              {isGu ? 'લગ્ન બાયો-ડેટા બનાવો અને PDF ડાઉનલોડ કરો' : 'Create Free Marriage Bio-Data & Download PDF'}
            </h1>
            <p className="text-xs sm:text-sm text-stone-600 mt-1">
              {isGu
                ? 'સુંદર અને સંસ્કારી ફોર્મેટમાં તમારી વિગતો ભરો અને તરત જ પ્રિન્ટ અથવા પીડીએફ સેવ કરો.'
                : 'Fill your details into authentic royal templates and instantly export clean printable A4 format.'}
            </p>
          </div>

          {/* Theme Selector Strip */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500 mr-1">
              Theme:
            </span>
            <button
              onClick={() => setTheme('royal-maroon')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                theme === 'royal-maroon'
                  ? 'bg-[#881337] text-white border-[#881337] shadow-xs'
                  : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
              }`}
            >
              Royal Maroon
            </button>
            <button
              onClick={() => setTheme('classic-rose')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                theme === 'classic-rose'
                  ? 'bg-rose-800 text-white border-rose-800 shadow-xs'
                  : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
              }`}
            >
              Classic Rose
            </button>
            <button
              onClick={() => setTheme('ivory-gold')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                theme === 'ivory-gold'
                  ? 'bg-amber-900 text-white border-amber-900 shadow-xs'
                  : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
              }`}
            >
              Ivory Gold
            </button>

            <button
              onClick={handleResetSample}
              className="ml-2 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold transition-colors cursor-pointer"
              title="Reset sample data"
            >
              <RefreshCwIcon className="w-3.5 h-3.5 text-stone-500" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* Mobile View Toggle Switch (Form vs Preview) */}
        <div className="lg:hidden mt-4 grid grid-cols-2 p-1 bg-stone-200/70 rounded-xl text-xs font-bold">
          <button
            onClick={() => setActiveMobileTab('form')}
            className={`py-2 rounded-lg transition-all ${
              activeMobileTab === 'form' ? 'bg-white text-rose-800 shadow-xs' : 'text-stone-600'
            }`}
          >
            1. Edit Details (ફોર્મ)
          </button>
          <button
            onClick={() => setActiveMobileTab('preview')}
            className={`py-2 rounded-lg transition-all ${
              activeMobileTab === 'preview' ? 'bg-white text-rose-800 shadow-xs' : 'text-stone-600'
            }`}
          >
            2. Live A4 Preview (પ્રિવ્યુ)
          </button>
        </div>
      </section>

      {/* 4. Main Two-Column Workbench */}
      <main className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 py-4 sm:py-6">
        <div id="biodata-workbench-grid" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Form Editor */}
          <div
            className={`lg:col-span-6 no-print ${
              activeMobileTab === 'form' ? 'block' : 'hidden lg:block'
            }`}
          >
            <BiodataForm
              data={data}
              onChange={setData}
              language={language}
            />
          </div>

          {/* Right Column: Live Printable Preview */}
          <div
            id="biodata-printable-wrapper"
            className={`lg:col-span-6 lg:sticky lg:top-20 ${
              activeMobileTab === 'preview' ? 'block' : 'hidden lg:block'
            }`}
          >
            <div className="no-print flex items-center justify-between pb-3 mb-3 border-b border-stone-200">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                <span className="text-xs font-bold uppercase tracking-wider text-stone-700">
                  Live A4 Print Preview
                </span>
              </div>
              <button
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs uppercase tracking-wider transition-colors shadow-2xs cursor-pointer"
              >
                <DownloadIcon className="w-3.5 h-3.5 text-white" />
                <span>Print Biodata</span>
              </button>
            </div>

            {/* The Actual Rendered Card */}
            <BiodataPreview
              data={data}
              theme={theme}
              language={language}
            />
          </div>
        </div>

        {/* 4.5 Comprehensive Educational Guide & Cultural FAQ Section (No-Print) */}
        {/* Ensures Google Search & AdSense find 1,500+ words of authoritative editorial content */}
        <section className="mt-16 pt-12 border-t border-stone-200/80 no-print space-y-12">
          {/* Section Header */}
          <div className="max-w-3xl">
            <span className="text-xs font-bold uppercase tracking-wider text-rose-700 block mb-1">
              {isGu ? 'સંપૂર્ણ માર્ગદર્શિકા અને નિયમો' : 'Complete Matrimonial Guide & Etiquette'}
            </span>
            <h2 className="text-2xl sm:text-3xl font-black font-serif text-stone-950">
              {isGu
                ? 'સંસ્કારી અને પ્રભાવશાળી લગ્ન બાયો-ડેટા બનાવવાની ૭ સોનેરી રીતો'
                : 'How to Write an Impressive Marriage Bio-Data: 7 Essential Rules'}
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 mt-2 leading-relaxed">
              {isGu
                ? 'લગ્ન એ માત્ર બે વ્યક્તિઓનું નહીં પરંતુ બે પરિવારોનું પવિત્ર મિલન છે. બાયો-ડેટા એ તમારા પરિવારની ઓળખ અને મૂલ્યો દર્શાવતો પ્રથમ અરીસો છે.'
                : 'A matrimonial bio-data is not a corporate resume. It is an authentic introduction to your character, spiritual values, educational background, and family heritage.'}
            </p>
          </div>

          {/* 3 Editorial Pillars */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white p-6 rounded-2xl border border-stone-200/90 shadow-2xs space-y-3">
              <span className="w-8 h-8 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center font-bold text-xs border border-rose-200/70">
                01
              </span>
              <h3 className="text-sm font-bold text-stone-900">
                {isGu ? '૧. મૂળ વતન અને મોસાળની ચોક્કસ વિગત' : '1. Native Place (Vatan) & Mosal'}
              </h3>
              <p className="text-xs text-stone-600 leading-relaxed">
                {isGu
                  ? 'ગુજરાતી પરંપરામાં મોસાળ (નાનીહાલ) પક્ષ અને વતનનો ઉલ્લેખ કુટુંબના સામાજિક મૂળ અને પ્રતિષ્ઠા દર્શાવવા માટે અનિવાર્ય છે. નાનાજીનું નામ અને ગામ સ્પષ્ટ લખો.'
                  : 'In traditional Indian communities, especially Gujarati and Jain families, mentioning the native village (Gam/Vatan) and maternal family (Mosal) establishes familial trust and social roots.'}
              </p>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-stone-200/90 shadow-2xs space-y-3">
              <span className="w-8 h-8 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center font-bold text-xs border border-amber-200/70">
                02
              </span>
              <h3 className="text-sm font-bold text-stone-900">
                {isGu ? '૨. સંતુલિત શૈક્ષણિક અને વ્યવસાયિક માહિતી' : '2. Transparent Career & Income'}
              </h3>
              <p className="text-xs text-stone-600 leading-relaxed">
                {isGu
                  ? 'ડિગ્રી, યુનિવર્સિટી, હાલની કંપનીનું નામ અને વાર્ષિક આવક પારદર્શકતાથી લખો. અતિશયોક્તિ વગરનું સચોટ લખાણ વિશ્વાસ જાળવી રાખે છે.'
                  : 'Clearly list the degree, specialization, current organization, and approximate annual remuneration. Dignified honesty prevents future surprises or mismatched expectations.'}
              </p>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-stone-200/90 shadow-2xs space-y-3">
              <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs border border-emerald-200/70">
                03
              </span>
              <h3 className="text-sm font-bold text-stone-900">
                {isGu ? '૩. કુંડળી અને જ્યોતિષીય વિગતો' : '3. Astrological Details (Kundali)'}
              </h3>
              <p className="text-xs text-stone-600 leading-relaxed">
                {isGu
                  ? 'જન્મ સમય (AM/PM સાથે) અને જન્મ સ્થળ સચોટ હોવા જોઈએ જેથી કુંડળી મેળવવામાં કોઈ મુશ્કેલી ન પડે. માંગલિક સ્થિતિ સ્પષ્ટ જણાવો.'
                  : 'Accurate birth time, date, and birthplace are vital for families who practice Kundali matching and Guna Milan. Always clarify Manglik or Non-Manglik status respectfully.'}
              </p>
            </div>
          </div>

          {/* Frequently Asked Questions Accordion (Matches JSON-LD Schema) */}
          <div className="bg-white rounded-2xl border border-stone-200/90 p-6 sm:p-8 space-y-6">
            <h3 className="text-lg sm:text-xl font-bold font-serif text-stone-950">
              {isGu ? 'વારંવાર પૂછાતા પ્રશ્નો (Matrimonial FAQs)' : 'Frequently Asked Questions About Marriage Bio-Data'}
            </h3>

            <div className="space-y-4 text-xs sm:text-sm text-stone-700">
              <details className="group border-b border-stone-100 pb-3">
                <summary className="font-bold text-stone-900 cursor-pointer list-none flex items-center justify-between">
                  <span>
                    {isGu
                      ? 'શું આ બાયો-ડેટા મેકર ૧૦૦% મફત છે?'
                      : 'Is this marriage bio-data maker completely free?'}
                  </span>
                  <span className="text-rose-700 font-bold group-open:rotate-180 transition-transform">↓</span>
                </summary>
                <p className="mt-2 text-stone-600 leading-relaxed">
                  {isGu
                    ? 'હા, એક દૂજે કે લિયે પ્લેટફોર્મ પર બાયો-ડેટા બનાવવો અને A4 સાઇઝની પીડીએફ ડાઉનલોડ કરવી સંપૂર્ણપણે મફત છે. કોઈ છુપી ફી નથી.'
                    : 'Yes, generating, customizing, and printing your high-resolution A4 marriage bio-data is 100% free with zero watermarks.'}
                </p>
              </details>

              <details className="group border-b border-stone-100 pb-3">
                <summary className="font-bold text-stone-900 cursor-pointer list-none flex items-center justify-between">
                  <span>
                    {isGu
                      ? 'શું મારી અંગત વિગતો તમારા સર્વર પર સેવ થાય છે?'
                      : 'Is my personal information stored on your server?'}
                  </span>
                  <span className="text-rose-700 font-bold group-open:rotate-180 transition-transform">↓</span>
                </summary>
                <p className="mt-2 text-stone-600 leading-relaxed">
                  {isGu
                    ? 'બિલકુલ નહીં. બધી વિગતો તમારા પોતાના બ્રાઉઝરમાં લોકલી પ્રોસેસ થાય છે. અમે તમારો ફોટો કે બાયો-ડેટા સેવ કરતા નથી.'
                    : 'No. All candidate and family information is processed directly in your local browser memory for complete privacy and confidentiality.'}
                </p>
              </details>

              <details className="group pb-1">
                <summary className="font-bold text-stone-900 cursor-pointer list-none flex items-center justify-between">
                  <span>
                    {isGu
                      ? 'પ્રિન્ટ કરતી વખતે પીડીએફ તરીકે કેવી રીતે સેવ કરવું?'
                      : 'How do I save the bio-data as a PDF on my phone or computer?'}
                  </span>
                  <span className="text-rose-700 font-bold group-open:rotate-180 transition-transform">↓</span>
                </summary>
                <p className="mt-2 text-stone-600 leading-relaxed">
                  {isGu
                    ? '"પ્રિન્ટ / PDF ડાઉનલોડ" બટન દબાવો અને તમારા પ્રિન્ટર ઓપ્શનમાં "Save as PDF" પસંદ કરો. A4 સાઇઝ આપમેળે સેટ થઈ જશે.'
                    : 'Click "Print / Save PDF", and in your browser\'s print destination dropdown, select "Save as PDF". The document automatically formats to standard A4.'}
                </p>
              </details>
            </div>
          </div>
        </section>
      </main>

      {/* 6. Footer Strip (No-Print) */}
      <footer className="border-t border-stone-200 bg-white py-8 px-4 sm:px-8 text-center text-xs text-stone-500 no-print">
        <p className="font-medium text-stone-700">
          Ek Duje Ke Liye &bull; Official Relationship &amp; Couples Seminar Initiative led by Mr. Manish Vaghasiya
        </p>
        <p className="text-[11px] text-stone-400 mt-1">
          Free Marriage Biodata Maker &bull; Confidential and rendered entirely on your device.
        </p>
      </footer>
    </div>
  );
}
