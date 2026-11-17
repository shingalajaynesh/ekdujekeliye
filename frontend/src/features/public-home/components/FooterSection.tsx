'use client';

import React from 'react';
import Link from 'next/link';
import {
  PhoneIcon,
  WhatsappIcon,
  InstagramIcon,
  FacebookIcon,
  LinktreeIcon,
  YoutubeIcon,
  TwitterXIcon,
  LinkedinIcon
} from '../../../components/Icons';
import { InstallAppButton } from '../../../components/pwa/InstallAppButton';
import { PublicConfig } from '../types';

interface FooterSectionProps {
  publicConfig: PublicConfig;
}

export function FooterSection({ publicConfig }: FooterSectionProps) {
  return (
    <footer className="relative z-10 border-t border-stone-200 bg-white pt-14 pb-20 md:pb-12 px-6 lg:px-12 text-stone-600 text-xs">
      <div className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10 mb-10">

        {/* Brand Bio & Support Details (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="flex items-center gap-3">
            <img src="/logo.png" alt={publicConfig.brandName || "Ek Duje Ke Liye"} className="h-11 w-auto object-contain" />
            <div>
              <span className="text-lg font-extrabold text-stone-900 uppercase block leading-tight">
                {publicConfig.brandName || "Ek Duje Ke Liye"}
              </span>
              <span className="text-[11px] font-bold text-rose-700 block">
                A Program for Couples by Mr. Manish Vaghasiya
              </span>
            </div>
          </div>
          <p className="text-stone-600 text-xs leading-relaxed font-normal">
            Ek Duje Ke Liye is an interactive seminar initiative led by Mr. Manish Vaghasiya, designed for couples (married, engaged &amp; committed) to cultivate lifelong love, unbreakable trust, communication, and lasting relationship happiness.
          </p>

          {/* Direct Contact / Helplines */}
          <div className="pt-2 space-y-2 text-xs">
            <span className="font-extrabold uppercase tracking-wider text-stone-900 block text-[11px]">
              Official Event Helplines:
            </span>
            <div className="flex flex-col gap-1.5 font-bold text-stone-800">
              <a
                href="tel:+918866632835"
                className="inline-flex items-center gap-2 hover:text-rose-600 transition-colors"
              >
                <PhoneIcon className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
                <span>+91 88666 32835</span>
              </a>
              <a
                href="tel:+919898532835"
                className="inline-flex items-center gap-2 hover:text-rose-600 transition-colors"
              >
                <PhoneIcon className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
                <span>+91 98985 32835</span>
              </a>
              <a
                href="tel:+919213532835"
                className="inline-flex items-center gap-2 hover:text-rose-600 transition-colors"
              >
                <PhoneIcon className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
                <span>+91 92135 32835</span>
              </a>
            </div>
            <div className="pt-1">
              <a
                href={`https://wa.me/${(publicConfig.supportWhatsapp || '919213532835').replace(/\D/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-emerald-700 hover:text-emerald-800 font-bold transition-colors"
              >
                <WhatsappIcon className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>WhatsApp Assistance (+91 92135 32835)</span>
              </a>
            </div>
          </div>
        </div>

        {/* Quick Navigation Links (2 cols) */}
        <div className="lg:col-span-2 space-y-3">
          <span className="text-xs font-extrabold uppercase tracking-wider text-stone-900 block">
            Quick Links
          </span>
          <ul className="space-y-2 font-semibold text-stone-600 text-xs">
            <li>
              <a href="#events" className="hover:text-rose-600 transition-colors">Upcoming Seminars</a>
            </li>
            <li>
              <a href="#experience" className="hover:text-rose-600 transition-colors">The Experience</a>
            </li>
            <li>
              <Link href="/about" className="hover:text-rose-600 transition-colors">About Us &amp; Mr. Manish Vaghasiya</Link>
            </li>
            <li>
              <a href="#gallery" className="hover:text-rose-600 transition-colors">Photo Gallery</a>
            </li>
            <li>
              <a href="#faq" className="hover:text-rose-600 transition-colors">Frequently Asked Questions</a>
            </li>
            <li>
              <Link href="/blog" className="hover:text-rose-600 transition-colors">Blog &amp; Relationship Journal</Link>
            </li>
            <li>
              <Link href="/biodata-maker" className="hover:text-rose-600 transition-colors">Marriage Biodata Maker (Free)</Link>
            </li>
            <li>
              <Link href="/contact" className="hover:text-rose-600 transition-colors">Contact &amp; Support</Link>
            </li>
            <li className="pt-1">
              <InstallAppButton variant="link" className="text-rose-600 hover:text-rose-700 font-bold transition-colors cursor-pointer text-left inline-flex items-center gap-1.5 bg-rose-50 px-2 py-1 rounded-lg border border-rose-200/60 shadow-2xs hover:bg-rose-100/70">
                <svg className="w-3.5 h-3.5 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                <span>Install Mobile App</span>
              </InstallAppButton>
            </li>
          </ul>
        </div>

        {/* Legal & Regulatory Policies (3 cols) */}
        <div className="lg:col-span-3 space-y-3">
          <span className="text-xs font-extrabold uppercase tracking-wider text-stone-900 block">
            Legal &amp; Compliance
          </span>
          <ul className="space-y-2 font-medium text-stone-600 text-xs">
            <li>
              <Link href="/privacy-policy" className="hover:text-rose-600 transition-colors">Privacy Policy</Link>
            </li>
            <li>
              <Link href="/terms" className="hover:text-rose-600 transition-colors">Terms &amp; Conditions</Link>
            </li>
            <li>
              <Link href="/cancellation-refund-policy" className="hover:text-rose-600 transition-colors">Cancellation &amp; Refund Policy</Link>
            </li>
            <li>
              <Link href="/shipping-delivery-policy" className="hover:text-rose-600 transition-colors">Shipping &amp; Delivery Policy</Link>
            </li>
            <li className="pt-2 text-[11px] text-amber-800 font-medium leading-relaxed">
              Passes are strictly non-refundable and non-transferable to other events. If unable to attend, passes may be handed over at your own end (gifts/photos remain personalized for original registrant).
            </li>
          </ul>
        </div>

        {/* Official Social Media Channels (3 cols) */}
        <div className="lg:col-span-3 space-y-5">
          {/* Ek Duje Ke Liye Pages */}
          <div className="space-y-2.5">
            <span className="text-xs font-extrabold uppercase tracking-wider text-rose-800 block">
              Ek Duje Ke Liye Official
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={publicConfig.instagramUrl || "https://www.instagram.com/ekdujekeliye"}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Ek Duje Ke Liye Instagram"
                className="w-9 h-9 rounded-xl bg-stone-100 hover:bg-rose-50 border border-stone-200 hover:border-rose-300 text-stone-700 hover:text-rose-600 flex items-center justify-center transition-all shadow-xs"
                title="Ek Duje Ke Liye Instagram"
              >
                <InstagramIcon className="w-4 h-4" />
              </a>
              <a
                href={publicConfig.facebookUrl || "https://www.facebook.com/ekdujekeliye"}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Ek Duje Ke Liye Facebook"
                className="w-9 h-9 rounded-xl bg-stone-100 hover:bg-rose-50 border border-stone-200 hover:border-rose-300 text-stone-700 hover:text-rose-600 flex items-center justify-center transition-all shadow-xs"
                title="Ek Duje Ke Liye Facebook"
              >
                <FacebookIcon className="w-4 h-4" />
              </a>
              {publicConfig.linktreeUrl && (
                <a
                  href={publicConfig.linktreeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Ek Duje Ke Liye Linktree"
                  className="w-9 h-9 rounded-xl bg-stone-100 hover:bg-emerald-50 border border-stone-200 hover:border-emerald-300 text-stone-700 hover:text-emerald-700 flex items-center justify-center transition-all shadow-xs"
                  title="Official Linktree / All Profiles"
                >
                  <LinktreeIcon className="w-4 h-4" />
                </a>
              )}
              {publicConfig.youtubeUrl && (
                <a
                  href={publicConfig.youtubeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Ek Duje Ke Liye YouTube"
                  className="w-9 h-9 rounded-xl bg-stone-100 hover:bg-red-50 border border-stone-200 hover:border-red-300 text-stone-700 hover:text-red-600 flex items-center justify-center transition-all shadow-xs"
                  title="YouTube Channel"
                >
                  <YoutubeIcon className="w-4 h-4" />
                </a>
              )}
            </div>
          </div>

          {/* Manish Vaghasiya Channels */}
          <div className="space-y-2.5 pt-2 border-t border-stone-200">
            <span className="text-xs font-extrabold uppercase tracking-wider text-stone-900 block">
              Manish Vaghasiya
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={publicConfig.manishYoutubeUrl || publicConfig.youtubeUrl || "https://www.youtube.com/@manishvaghasiya"}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Manish Vaghasiya YouTube"
                className="w-9 h-9 rounded-xl bg-stone-100 hover:bg-rose-50 border border-stone-200 hover:border-rose-300 text-stone-700 hover:text-red-600 flex items-center justify-center transition-all shadow-xs"
                title="YouTube Channel"
              >
                <YoutubeIcon className="w-4 h-4" />
              </a>
              <a
                href={publicConfig.manishInstagramUrl || "https://www.instagram.com/manishvaghasiya_"}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Manish Vaghasiya Instagram"
                className="w-9 h-9 rounded-xl bg-stone-100 hover:bg-rose-50 border border-stone-200 hover:border-rose-300 text-stone-700 hover:text-pink-600 flex items-center justify-center transition-all shadow-xs"
                title="Instagram Profile"
              >
                <InstagramIcon className="w-4 h-4" />
              </a>
              <a
                href={publicConfig.manishFacebookUrl || "https://www.facebook.com/manishvaghasiya"}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Manish Vaghasiya Facebook"
                className="w-9 h-9 rounded-xl bg-stone-100 hover:bg-rose-50 border border-stone-200 hover:border-rose-300 text-stone-700 hover:text-blue-600 flex items-center justify-center transition-all shadow-xs"
                title="Facebook Profile"
              >
                <FacebookIcon className="w-4 h-4" />
              </a>
              <a
                href={publicConfig.manishLinkedinUrl || "https://www.linkedin.com/in/manishvaghasiya"}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Manish Vaghasiya LinkedIn"
                className="w-9 h-9 rounded-xl bg-stone-100 hover:bg-rose-50 border border-stone-200 hover:border-rose-300 text-stone-700 hover:text-sky-700 flex items-center justify-center transition-all shadow-xs"
                title="LinkedIn"
              >
                <LinkedinIcon className="w-4 h-4" />
              </a>
              <a
                href={publicConfig.manishTwitterUrl || "https://twitter.com/manishvaghasiya"}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Manish Vaghasiya X / Twitter"
                className="w-9 h-9 rounded-xl bg-stone-100 hover:bg-rose-50 border border-stone-200 hover:border-rose-300 text-stone-700 hover:text-stone-900 flex items-center justify-center transition-all shadow-xs"
                title="X (Twitter)"
              >
                <TwitterXIcon className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>

      </div>

      {/* Bottom Bar: Copyright & Inline Links */}
      <div className="max-w-7xl mx-auto pt-6 border-t border-stone-200 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left text-xs">
        <div>
          &copy; {new Date().getFullYear()} {publicConfig.brandName || "Ek Duje Ke Liye"} &bull; A Special Program for Couples by Mr. Manish Vaghasiya. All rights reserved.
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 text-[11px]">
          <Link href="/privacy-policy" className="hover:text-rose-600 hover:underline">Privacy Policy</Link>
          <span>&bull;</span>
          <Link href="/terms" className="hover:text-rose-600 hover:underline">Terms &amp; Conditions</Link>
          <span>&bull;</span>
          <Link href="/cancellation-refund-policy" className="hover:text-rose-600 hover:underline">Refund Policy</Link>
          <span>&bull;</span>
          <Link href="/shipping-delivery-policy" className="hover:text-rose-600 hover:underline">Delivery Policy</Link>
          <span>&bull;</span>
          <Link href="/contact" className="hover:text-rose-600 hover:underline">Contact Us</Link>
        </div>
      </div>
    </footer>
  );
}
