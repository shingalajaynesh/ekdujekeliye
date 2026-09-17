'use client';

import React from 'react';
import { ArrowRightIcon } from '../../../components/Icons';

export function AboutHostSection() {
  return (
    <section id="about" className="relative z-10 py-20 px-6 lg:px-12 max-w-6xl mx-auto">
      <div className="bg-white border border-stone-200 rounded-3xl p-8 md:p-12 grid grid-cols-1 md:grid-cols-12 gap-8 items-center shadow-xl">

        <div className="md:col-span-5 flex justify-center">
          <div className="relative w-64 h-80 rounded-2xl overflow-hidden border border-stone-200 shadow-lg">
            <img
              src="/images/opt_042A8497.jpg"
              alt="Mr. Manish Vaghasiya"
              className="w-full h-full object-cover object-top"
              loading="lazy"
              decoding="async"
            />
          </div>
        </div>

        <div className="md:col-span-7 space-y-4 text-left">
          <span className="text-xs font-bold text-rose-700 uppercase tracking-widest block">About the Program</span>
          <h2 className="text-3xl font-extrabold text-stone-900">Mr. Manish Vaghasiya</h2>
          <p className="text-sm text-stone-700 leading-relaxed font-medium">
            Ek Duje Ke Liye is a special seminar and interactive program initiative created for couples (married, engaged &amp; committed), led by Mr. Manish Vaghasiya. The program focuses on strengthening relationships, deep communication, mutual trust, and understanding through engaging and meaningful sessions.
          </p>
          <p className="text-xs text-stone-600 leading-relaxed font-normal">
            ગુજરાતભરમાં સેંકડો પરિવારો અને હજારો કપલ્સને જીવનભરના સ્નેહ, આંતરિક જોડાણ અને સંબંધોમાં ખુશી તરફ દોરવા માટે વ્યવહારુ સંવાદ અને જીવનશૈલીની પ્રેરણા આપવામાં આવે છે.
          </p>
          <div className="pt-2">
            <a
              href="#events"
              className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white font-bold text-xs uppercase rounded-xl transition-all shadow-md shadow-rose-600/20"
            >
              <span>Register for Upcoming Seminar</span>
              <ArrowRightIcon className="w-4 h-4" />
            </a>
          </div>
        </div>

      </div>
    </section>
  );
}
