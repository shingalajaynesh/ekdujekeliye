'use client';

import React from 'react';
import { BiodataData, BiodataThemeId, BiodataLanguage } from '../types';

interface BiodataPreviewProps {
  data: BiodataData;
  theme: BiodataThemeId;
  language: BiodataLanguage;
}

export function BiodataPreview({ data, theme, language }: BiodataPreviewProps) {
  const isGu = language === 'gu';

  // Theme Styling Configurations
  const themeStyles = {
    'royal-maroon': {
      outerBorder: 'border-4 border-[#881337] ring-1 ring-[#D97706]/60',
      innerBorder: 'border-2 border-[#D97706]/40',
      headerBg: 'bg-[#881337] text-white',
      accentColor: 'text-[#881337]',
      accentBg: 'bg-[#881337]/5',
      sectionHeading: 'bg-gradient-to-r from-[#881337]/10 via-[#881337]/5 to-transparent text-[#881337] border-l-4 border-[#881337]',
      labelColor: 'text-stone-600',
      valueColor: 'text-stone-900',
      cardBg: 'bg-white'
    },
    'classic-rose': {
      outerBorder: 'border-4 border-rose-800 ring-1 ring-rose-400/50',
      innerBorder: 'border border-rose-300',
      headerBg: 'bg-gradient-to-r from-rose-900 via-rose-800 to-rose-900 text-white',
      accentColor: 'text-rose-800',
      accentBg: 'bg-rose-50',
      sectionHeading: 'bg-rose-50 text-rose-900 border-l-4 border-rose-700',
      labelColor: 'text-stone-600',
      valueColor: 'text-stone-900',
      cardBg: 'bg-white'
    },
    'ivory-gold': {
      outerBorder: 'border-4 border-amber-700 ring-1 ring-amber-500/40',
      innerBorder: 'border border-amber-400/60',
      headerBg: 'bg-gradient-to-r from-amber-900 via-amber-800 to-amber-900 text-white',
      accentColor: 'text-amber-900',
      accentBg: 'bg-amber-50/50',
      sectionHeading: 'bg-amber-100/60 text-amber-950 border-l-4 border-amber-600',
      labelColor: 'text-stone-600',
      valueColor: 'text-stone-950',
      cardBg: 'bg-[#FFFDF9]'
    }
  }[theme];

  const labels = isGu
    ? {
      personalSection: 'વ્યક્તિગત વિગત (Personal Details)',
      fullName: 'પૂરું નામ',
      gender: 'જાતિ',
      birthDate: 'જન્મ તારીખ',
      birthTime: 'જન્મ સમય',
      birthPlace: 'જન્મ સ્થળ',
      height: 'ઊંચાઈ',
      weight: 'વજન',
      complexion: 'રંગ / વર્ણ',
      bloodGroup: 'બ્લડ ગ્રુપ',
      rashi: 'રાશિ',
      nakshatra: 'નક્ષત્ર',
      gotra: 'ગોત્ર / શાખ',
      educationSection: 'શિક્ષણ અને કારકિર્દી (Education & Career)',
      education: 'શિક્ષણ / ડિગ્રી',
      occupation: 'નોકરી / વ્યવસાય',
      annualIncome: 'વાર્ષિક આવક',
      currentCity: 'હાલનું રહેઠાણ',
      familySection: 'કૌટુંબિક વિગત (Family Background)',
      fatherName: 'પિતાશ્રીનું નામ',
      fatherOccupation: 'પિતાશ્રીનો વ્યવસાય',
      motherName: 'માતાશ્રીનું નામ',
      motherOccupation: 'માતાશ્રીનો વ્યવસાય',
      familyType: 'કુટુંબનો પ્રકાર',
      nativePlace: 'મૂળ વતન (ગામ)',
      mosalPlace: 'મોસાળ પક્ષ (નાનીહાલ)',
      siblingsSection: 'ભાઈ - બહેનની વિગત (Siblings)',
      brothers: 'ભાઈઓ',
      sisters: 'બહેનો',
      contactSection: 'સંપર્ક વિગત (Contact Details)',
      contactPerson: 'સંપર્ક વ્યક્તિ',
      contactNumber: 'મોબાઈલ નંબર',
      alternateNumber: 'અન્ય નંબર',
      email: 'ઈમેલ',
      address: 'રહેઠાણનું સરનામું',
      expectationsSection: 'અપેક્ષા (Partner Expectations)'
    }
    : {
      personalSection: 'Personal Details',
      fullName: 'Full Name',
      gender: 'Gender',
      birthDate: 'Date of Birth',
      birthTime: 'Time of Birth',
      birthPlace: 'Place of Birth',
      height: 'Height',
      weight: 'Weight',
      complexion: 'Complexion',
      bloodGroup: 'Blood Group',
      rashi: 'Rashi (Zodiac)',
      nakshatra: 'Nakshatra',
      gotra: 'Gotra / Caste',
      educationSection: 'Education & Career',
      education: 'Education',
      occupation: 'Occupation',
      annualIncome: 'Annual Income',
      currentCity: 'Current City',
      familySection: 'Family Background',
      fatherName: "Father's Name",
      fatherOccupation: "Father's Occupation",
      motherName: "Mother's Name",
      motherOccupation: "Mother's Occupation",
      familyType: 'Family Type',
      nativePlace: 'Native Place (Vatan)',
      mosalPlace: 'Maternal Family (Mosal)',
      siblingsSection: 'Siblings',
      brothers: 'Brothers',
      sisters: 'Sisters',
      contactSection: 'Contact Information',
      contactPerson: 'Contact Person',
      contactNumber: 'Contact Number',
      alternateNumber: 'Alternate Number',
      email: 'Email Address',
      address: 'Residential Address',
      expectationsSection: 'Partner Expectations'
    };

  return (
    <div
      id="printable-biodata-card"
      style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}
      className={`w-full max-w-[760px] mx-auto p-4 sm:p-7 md:p-9 print:p-3 print:m-0 print:w-full print:max-w-none print:shadow-none print:border-2 print:rounded-none ${themeStyles.cardBg} ${themeStyles.outerBorder} rounded-2xl shadow-md text-stone-900 transition-all font-sans relative`}
    >
      {/* Ornamental Inner Border */}
      <div
        style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}
        className={`p-4 sm:p-6 md:p-8 print:p-2.5 print:border ${themeStyles.innerBorder} rounded-xl`}
      >
        {/* 1. Auspicious Header Banner */}
        <div className="text-center pb-3 mb-4 print:pb-1.5 print:mb-2 border-b border-stone-200/80">
          <p className="text-xs sm:text-sm print:text-[11px] font-bold tracking-widest uppercase text-[#D97706] mb-0.5 font-serif">
            {data.headingTitle || '|| શ્રી ગણેશાય નમઃ ||'}
          </p>
          <h2 className={`text-xl sm:text-2xl md:text-3xl print:text-lg font-black font-serif uppercase tracking-wider ${themeStyles.accentColor}`}>
            {data.subHeading || 'Marriage Bio-Data'}
          </h2>
          <div className="flex items-center justify-center gap-2 mt-1 print:hidden">
            <span className="h-0.5 w-12 bg-amber-500/50"></span>
            <span className="text-amber-600 text-xs font-bold">&#9670; &#10022; &#9670;</span>
            <span className="h-0.5 w-12 bg-amber-500/50"></span>
          </div>
        </div>

        {/* 2. Top Profile Row: Name & Optional Photo */}
        <div className="flex flex-col-reverse sm:flex-row items-center sm:items-start justify-between gap-3 mb-4 pb-4 print:mb-2 print:pb-2 border-b border-stone-200/60">
          <div className="flex-1 text-center sm:text-left">
            <span className="text-[11px] print:text-[9px] font-bold uppercase tracking-wider text-stone-500 block">
              {labels.fullName}
            </span>
            <h1 className="text-xl sm:text-2xl md:text-3xl print:text-base font-black font-serif text-stone-950 mt-0.5 leading-tight">
              {data.fullName || 'Candidate Full Name'}
            </h1>
            <p className="text-xs sm:text-sm print:text-[11px] font-semibold text-stone-600 mt-0.5">
              {data.education} {data.occupation ? `• ${data.occupation}` : ''}
            </p>
            {data.currentCity && (
              <p className="text-xs print:text-[10px] text-stone-500 mt-0.5">
                {labels.currentCity}: <span className="font-semibold text-stone-800">{data.currentCity}</span>
              </p>
            )}
          </div>

          {data.photoUrl && (
            <div className="w-20 h-24 sm:w-24 sm:h-28 print:w-16 print:h-20 rounded-xl print:rounded-md overflow-hidden border-2 border-amber-600/60 shadow-xs flex-shrink-0 bg-stone-100">
              <img
                src={data.photoUrl}
                alt={data.fullName}
                className="w-full h-full object-cover"
              />
            </div>
          )}
        </div>

        {/* 3. Section: Personal Details */}
        <div className="mb-4 print:mb-2">
          <h3
            style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}
            className={`text-xs sm:text-sm print:text-[11px] print:py-0.5 print:px-2 print:mb-1 font-bold uppercase tracking-wider px-3 py-1.5 rounded-r-md mb-2 ${themeStyles.sectionHeading}`}
          >
            {labels.personalSection}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 print:gap-x-4 print:gap-y-0.5 text-xs sm:text-[13px] print:text-[10px]">
            <div className="flex items-baseline justify-between gap-2 py-0.5 border-b border-stone-100">
              <span className={`shrink-0 ${themeStyles.labelColor}`}>{labels.birthDate}:</span>
              <span className={`font-semibold text-right min-w-0 break-words ${themeStyles.valueColor}`}>{data.birthDate || '—'}</span>
            </div>
            <div className="flex items-baseline justify-between gap-2 py-0.5 border-b border-stone-100">
              <span className={`shrink-0 ${themeStyles.labelColor}`}>{labels.birthTime}:</span>
              <span className={`font-semibold text-right min-w-0 break-words ${themeStyles.valueColor}`}>{data.birthTime || '—'}</span>
            </div>
            <div className="flex items-baseline justify-between gap-2 py-0.5 border-b border-stone-100">
              <span className={`shrink-0 ${themeStyles.labelColor}`}>{labels.birthPlace}:</span>
              <span className={`font-semibold text-right min-w-0 break-words ${themeStyles.valueColor}`}>{data.birthPlace || '—'}</span>
            </div>
            <div className="flex items-baseline justify-between gap-2 py-0.5 border-b border-stone-100">
              <span className={`shrink-0 ${themeStyles.labelColor}`}>{labels.height}:</span>
              <span className={`font-semibold text-right min-w-0 break-words ${themeStyles.valueColor}`}>{data.height || '—'}</span>
            </div>
            {data.weight && (
              <div className="flex items-baseline justify-between gap-2 py-0.5 border-b border-stone-100">
                <span className={`shrink-0 ${themeStyles.labelColor}`}>{labels.weight}:</span>
                <span className={`font-semibold text-right min-w-0 break-words ${themeStyles.valueColor}`}>{data.weight}</span>
              </div>
            )}
            <div className="flex items-baseline justify-between gap-2 py-0.5 border-b border-stone-100">
              <span className={`shrink-0 ${themeStyles.labelColor}`}>{labels.complexion}:</span>
              <span className={`font-semibold text-right min-w-0 break-words ${themeStyles.valueColor}`}>{data.complexion || '—'}</span>
            </div>
            <div className="flex items-baseline justify-between gap-2 py-0.5 border-b border-stone-100">
              <span className={`shrink-0 ${themeStyles.labelColor}`}>{labels.bloodGroup}:</span>
              <span className={`font-semibold text-right min-w-0 break-words ${themeStyles.valueColor}`}>{data.bloodGroup || '—'}</span>
            </div>
            {data.rashi && (
              <div className="flex items-baseline justify-between gap-2 py-0.5 border-b border-stone-100">
                <span className={`shrink-0 ${themeStyles.labelColor}`}>{labels.rashi}:</span>
                <span className={`font-semibold text-right min-w-0 break-words ${themeStyles.valueColor}`}>{data.rashi}</span>
              </div>
            )}
            {data.nakshatra && (
              <div className="flex items-baseline justify-between gap-2 py-0.5 border-b border-stone-100">
                <span className={`shrink-0 ${themeStyles.labelColor}`}>{labels.nakshatra}:</span>
                <span className={`font-semibold text-right min-w-0 break-words ${themeStyles.valueColor}`}>{data.nakshatra}</span>
              </div>
            )}
            {data.gotra && (
              <div className="flex items-baseline justify-between gap-2 py-0.5 border-b border-stone-100">
                <span className={`shrink-0 ${themeStyles.labelColor}`}>{labels.gotra}:</span>
                <span className={`font-semibold text-right min-w-0 break-words ${themeStyles.valueColor}`}>{data.gotra}</span>
              </div>
            )}
          </div>
        </div>

        {/* 4. Section: Education & Career */}
        <div className="mb-4 print:mb-2">
          <h3
            style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}
            className={`text-xs sm:text-sm print:text-[11px] print:py-0.5 print:px-2 print:mb-1 font-bold uppercase tracking-wider px-3 py-1.5 rounded-r-md mb-2 ${themeStyles.sectionHeading}`}
          >
            {labels.educationSection}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 print:gap-x-4 print:gap-y-0.5 text-xs sm:text-[13px] print:text-[10px]">
            <div className="flex items-baseline justify-between gap-3 py-0.5 border-b border-stone-100 col-span-full">
              <span className={`shrink-0 ${themeStyles.labelColor}`}>{labels.education}:</span>
              <span className={`font-semibold text-right min-w-0 break-words ${themeStyles.valueColor}`}>{data.education || '—'}</span>
            </div>
            <div className="flex items-baseline justify-between gap-3 py-0.5 border-b border-stone-100 col-span-full">
              <span className={`shrink-0 ${themeStyles.labelColor}`}>{labels.occupation}:</span>
              <span className={`font-semibold text-right min-w-0 break-words ${themeStyles.valueColor}`}>{data.occupation || '—'}</span>
            </div>
            {data.annualIncome && (
              <div className="flex items-baseline justify-between gap-3 py-0.5 border-b border-stone-100 col-span-full">
                <span className={`shrink-0 ${themeStyles.labelColor}`}>{labels.annualIncome}:</span>
                <span className={`font-semibold text-right min-w-0 break-words ${themeStyles.valueColor}`}>{data.annualIncome}</span>
              </div>
            )}
          </div>
        </div>

        {/* 5. Section: Family Details */}
        <div className="mb-4 print:mb-2">
          <h3
            style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}
            className={`text-xs sm:text-sm print:text-[11px] print:py-0.5 print:px-2 print:mb-1 font-bold uppercase tracking-wider px-3 py-1.5 rounded-r-md mb-2 ${themeStyles.sectionHeading}`}
          >
            {labels.familySection}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 print:gap-x-4 print:gap-y-0.5 text-xs sm:text-[13px] print:text-[10px]">
            <div className="flex items-baseline justify-between gap-3 py-0.5 border-b border-stone-100 col-span-full">
              <span className={`shrink-0 ${themeStyles.labelColor}`}>{labels.fatherName}:</span>
              <span className={`font-semibold text-right min-w-0 break-words ${themeStyles.valueColor}`}>
                {data.fatherName} {data.fatherOccupation ? `(${data.fatherOccupation})` : ''}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-3 py-0.5 border-b border-stone-100 col-span-full">
              <span className={`shrink-0 ${themeStyles.labelColor}`}>{labels.motherName}:</span>
              <span className={`font-semibold text-right min-w-0 break-words ${themeStyles.valueColor}`}>
                {data.motherName} {data.motherOccupation ? `(${data.motherOccupation})` : ''}
              </span>
            </div>
            {data.nativePlace && (
              <div className="flex items-baseline justify-between gap-3 py-0.5 border-b border-stone-100 col-span-full">
                <span className={`shrink-0 ${themeStyles.labelColor}`}>{labels.nativePlace}:</span>
                <span className={`font-semibold text-right min-w-0 break-words ${themeStyles.valueColor}`}>{data.nativePlace}</span>
              </div>
            )}
            {data.mosalPlace && (
              <div className="flex items-baseline justify-between gap-3 py-0.5 border-b border-stone-100 col-span-full">
                <span className={`shrink-0 ${themeStyles.labelColor}`}>{labels.mosalPlace}:</span>
                <span className={`font-semibold text-right min-w-0 break-words ${themeStyles.valueColor}`}>{data.mosalPlace}</span>
              </div>
            )}
            {data.brothersDetails && (
              <div className="flex items-baseline justify-between gap-3 py-0.5 border-b border-stone-100 col-span-full">
                <span className={`shrink-0 ${themeStyles.labelColor}`}>{labels.brothers}:</span>
                <span className={`font-semibold text-right min-w-0 break-words ${themeStyles.valueColor}`}>{data.brothersDetails}</span>
              </div>
            )}
            {data.sistersDetails && (
              <div className="flex items-baseline justify-between gap-3 py-0.5 border-b border-stone-100 col-span-full">
                <span className={`shrink-0 ${themeStyles.labelColor}`}>{labels.sisters}:</span>
                <span className={`font-semibold text-right min-w-0 break-words ${themeStyles.valueColor}`}>{data.sistersDetails}</span>
              </div>
            )}
          </div>
        </div>

        {/* 6. Section: Contact Details */}
        <div className="mb-4 print:mb-1.5">
          <h3
            style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}
            className={`text-xs sm:text-sm print:text-[11px] print:py-0.5 print:px-2 print:mb-1 font-bold uppercase tracking-wider px-3 py-1.5 rounded-r-md mb-2 ${themeStyles.sectionHeading}`}
          >
            {labels.contactSection}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 print:gap-x-4 print:gap-y-0.5 text-xs sm:text-[13px] print:text-[10px]">
            {data.contactPerson && (
              <div className="flex items-baseline justify-between gap-3 py-0.5 border-b border-stone-100 col-span-full">
                <span className={`shrink-0 ${themeStyles.labelColor}`}>{labels.contactPerson}:</span>
                <span className={`font-semibold text-right min-w-0 break-words ${themeStyles.valueColor}`}>{data.contactPerson}</span>
              </div>
            )}
            <div className="flex items-baseline justify-between gap-3 py-0.5 border-b border-stone-100">
              <span className={`shrink-0 ${themeStyles.labelColor}`}>{labels.contactNumber}:</span>
              <span className={`font-bold text-right min-w-0 ${themeStyles.valueColor}`}>{data.contactNumber || '—'}</span>
            </div>
            {data.alternateNumber && (
              <div className="flex items-baseline justify-between gap-3 py-0.5 border-b border-stone-100">
                <span className={`shrink-0 ${themeStyles.labelColor}`}>{labels.alternateNumber}:</span>
                <span className={`font-semibold text-right min-w-0 ${themeStyles.valueColor}`}>{data.alternateNumber}</span>
              </div>
            )}
            {data.email && (
              <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between print:flex-row print:items-baseline print:justify-between gap-1 sm:gap-4 py-0.5 border-b border-stone-100 col-span-full">
                <span className={`shrink-0 ${themeStyles.labelColor}`}>{labels.email}:</span>
                <span className={`font-semibold text-left sm:text-right print:text-right min-w-0 break-all ${themeStyles.valueColor}`}>{data.email}</span>
              </div>
            )}
            {data.residentialAddress && (
              <div className="flex flex-col py-0.5 border-b border-stone-100 col-span-full">
                <span className={`text-[11px] print:text-[9px] ${themeStyles.labelColor}`}>{labels.address}:</span>
                <span className={`font-semibold text-xs sm:text-[13px] print:text-[10px] mt-0.5 leading-snug break-words ${themeStyles.valueColor}`}>
                  {data.residentialAddress}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* 7. Section: Expectations (Optional) */}
        {data.expectations && (
          <div className="mb-3 print:mb-1">
            <h3
              style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}
              className={`text-xs sm:text-sm print:text-[11px] print:py-0.5 print:px-2 print:mb-1 font-bold uppercase tracking-wider px-3 py-1.5 rounded-r-md mb-1.5 ${themeStyles.sectionHeading}`}
            >
              {labels.expectationsSection}
            </h3>
            <p className="text-xs sm:text-[13px] print:text-[10px] text-stone-700 leading-relaxed italic bg-stone-50 print:bg-transparent p-2 rounded-lg border border-stone-100 print:border-none">
              "{data.expectations}"
            </p>
          </div>
        )}

        {/* Auspicious Footnote */}
        <div className="pt-3 mt-3 print:pt-1.5 print:mt-1 border-t border-stone-200/60 text-center">
          <p className="text-[10px] sm:text-[11px] print:text-[9px] text-stone-400 font-serif tracking-wider">
            || શુભં ભવતુ || &bull; Ek Duje Ke Liye &bull; ekdujekeliye.in
          </p>
        </div>
      </div>
    </div>
  );
}
