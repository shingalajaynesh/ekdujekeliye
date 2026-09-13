'use client';

import React from 'react';
import {
  MessageSquareIcon,
  HeartHandshakeIcon,
  ShieldCheckIcon,
  SparklesIcon
} from '../../../components/Icons';

export function TheExperienceSection() {
  return (
    <section id="experience" className="relative z-10 py-20 px-6 lg:px-12 max-w-7xl mx-auto space-y-16">
      <div className="text-center space-y-3 max-w-2xl mx-auto">
        <span className="text-xs font-bold text-rose-700 uppercase tracking-widest block">Why Attend</span>
        <h2 className="text-3xl md:text-4xl font-extrabold text-stone-900 tracking-tight">
          તમારા સંબંધ માટે એક અવિસ્મરણીય સાંજ
        </h2>
        <p className="text-stone-600 text-sm font-medium">
          Discover the keys to a joyful, resilient, and romantic marital journey.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white border border-stone-200/90 hover:border-rose-300 rounded-3xl p-6 space-y-4 transition-all shadow-sm hover:shadow-lg">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 border border-rose-200/80 flex items-center justify-center">
            <MessageSquareIcon className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-stone-900">હૃદયસ્પર્શી સંવાદ</h3>
          <p className="text-xs text-stone-600 leading-relaxed font-normal">
            રોજિંદા જીવનમાં અટવાઈ ગયેલી વાતોને મુક્ત મને વ્યક્ત કરવાની અને એકબીજાની લાગણીઓને સાંભળવાની કળા.
          </p>
        </div>

        <div className="bg-white border border-stone-200/90 hover:border-amber-300 rounded-3xl p-6 space-y-4 transition-all shadow-sm hover:shadow-lg">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200/80 flex items-center justify-center">
            <HeartHandshakeIcon className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-stone-900">નવો સ્નેહ &amp; રોમાન્સ</h3>
          <p className="text-xs text-stone-600 leading-relaxed font-normal">
            લગ્નના શરૂઆતી દિવસો જેવો પ્રેમ અને ઉત્સાહ ફરીથી તાજો કરવાનો સુંદર અવસર.
          </p>
        </div>

        <div className="bg-white border border-stone-200/90 hover:border-rose-300 rounded-3xl p-6 space-y-4 transition-all shadow-sm hover:shadow-lg">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 border border-rose-200/80 flex items-center justify-center">
            <ShieldCheckIcon className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-stone-900">મતભેદોનું નિવારણ</h3>
          <p className="text-xs text-stone-600 leading-relaxed font-normal">
            નાની-મોટી તકરારોને શાંતિથી, સમજણપૂર્વક અને હાસ્ય સાથે ઉકેલવાની સરળ વ્યવહારુ રીતો.
          </p>
        </div>

        <div className="bg-white border border-stone-200/90 hover:border-amber-300 rounded-3xl p-6 space-y-4 transition-all shadow-sm hover:shadow-lg">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200/80 flex items-center justify-center">
            <SparklesIcon className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-stone-900">આજીવન મિત્રતા</h3>
          <p className="text-xs text-stone-600 leading-relaxed font-normal">
            માત્ર પતિ-પત્ની નહીં પરંતુ જીવનભર એકબીજાના સૌથી સારા મિત્ર અને સાથીદાર બનવાની સફર.
          </p>
        </div>
      </div>
    </section>
  );
}
