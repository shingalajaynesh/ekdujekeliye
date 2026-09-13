'use client';

import React from 'react';

export function RegistrationStepsSection() {
  return (
    <section className="relative z-10 py-16 px-6 lg:px-12 bg-stone-100/70 border-y border-stone-200/80">
      <div className="max-w-7xl mx-auto space-y-12">

        <div className="text-center space-y-2 max-w-xl mx-auto">
          <span className="text-xs font-bold text-rose-700 uppercase tracking-widest block">Seamless Experience</span>
          <h2 className="text-3xl font-extrabold text-stone-900 tracking-tight">સરળ ૫-સ્ટેપ રજીસ્ટ્રેશન</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 text-center">
          <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-2 shadow-sm">
            <span className="text-2xl font-extrabold text-rose-600 block">01</span>
            <h4 className="text-sm font-bold text-stone-900">શહેર પસંદ કરો</h4>
            <p className="text-[11px] text-stone-600 font-medium">તમારા અનુકૂળ શહેર અને તારીખ પર ક્લિક કરો.</p>
          </div>

          <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-2 shadow-sm">
            <span className="text-2xl font-extrabold text-amber-600 block">02</span>
            <h4 className="text-sm font-bold text-stone-900">વિગતો ભરો</h4>
            <p className="text-[11px] text-stone-600 font-medium">પતિ-પત્નીનું નામ અને મોબાઈલ નંબર લખો.</p>
          </div>

          <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-2 shadow-sm">
            <span className="text-2xl font-extrabold text-rose-600 block">03</span>
            <h4 className="text-sm font-bold text-stone-900">કપલ ફોટો અપલોડ</h4>
            <p className="text-[11px] text-stone-600 font-medium">પાસ માટે તમારો સુંદર ફોટો પસંદ કરો.</p>
          </div>

          <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-2 shadow-sm">
            <span className="text-2xl font-extrabold text-amber-600 block">04</span>
            <h4 className="text-sm font-bold text-stone-900">Razorpay પેમેન્ટ</h4>
            <p className="text-[11px] text-stone-600 font-medium">UPI, Card કે NetBanking થી સુરક્ષિત પેમેન્ટ કરો.</p>
          </div>

          <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-2 shadow-sm">
            <span className="text-2xl font-extrabold text-emerald-600 block">05</span>
            <h4 className="text-sm font-bold text-stone-900">ડિજિટલ પાસ</h4>
            <p className="text-[11px] text-stone-600 font-medium">તરત જ સ્ક્રીન અને WhatsApp પર પાસ મેળવો.</p>
          </div>
        </div>

      </div>
    </section>
  );
}
