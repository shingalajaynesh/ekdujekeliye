'use client';

import React from 'react';
import { StarIcon } from '../../../components/Icons';

export function RealCoupleStoriesSection() {
  return (
    <section className="relative z-10 py-20 px-6 lg:px-12 max-w-7xl mx-auto space-y-12">
      <div className="text-center space-y-3 max-w-2xl mx-auto">
        <span className="text-xs font-bold text-rose-700 uppercase tracking-widest block">Real Couple Stories</span>
        <h2 className="text-3xl md:text-4xl font-extrabold text-stone-900 tracking-tight">
          દંપતીઓના હૃદયસ્પર્શી અનુભવો
        </h2>
        <p className="text-stone-600 text-sm font-medium">
          Hear from couples whose relationships blossomed through Ek Duje Ke Liye.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border border-stone-200/90 rounded-3xl p-6 md:p-8 space-y-4 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center gap-1 text-amber-500">
              {[...Array(5)].map((_, i) => (
                <StarIcon key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              ))}
            </div>
            <p className="text-stone-700 text-xs sm:text-sm leading-relaxed italic">
              &ldquo;આ સેમિનારમાં આવ્યા પછી અમને સમજાયું કે રોજિંદી વ્યસ્તતામાં અમે એકબીજા માટે સમય કાઢવાનું ભૂલી ગયા હતા. મનીષભાઈના માર્ગદર્શને અમારા દાંપત્યજીવનમાં નવો ઉમંગ ભરી દીધો.&rdquo;
            </p>
          </div>
          <div className="pt-3 border-t border-stone-100 flex items-center justify-between">
            <div>
              <span className="font-extrabold text-stone-900 text-xs block">ભાવેશ &amp; શીતલ પટેલ</span>
              <span className="text-[10px] text-rose-700 font-semibold">સુરત • લગ્નના ૧૨ વર્ષ</span>
            </div>
            <span className="text-[10px] px-2 py-0.5 bg-rose-50 text-rose-700 font-bold rounded-md border border-rose-200">Seminar Attendee</span>
          </div>
        </div>

        <div className="bg-white border border-stone-200/90 rounded-3xl p-6 md:p-8 space-y-4 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center gap-1 text-amber-500">
              {[...Array(5)].map((_, i) => (
                <StarIcon key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              ))}
            </div>
            <p className="text-stone-700 text-xs sm:text-sm leading-relaxed italic">
              &ldquo;વાતચીત કેવી રીતે કરવી અને નાની નાની ગેરસમજો કેવી રીતે દૂર કરવી તે આ સેમિનારમાંથી શીખવા મળ્યું. દરેક પરણેલા કપલે આ સેમિનાર ચોક્કસ એટેન્ડ કરવો જોઈએ.&rdquo;
            </p>
          </div>
          <div className="pt-3 border-t border-stone-100 flex items-center justify-between">
            <div>
              <span className="font-extrabold text-stone-900 text-xs block">મેહુલ &amp; પ્રીતિ શાહ</span>
              <span className="text-[10px] text-rose-700 font-semibold">અમદાવાદ • લગ્નના ૮ વર્ષ</span>
            </div>
            <span className="text-[10px] px-2 py-0.5 bg-rose-50 text-rose-700 font-bold rounded-md border border-rose-200">Seminar Attendee</span>
          </div>
        </div>

        <div className="bg-white border border-stone-200/90 rounded-3xl p-6 md:p-8 space-y-4 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center gap-1 text-amber-500">
              {[...Array(5)].map((_, i) => (
                <StarIcon key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              ))}
            </div>
            <p className="text-stone-700 text-xs sm:text-sm leading-relaxed italic">
              &ldquo;સેમિનારનું વાતાવરણ ખૂબ જ પવિત્ર અને હૃદયસ્પર્શી હતું. કોઈ બોરિંગ લેક્ચર નહીં પણ પ્રેક્ટિકલ એક્ટિવિટીઝ સાથે અમારા પ્રેમને ફરી તાજો કર્યો. દિલથી આભાર!&rdquo;
            </p>
          </div>
          <div className="pt-3 border-t border-stone-100 flex items-center justify-between">
            <div>
              <span className="font-extrabold text-stone-900 text-xs block">જયેશ &amp; પૂજા વાઘાણી</span>
              <span className="text-[10px] text-rose-700 font-semibold">રાજકોટ • લગ્નના ૧૫ વર્ષ</span>
            </div>
            <span className="text-[10px] px-2 py-0.5 bg-rose-50 text-rose-700 font-bold rounded-md border border-rose-200">Seminar Attendee</span>
          </div>
        </div>
      </div>
    </section>
  );
}
