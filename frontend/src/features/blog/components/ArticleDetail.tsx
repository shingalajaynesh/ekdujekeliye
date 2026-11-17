'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { BlogPost } from '../types';
import { BLOG_POSTS } from '../data/blogPosts';
import { AdUnit } from './AdUnit';
import {
  ClockIcon,
  CalendarIcon,
  CheckCircleIcon,
  CheckIcon,
  WhatsappIcon
} from '@/components/Icons';

interface ArticleDetailProps {
  post: BlogPost;
}

export function ArticleDetail({ post }: ArticleDetailProps) {
  const [copied, setCopied] = useState(false);

  const relatedPosts = BLOG_POSTS.filter((p) =>
    post.relatedSlugs.includes(p.slug) && p.slug !== post.slug
  );

  const handleCopyLink = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleShareWhatsApp = () => {
    if (typeof window !== 'undefined') {
      const url = encodeURIComponent(window.location.href);
      const text = encodeURIComponent(`${post.title}\n\nRead more at Ek Duje Ke Liye:\n`);
      window.open(`https://api.whatsapp.com/send?text=${text}${url}`, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-stone-900 font-sans selection:bg-rose-500/20 selection:text-rose-900">
      {/* 1. Header Navigation Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-stone-200/80 px-4 sm:px-8 lg:px-12 py-3.5 transition-all">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <Link href="/blog" className="flex items-center gap-2.5 group">
            <img
              src="/logo.png"
              alt="Ek Duje Ke Liye Logo"
              className="h-9 w-auto object-contain transition-transform group-hover:scale-105"
            />
            <div>
              <span className="text-base sm:text-lg font-black tracking-tight text-stone-900 uppercase block leading-tight">
                Ek Duje Ke Liye
              </span>
              <span className="text-[10px] tracking-wider text-rose-700 font-bold uppercase block leading-none">
                Editorial Journal
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/blog"
              className="text-xs font-bold text-stone-600 hover:text-rose-700 px-3 py-1.5 rounded-lg hover:bg-stone-100 transition-colors inline-flex items-center gap-1"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              <span>All Articles</span>
            </Link>
            <Link
              href="/#events"
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-rose-700 to-rose-600 hover:from-rose-800 hover:to-rose-700 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow-xs"
            >
              <span>Upcoming Seminars</span>
            </Link>
          </div>
        </div>
      </header>

      {/* 2. Breadcrumbs Strip */}
      <nav className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 text-xs text-stone-500 flex items-center gap-2 overflow-x-auto no-scrollbar">
        <Link href="/" className="hover:text-rose-700 transition-colors whitespace-nowrap">Home</Link>
        <span>/</span>
        <Link href="/blog" className="hover:text-rose-700 transition-colors whitespace-nowrap">Blog</Link>
        <span>/</span>
        <span className="font-semibold text-rose-800 whitespace-nowrap">{post.category}</span>
      </nav>

      {/* 3. Main Article Body */}
      <article className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {/* Category & Metadata Strip */}
        <div className="flex flex-wrap items-center gap-3 text-xs text-stone-500 font-medium mb-4">
          <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-900 font-bold uppercase tracking-wider text-[10px] border border-rose-200">
            {post.category}
          </span>
          <span className="inline-flex items-center gap-1">
            <ClockIcon className="w-3.5 h-3.5 text-stone-400" />
            <span>{post.readingTimeMinutes} min read</span>
          </span>
          <span>&bull;</span>
          <span className="inline-flex items-center gap-1">
            <CalendarIcon className="w-3.5 h-3.5 text-stone-400" />
            <span>Updated: {post.updatedAt}</span>
          </span>
        </div>

        {/* Article Headline */}
        <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black font-serif text-stone-950 tracking-tight leading-tight mb-4">
          {post.title}
        </h1>

        <p className="text-base sm:text-lg text-stone-600 leading-relaxed font-normal mb-8 border-l-2 border-amber-500 pl-4">
          {post.subtitle}
        </p>

        {/* Author Badge & Share Strip */}
        <div className="py-4 border-y border-stone-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
          <div className="flex items-center gap-3">
            <img
              src={post.author.avatar}
              alt={post.author.name}
              className="w-11 h-11 rounded-full border border-stone-200 object-contain p-1 bg-white shadow-2xs"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = '/logo.png';
              }}
            />
            <div>
              <span className="text-sm font-bold text-stone-900 block leading-tight">
                {post.author.name}
              </span>
              <span className="text-xs text-stone-500 block leading-tight mt-0.5">
                {post.author.role}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleShareWhatsApp}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold border border-emerald-200 transition-colors cursor-pointer"
              title="Share via WhatsApp"
            >
              <WhatsappIcon className="w-3.5 h-3.5 text-emerald-600" />
              <span>Share</span>
            </button>
            <button
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-stone-100 text-stone-700 text-xs font-bold border border-stone-200 transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <CheckIcon className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-700">Copied!</span>
                </>
              ) : (
                <>
                  <svg className="w-3.5 h-3.5 text-stone-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                  <span>Copy Link</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Featured Image */}
        <div className="aspect-16/9 rounded-2xl overflow-hidden bg-stone-100 border border-stone-200/90 mb-8 shadow-xs">
          <img
            src={post.coverImage}
            alt={post.title}
            className="w-full h-full object-cover"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = '/seminar-optimized/042A3829.webp';
            }}
          />
        </div>

        {/* Top Content Ad Unit (Zero CLS) */}
        <AdUnit slotId="article-top-banner" label="Sponsored Content" />

        {/* Lead Paragraph */}
        <div className="text-base sm:text-lg text-stone-800 leading-relaxed font-normal mb-8 font-serif">
          {post.content.leadParagraph}
        </div>

        {/* Table of Contents Box */}
        <div className="my-8 p-5 sm:p-6 bg-white border border-stone-200/90 rounded-2xl shadow-2xs">
          <span className="text-xs font-extrabold uppercase tracking-wider text-stone-900 block mb-3">
            In this guide:
          </span>
          <ul className="space-y-2 text-xs sm:text-sm font-semibold text-stone-700">
            {post.content.sections.map((section, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="text-rose-700 font-bold">&bull;</span>
                <span className="hover:text-rose-700 transition-colors">{section.heading}</span>
              </li>
            ))}
            {post.faqs.length > 0 && (
              <li className="flex items-start gap-2">
                <span className="text-rose-700 font-bold">&bull;</span>
                <span className="hover:text-rose-700 transition-colors">Frequently Asked Questions</span>
              </li>
            )}
          </ul>
        </div>

        {/* Article Content Sections */}
        <div className="space-y-10 text-stone-800 leading-relaxed text-sm sm:text-base">
          {post.content.sections.map((section, idx) => (
            <section key={idx} className="space-y-4">
              <h2 className="text-xl sm:text-2xl font-black font-serif text-stone-950 tracking-tight pt-2">
                {section.heading}
              </h2>

              {section.bodyParagraphs.map((para, pIdx) => (
                <p key={pIdx} className="text-stone-700 leading-relaxed">
                  {para}
                </p>
              ))}

              {/* Callout Quote Box */}
              {section.callout && (
                <div className="p-4 sm:p-5 bg-rose-50/80 border-l-4 border-rose-700 rounded-r-xl my-4">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-rose-900 block mb-1">
                    {section.callout.title}
                  </span>
                  <p className="text-xs sm:text-sm text-stone-800 italic leading-relaxed">
                    {section.callout.text}
                  </p>
                </div>
              )}

              {/* Key Takeaways Checklist */}
              {section.keyTakeaways && section.keyTakeaways.length > 0 && (
                <div className="p-4 sm:p-5 bg-white border border-stone-200/90 rounded-xl my-4 space-y-2.5">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-stone-900 block">
                    Key Recommendations:
                  </span>
                  <ul className="space-y-2 text-xs sm:text-sm text-stone-700 font-medium">
                    {section.keyTakeaways.map((item, tIdx) => (
                      <li key={tIdx} className="flex items-start gap-2">
                        <CheckCircleIcon className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Inject Mid-Content Ad after second section */}
              {idx === 1 && (
                <div className="my-8">
                  <AdUnit slotId="article-mid-content" label="Advertisement" />
                </div>
              )}
            </section>
          ))}
        </div>

        {/* FAQ Accordion Section */}
        {post.faqs.length > 0 && (
          <section className="mt-14 pt-8 border-t border-stone-200/90">
            <h3 className="text-xl sm:text-2xl font-black font-serif text-stone-950 mb-6">
              Frequently Asked Questions
            </h3>
            <div className="space-y-3">
              {post.faqs.map((faq, fIdx) => (
                <details
                  key={fIdx}
                  className="group bg-white border border-stone-200/90 rounded-xl p-4 sm:p-5 transition-all open:border-rose-300"
                >
                  <summary className="font-bold text-stone-900 text-xs sm:text-sm cursor-pointer list-none flex items-center justify-between gap-4">
                    <span>{faq.question}</span>
                    <span className="transition-transform group-open:rotate-180 text-rose-700 font-bold">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </span>
                  </summary>
                  <p className="mt-3 text-xs sm:text-sm text-stone-600 leading-relaxed pt-2 border-t border-stone-100">
                    {faq.answer}
                  </p>
                </details>
              ))}
            </div>
          </section>
        )}

        {/* Bottom Article Ad Unit */}
        <div className="my-10">
          <AdUnit slotId="article-bottom-banner" label="Sponsored Content" />
        </div>

        {/* Author Bio Box */}
        <div className="p-6 sm:p-8 bg-gradient-to-r from-stone-50 via-white to-amber-50/50 border border-stone-200/90 rounded-2xl flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-6 my-10">
          <img
            src={post.author.avatar}
            alt={post.author.name}
            className="w-16 h-16 rounded-full border-2 border-rose-200 object-contain p-1 bg-white shadow-2xs flex-shrink-0"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = '/logo.png';
            }}
          />
          <div className="text-center sm:text-left">
            <span className="text-xs font-extrabold uppercase tracking-wider text-rose-700 block">
              About the Author
            </span>
            <span className="text-base sm:text-lg font-black text-stone-950 block mt-0.5">
              {post.author.name}
            </span>
            <span className="text-xs text-stone-500 font-medium block mb-2">
              {post.author.role}
            </span>
            <p className="text-xs text-stone-600 leading-relaxed font-normal">
              {post.author.bio}
            </p>
          </div>
        </div>

        {/* Related Articles Section */}
        {relatedPosts.length > 0 && (
          <section className="mt-14 pt-8 border-t border-stone-200">
            <h3 className="text-xl sm:text-2xl font-black font-serif text-stone-950 mb-6">
              Related Insights
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {relatedPosts.map((rel) => (
                <Link
                  key={rel.slug}
                  href={`/blog/${rel.slug}`}
                  className="group bg-white border border-stone-200 rounded-xl p-5 hover:border-rose-300 hover:shadow-xs transition-all"
                >
                  <span className="text-[10px] font-bold text-rose-700 uppercase tracking-wide block mb-1">
                    {rel.category}
                  </span>
                  <h4 className="text-sm font-bold font-serif text-stone-900 group-hover:text-rose-700 transition-colors leading-snug mb-2">
                    {rel.title}
                  </h4>
                  <p className="text-xs text-stone-500 line-clamp-2">
                    {rel.excerpt}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}
      </article>

      {/* 4. Footer Strip */}
      <footer className="border-t border-stone-200 bg-white py-8 px-4 sm:px-8 text-center text-xs text-stone-500">
        <p className="font-medium text-stone-700">
          Ek Duje Ke Liye &bull; Official Relationship &amp; Couples Seminar Initiative led by Mr. Manish Vaghasiya
        </p>
        <p className="text-[11px] text-stone-400 mt-1">
          Surat, Gujarat, India &bull; All editorial material protected under copyright.
        </p>
      </footer>
    </div>
  );
}
