'use client';

import React from 'react';
import { BiodataData, BiodataLanguage } from '../types';
import { OFFICIAL_HELPLINE } from '@/constants/helpline';

interface BiodataFormProps {
  data: BiodataData;
  onChange: (updated: BiodataData) => void;
  language: BiodataLanguage;
}

export function BiodataForm({ data, onChange, language }: BiodataFormProps) {
  const isGu = language === 'gu';

  const updateField = (field: keyof BiodataData, value: string) => {
    onChange({
      ...data,
      [field]: value
    });
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        alert('Please select an image smaller than 5MB');
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          updateField('photoUrl', event.target.result as string);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="space-y-6 text-stone-900">
      {/* 1. Auspicious Heading Customization */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-stone-200/90 shadow-2xs space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-stone-100">
          <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-rose-800">
            {isGu ? '૧. શીર્ષક અને ફોટો (Header & Photo)' : '1. Title & Candidate Photo'}
          </h3>
          <span className="text-[10px] text-stone-400 font-medium">Header</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
              {isGu ? 'પ્રથમ મંત્ર / શીર્ષક' : 'Top Auspicious Title'}
            </label>
            <input
              type="text"
              value={data.headingTitle}
              onChange={(e) => updateField('headingTitle', e.target.value)}
              placeholder="|| શ્રી ગણેશાય નમઃ ||"
              className="w-full bg-white border border-stone-200/90 rounded-xl px-3.5 py-2 text-xs focus:outline-hidden focus:border-rose-600 focus:ring-1 focus:ring-rose-600/30"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
              {isGu ? 'મુખ્ય શીર્ષક' : 'Sub-Heading'}
            </label>
            <input
              type="text"
              value={data.subHeading}
              onChange={(e) => updateField('subHeading', e.target.value)}
              placeholder="Marriage Bio-Data"
              className="w-full bg-white border border-stone-200/90 rounded-xl px-3.5 py-2 text-xs focus:outline-hidden focus:border-rose-600 focus:ring-1 focus:ring-rose-600/30"
            />
          </div>
        </div>

        <div>
          <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
            {isGu ? 'ઉમેદવારનો પાસપોર્ટ ફોટો (ઐચ્છિક)' : 'Candidate Photo (Optional)'}
          </label>
          <div className="flex items-center gap-3">
            <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold rounded-xl border border-stone-200 transition-colors">
              <svg className="w-4 h-4 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <span>{data.photoUrl ? (isGu ? 'ફોટો બદલો' : 'Change Photo') : (isGu ? 'ફોટો અપલોડ કરો' : 'Upload Photo')}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
              />
            </label>
            {data.photoUrl && (
              <button
                type="button"
                onClick={() => updateField('photoUrl', '')}
                className="text-xs text-rose-700 hover:text-rose-900 font-semibold underline cursor-pointer"
              >
                {isGu ? 'ફોટો દૂર કરો' : 'Remove Photo'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 2. Personal Details */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-stone-200/90 shadow-2xs space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-stone-100">
          <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-rose-800">
            {isGu ? '૨. વ્યક્તિગત વિગત (Personal Details)' : '2. Personal Details'}
          </h3>
          <span className="text-[10px] text-stone-400 font-medium">Candidate</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
              {isGu ? 'પૂરું નામ (Full Name) *' : 'Full Name *'}
            </label>
            <input
              type="text"
              value={data.fullName}
              onChange={(e) => updateField('fullName', e.target.value)}
              placeholder="e.g. Jaynesh V. Patel"
              className="w-full bg-white border border-stone-200/90 rounded-xl px-3.5 py-2 text-xs focus:outline-hidden focus:border-rose-600 focus:ring-1 focus:ring-rose-600/30"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
              {isGu ? 'જન્મ તારીખ (Date of Birth)' : 'Date of Birth'}
            </label>
            <input
              type="text"
              value={data.birthDate}
              onChange={(e) => updateField('birthDate', e.target.value)}
              placeholder="e.g. 18 October 1998"
              className="w-full bg-white border border-stone-200/90 rounded-xl px-3.5 py-2 text-xs focus:outline-hidden focus:border-rose-600 focus:ring-1 focus:ring-rose-600/30"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
              {isGu ? 'જન્મ સમય (Time of Birth)' : 'Time of Birth'}
            </label>
            <input
              type="text"
              value={data.birthTime}
              onChange={(e) => updateField('birthTime', e.target.value)}
              placeholder="e.g. 06:45 AM"
              className="w-full bg-white border border-stone-200/90 rounded-xl px-3.5 py-2 text-xs focus:outline-hidden focus:border-rose-600 focus:ring-1 focus:ring-rose-600/30"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
              {isGu ? 'જન્મ સ્થળ (Place of Birth)' : 'Place of Birth'}
            </label>
            <input
              type="text"
              value={data.birthPlace}
              onChange={(e) => updateField('birthPlace', e.target.value)}
              placeholder="e.g. Surat, Gujarat"
              className="w-full bg-white border border-stone-200/90 rounded-xl px-3.5 py-2 text-xs focus:outline-hidden focus:border-rose-600 focus:ring-1 focus:ring-rose-600/30"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
              {isGu ? 'ઊંચાઈ (Height)' : 'Height'}
            </label>
            <input
              type="text"
              value={data.height}
              onChange={(e) => updateField('height', e.target.value)}
              placeholder="e.g. 5 ft 10 in"
              className="w-full bg-white border border-stone-200/90 rounded-xl px-3.5 py-2 text-xs focus:outline-hidden focus:border-rose-600 focus:ring-1 focus:ring-rose-600/30"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
              {isGu ? 'રંગ / વર્ણ (Complexion)' : 'Complexion'}
            </label>
            <input
              type="text"
              value={data.complexion}
              onChange={(e) => updateField('complexion', e.target.value)}
              placeholder="e.g. Fair / Wheatish"
              className="w-full bg-white border border-stone-200/90 rounded-xl px-3.5 py-2 text-xs focus:outline-hidden focus:border-rose-600 focus:ring-1 focus:ring-rose-600/30"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
              {isGu ? 'બ્લડ ગ્રુપ (Blood Group)' : 'Blood Group'}
            </label>
            <input
              type="text"
              value={data.bloodGroup}
              onChange={(e) => updateField('bloodGroup', e.target.value)}
              placeholder="e.g. B+ / O+"
              className="w-full bg-white border border-stone-200/90 rounded-xl px-3.5 py-2 text-xs focus:outline-hidden focus:border-rose-600 focus:ring-1 focus:ring-rose-600/30"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
              {isGu ? 'રાશિ (Rashi)' : 'Rashi (Zodiac)'}
            </label>
            <input
              type="text"
              value={data.rashi}
              onChange={(e) => updateField('rashi', e.target.value)}
              placeholder="e.g. Tula (Libra)"
              className="w-full bg-white border border-stone-200/90 rounded-xl px-3.5 py-2 text-xs focus:outline-hidden focus:border-rose-600 focus:ring-1 focus:ring-rose-600/30"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
              {isGu ? 'નક્ષત્ર / ગોત્ર' : 'Nakshatra / Gotra'}
            </label>
            <input
              type="text"
              value={data.nakshatra}
              onChange={(e) => updateField('nakshatra', e.target.value)}
              placeholder="e.g. Chitra / Kashyap"
              className="w-full bg-white border border-stone-200/90 rounded-xl px-3.5 py-2 text-xs focus:outline-hidden focus:border-rose-600 focus:ring-1 focus:ring-rose-600/30"
            />
          </div>
        </div>
      </div>

      {/* 3. Education & Career */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-stone-200/90 shadow-2xs space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-stone-100">
          <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-rose-800">
            {isGu ? '૩. શિક્ષણ અને કારકિર્દી (Education & Career)' : '3. Education & Career'}
          </h3>
          <span className="text-[10px] text-stone-400 font-medium">Career</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
              {isGu ? 'શિક્ષણ / ડિગ્રી (Education Qualification)' : 'Education / Degree'}
            </label>
            <input
              type="text"
              value={data.education}
              onChange={(e) => updateField('education', e.target.value)}
              placeholder="e.g. B.Tech in Computer Engineering / MBA"
              className="w-full bg-white border border-stone-200/90 rounded-xl px-3.5 py-2 text-xs focus:outline-hidden focus:border-rose-600 focus:ring-1 focus:ring-rose-600/30"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
              {isGu ? 'નોકરી / વ્યવસાય (Occupation & Company)' : 'Occupation & Job Details'}
            </label>
            <input
              type="text"
              value={data.occupation}
              onChange={(e) => updateField('occupation', e.target.value)}
              placeholder="e.g. Senior Software Engineer at Tech Corp"
              className="w-full bg-white border border-stone-200/90 rounded-xl px-3.5 py-2 text-xs focus:outline-hidden focus:border-rose-600 focus:ring-1 focus:ring-rose-600/30"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
              {isGu ? 'વાર્ષિક આવક (Annual Income)' : 'Annual Income'}
            </label>
            <input
              type="text"
              value={data.annualIncome}
              onChange={(e) => updateField('annualIncome', e.target.value)}
              placeholder="e.g. ₹18,00,000 PA"
              className="w-full bg-white border border-stone-200/90 rounded-xl px-3.5 py-2 text-xs focus:outline-hidden focus:border-rose-600 focus:ring-1 focus:ring-rose-600/30"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
              {isGu ? 'હાલનું રહેઠાણ (Current City)' : 'Current City'}
            </label>
            <input
              type="text"
              value={data.currentCity}
              onChange={(e) => updateField('currentCity', e.target.value)}
              placeholder="e.g. Surat / Ahmedabad"
              className="w-full bg-white border border-stone-200/90 rounded-xl px-3.5 py-2 text-xs focus:outline-hidden focus:border-rose-600 focus:ring-1 focus:ring-rose-600/30"
            />
          </div>
        </div>
      </div>

      {/* 4. Family Background */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-stone-200/90 shadow-2xs space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-stone-100">
          <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-rose-800">
            {isGu ? '૪. કૌટુંબિક વિગત (Family & Mosal)' : '4. Family & Mosal Background'}
          </h3>
          <span className="text-[10px] text-stone-400 font-medium">Family</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
              {isGu ? "પિતાશ્રીનું નામ (Father's Name)" : "Father's Name"}
            </label>
            <input
              type="text"
              value={data.fatherName}
              onChange={(e) => updateField('fatherName', e.target.value)}
              placeholder="e.g. Vipulbhai M. Patel"
              className="w-full bg-white border border-stone-200/90 rounded-xl px-3.5 py-2 text-xs focus:outline-hidden focus:border-rose-600 focus:ring-1 focus:ring-rose-600/30"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
              {isGu ? "પિતાશ્રીનો વ્યવસાય (Father's Occupation)" : "Father's Occupation"}
            </label>
            <input
              type="text"
              value={data.fatherOccupation}
              onChange={(e) => updateField('fatherOccupation', e.target.value)}
              placeholder="e.g. Business / Diamond Merchant"
              className="w-full bg-white border border-stone-200/90 rounded-xl px-3.5 py-2 text-xs focus:outline-hidden focus:border-rose-600 focus:ring-1 focus:ring-rose-600/30"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
              {isGu ? "માતાશ્રીનું નામ (Mother's Name)" : "Mother's Name"}
            </label>
            <input
              type="text"
              value={data.motherName}
              onChange={(e) => updateField('motherName', e.target.value)}
              placeholder="e.g. Geetaben V. Patel"
              className="w-full bg-white border border-stone-200/90 rounded-xl px-3.5 py-2 text-xs focus:outline-hidden focus:border-rose-600 focus:ring-1 focus:ring-rose-600/30"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
              {isGu ? "માતાશ્રીનો વ્યવસાય (Mother's Occupation)" : "Mother's Occupation"}
            </label>
            <input
              type="text"
              value={data.motherOccupation}
              onChange={(e) => updateField('motherOccupation', e.target.value)}
              placeholder="e.g. Homemaker / Teacher"
              className="w-full bg-white border border-stone-200/90 rounded-xl px-3.5 py-2 text-xs focus:outline-hidden focus:border-rose-600 focus:ring-1 focus:ring-rose-600/30"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
              {isGu ? 'મૂળ વતન / ગામ (Native Place)' : 'Native Place (Vatan)'}
            </label>
            <input
              type="text"
              value={data.nativePlace}
              onChange={(e) => updateField('nativePlace', e.target.value)}
              placeholder="e.g. Amreli, Saurashtra"
              className="w-full bg-white border border-stone-200/90 rounded-xl px-3.5 py-2 text-xs focus:outline-hidden focus:border-rose-600 focus:ring-1 focus:ring-rose-600/30"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
              {isGu ? 'મોસાળ પક્ષ (Maternal / Mosal)' : 'Maternal Family (Mosal)'}
            </label>
            <input
              type="text"
              value={data.mosalPlace}
              onChange={(e) => updateField('mosalPlace', e.target.value)}
              placeholder="e.g. Bhavnagar (Gopaldas K. Sheth)"
              className="w-full bg-white border border-stone-200/90 rounded-xl px-3.5 py-2 text-xs focus:outline-hidden focus:border-rose-600 focus:ring-1 focus:ring-rose-600/30"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
              {isGu ? 'ભાઈઓની વિગત (Brothers)' : 'Brothers'}
            </label>
            <input
              type="text"
              value={data.brothersDetails}
              onChange={(e) => updateField('brothersDetails', e.target.value)}
              placeholder="e.g. 1 Younger Brother (Studying MBA)"
              className="w-full bg-white border border-stone-200/90 rounded-xl px-3.5 py-2 text-xs focus:outline-hidden focus:border-rose-600 focus:ring-1 focus:ring-rose-600/30"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
              {isGu ? 'બહેનોની વિગત (Sisters)' : 'Sisters'}
            </label>
            <input
              type="text"
              value={data.sistersDetails}
              onChange={(e) => updateField('sistersDetails', e.target.value)}
              placeholder="e.g. 1 Elder Sister (Married)"
              className="w-full bg-white border border-stone-200/90 rounded-xl px-3.5 py-2 text-xs focus:outline-hidden focus:border-rose-600 focus:ring-1 focus:ring-rose-600/30"
            />
          </div>
        </div>
      </div>

      {/* 5. Contact Information */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-stone-200/90 shadow-2xs space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-stone-100">
          <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-rose-800">
            {isGu ? '૫. સંપર્ક વિગત (Contact Information)' : '5. Contact Details'}
          </h3>
          <span className="text-[10px] text-stone-400 font-medium">Contact</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
              {isGu ? 'સંપર્ક વ્યક્તિ (Contact Person)' : 'Contact Person'}
            </label>
            <input
              type="text"
              value={data.contactPerson}
              onChange={(e) => updateField('contactPerson', e.target.value)}
              placeholder="e.g. Vipulbhai Patel (Father)"
              className="w-full bg-white border border-stone-200/90 rounded-xl px-3.5 py-2 text-xs focus:outline-hidden focus:border-rose-600 focus:ring-1 focus:ring-rose-600/30"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
              {isGu ? 'મુખ્ય મોબાઈલ નંબર *' : 'Primary Phone Number *'}
            </label>
            <input
              type="text"
              value={data.contactNumber}
              onChange={(e) => updateField('contactNumber', e.target.value)}
              placeholder={`e.g. ${OFFICIAL_HELPLINE.display}`}
              className="w-full bg-white border border-stone-200/90 rounded-xl px-3.5 py-2 text-xs focus:outline-hidden focus:border-rose-600 focus:ring-1 focus:ring-rose-600/30"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
              {isGu ? 'અન્ય નંબર (Alternate Number)' : 'Alternate Phone'}
            </label>
            <input
              type="text"
              value={data.alternateNumber}
              onChange={(e) => updateField('alternateNumber', e.target.value)}
              placeholder={isGu ? 'વૈકલ્પિક નંબર (Optional)' : 'Optional alternate phone'}
              className="w-full bg-white border border-stone-200/90 rounded-xl px-3.5 py-2 text-xs focus:outline-hidden focus:border-rose-600 focus:ring-1 focus:ring-rose-600/30"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
              {isGu ? 'ઈમેલ એડ્રેસ (Email)' : 'Email Address'}
            </label>
            <input
              type="email"
              value={data.email}
              onChange={(e) => updateField('email', e.target.value)}
              placeholder="e.g. patel.family@example.com"
              className="w-full bg-white border border-stone-200/90 rounded-xl px-3.5 py-2 text-xs focus:outline-hidden focus:border-rose-600 focus:ring-1 focus:ring-rose-600/30"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
              {isGu ? 'રહેઠાણનું સરનામું (Residential Address)' : 'Residential Address'}
            </label>
            <input
              type="text"
              value={data.residentialAddress}
              onChange={(e) => updateField('residentialAddress', e.target.value)}
              placeholder="e.g. B-402, Royal Residency, Adajan, Surat, Gujarat - 395009"
              className="w-full bg-white border border-stone-200/90 rounded-xl px-3.5 py-2 text-xs focus:outline-hidden focus:border-rose-600 focus:ring-1 focus:ring-rose-600/30"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block mb-1">
              {isGu ? 'જીવનસાથીની અપેક્ષા (Partner Expectations)' : 'Partner Expectations (Optional)'}
            </label>
            <textarea
              rows={2}
              value={data.expectations || ''}
              onChange={(e) => updateField('expectations', e.target.value)}
              placeholder="Looking for an educated, cultured and family-oriented partner..."
              className="w-full bg-white border border-stone-200/90 rounded-xl px-3.5 py-2 text-xs focus:outline-hidden focus:border-rose-600 focus:ring-1 focus:ring-rose-600/30"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
