'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { BLOG_POSTS, BLOG_CATEGORIES } from '../data/blogPosts';
import { AdUnit } from './AdUnit';
import { SearchIcon, ClockIcon, CalendarIcon, CheckCircleIcon } from '@/components/Icons';

export function BlogCatalog() {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const filteredPosts = useMemo(() => {
    return BLOG_POSTS.filter((post) => {
      const matchesCategory =
        selectedCategory === 'all' ||
        post.category.toLowerCase().replace(/[^a-z0-9]/g, '') ===
          selectedCategory.toLowerCase().replace(/[^a-z0-9]/g, '') ||
        (selectedCategory === 'finance' && post.category === 'Finance & Wealth') ||
        (selectedCategory === 'relationship' && post.category === 'Relationship Harmony') ||
        (selectedCategory === 'wedding' && post.category === 'Wedding & Traditions') ||
        (selectedCategory === 'nri' && post.category === 'NRI & Global');

      const matchesSearch =
        !searchQuery.trim() ||
        post.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        post.excerpt.toLowerCase().includes(searchQuery.toLowerCase()) ||
        post.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));

      return matchesCategory && matchesSearch;
    });
  }, [selectedCategory, searchQuery]);

  const featuredPost = BLOG_POSTS[0];

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-stone-900 font-sans selection:bg-rose-500/20 selection:text-rose-900">
      {/* 1. Header Navigation Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-stone-200/80 px-4 sm:px-8 lg:px-12 py-3.5 transition-all">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 group">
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
                Editorial &amp; Relationship Journal
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="text-xs font-bold text-stone-600 hover:text-rose-700 px-3 py-1.5 rounded-lg hover:bg-stone-100 transition-colors"
            >
              Back to Home
            </Link>
            <Link
              href="/#events"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-rose-700 to-rose-600 hover:from-rose-800 hover:to-rose-700 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow-xs"
            >
              <span>Upcoming Seminars</span>
            </Link>
          </div>
        </div>
      </header>

      {/* 2. Hero Headline Section */}
      <section className="pt-10 sm:pt-14 pb-8 px-4 sm:px-8 lg:px-12 max-w-7xl mx-auto">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-50 border border-rose-200/80 text-rose-800 text-xs font-extrabold uppercase tracking-wider mb-4">
            <CheckCircleIcon className="w-3.5 h-3.5 text-rose-600" />
            <span>Curated Relationship &amp; Marital Insights</span>
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black font-serif text-stone-950 tracking-tight leading-tight mb-4">
            Wisdom for Lifelong Love, Financial Harmony &amp; Togetherness.
          </h1>
          <p className="text-sm sm:text-base text-stone-600 leading-relaxed font-normal">
            Authoritative perspectives on couples finance, emotional communication, traditional Indian weddings, and marital life led by Mr. Manish Vaghasiya.
          </p>

          {/* Quick Utility Feature Card */}
          <div className="mt-4 flex items-center gap-2">
            <Link
              href="/biodata-maker"
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-amber-50/90 hover:bg-amber-100 text-amber-950 border border-amber-200/90 text-xs font-bold transition-all shadow-2xs hover:border-amber-300"
            >
              <span>Free Marriage Biodata Maker (લગ્ન બાયો-ડેટા)</span>
              <span className="text-[10px] text-amber-800 bg-amber-200/70 px-1.5 py-0.5 rounded-md font-extrabold uppercase">Free PDF Tool</span>
              <svg className="w-3.5 h-3.5 text-amber-800" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </Link>
          </div>
        </div>

        {/* 3. Search and Category Filters */}
        <div className="mt-8 pt-6 border-t border-stone-200/70 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          {/* Categories Tab Strip */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {BLOG_CATEGORIES.map((category) => {
              const isActive = selectedCategory === category.id;
              return (
                <button
                  key={category.id}
                  onClick={() => setSelectedCategory(category.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                    isActive
                      ? 'bg-rose-700 text-white shadow-xs'
                      : 'bg-white text-stone-600 hover:text-stone-950 border border-stone-200/80 hover:bg-stone-50'
                  }`}
                >
                  {category.name}
                </button>
              );
            })}
          </div>

          {/* Search Bar */}
          <div className="relative min-w-[240px] sm:min-w-[280px]">
            <SearchIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search articles or topics..."
              className="w-full pl-9 pr-4 py-2 bg-white border border-stone-200/90 rounded-xl text-xs text-stone-900 placeholder:text-stone-400 focus:outline-hidden focus:border-rose-600 focus:ring-1 focus:ring-rose-600/30 transition-all"
            />
          </div>
        </div>
      </section>

      {/* 4. Top Responsive Ad Container (Zero CLS) */}
      <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12">
        <AdUnit slotId="blog-catalog-top" label="Sponsored Content" />
      </div>

      {/* 5. Featured Article Showcase (Shown when on 'all' without active search) */}
      {selectedCategory === 'all' && !searchQuery.trim() && featuredPost && (
        <section className="px-4 sm:px-8 lg:px-12 max-w-7xl mx-auto my-6">
          <Link
            href={`/blog/${featuredPost.slug}`}
            className="group block bg-white border border-stone-200/90 rounded-2xl overflow-hidden shadow-xs hover:shadow-md transition-all duration-300 hover:border-rose-300"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-0">
              <div className="lg:col-span-5 bg-stone-100 relative min-h-[220px] sm:min-h-[280px] overflow-hidden">
                <img
                  src={featuredPost.coverImage}
                  alt={featuredPost.title}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = '/seminar-optimized/042A3829.webp';
                  }}
                />
                <span className="absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-rose-700 text-white text-[11px] font-bold tracking-wider uppercase shadow-xs">
                  Featured Insight
                </span>
              </div>
              <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-3 text-xs text-stone-500 font-medium mb-3">
                    <span className="font-bold text-rose-700 uppercase tracking-wide">{featuredPost.category}</span>
                    <span>&bull;</span>
                    <span className="inline-flex items-center gap-1">
                      <ClockIcon className="w-3.5 h-3.5 text-stone-400" />
                      <span>{featuredPost.readingTimeMinutes} min read</span>
                    </span>
                    <span>&bull;</span>
                    <span className="inline-flex items-center gap-1">
                      <CalendarIcon className="w-3.5 h-3.5 text-stone-400" />
                      <span>{featuredPost.publishedAt}</span>
                    </span>
                  </div>

                  <h2 className="text-xl sm:text-2xl font-black font-serif text-stone-950 group-hover:text-rose-700 transition-colors leading-snug mb-3">
                    {featuredPost.title}
                  </h2>

                  <p className="text-stone-600 text-xs sm:text-sm leading-relaxed mb-4">
                    {featuredPost.excerpt}
                  </p>
                </div>

                <div className="pt-4 border-t border-stone-100 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <img
                      src={featuredPost.author.avatar}
                      alt={featuredPost.author.name}
                      className="w-8 h-8 rounded-full border border-stone-200 object-contain p-0.5 bg-stone-50"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = '/logo.png';
                      }}
                    />
                    <div>
                      <span className="text-xs font-bold text-stone-900 block leading-tight">
                        {featuredPost.author.name}
                      </span>
                      <span className="text-[10px] text-stone-500 block leading-tight">
                        {featuredPost.author.role}
                      </span>
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 group-hover:translate-x-0.5 transition-transform">
                    <span>Read Article</span>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </span>
                </div>
              </div>
            </div>
          </Link>
        </section>
      )}

      {/* 6. Article Grid */}
      <section className="px-4 sm:px-8 lg:px-12 max-w-7xl mx-auto my-8 pb-16">
        {filteredPosts.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-2xl border border-stone-200 max-w-md mx-auto">
            <span className="text-sm font-bold text-stone-800 block mb-1">No articles found</span>
            <p className="text-xs text-stone-500 mb-4">
              Try adjusting your search query or selecting a different category.
            </p>
            <button
              onClick={() => {
                setSelectedCategory('all');
                setSearchQuery('');
              }}
              className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-xs"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {filteredPosts.map((post) => (
              <article
                key={post.slug}
                className="group flex flex-col bg-white border border-stone-200/90 rounded-2xl overflow-hidden shadow-2xs hover:shadow-md transition-all duration-300 hover:border-rose-300"
              >
                <Link href={`/blog/${post.slug}`} className="block relative aspect-16/10 bg-stone-100 overflow-hidden">
                  <img
                    src={post.coverImage}
                    alt={post.title}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = '/seminar-optimized/042A3829.webp';
                    }}
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-white/95 backdrop-blur-xs text-rose-800 text-[10px] font-extrabold uppercase tracking-wide border border-rose-200/60 shadow-2xs">
                    {post.category}
                  </span>
                </Link>

                <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-[11px] text-stone-400 font-medium mb-2.5">
                      <span className="inline-flex items-center gap-1">
                        <ClockIcon className="w-3 h-3 text-stone-400" />
                        <span>{post.readingTimeMinutes} min</span>
                      </span>
                      <span>&bull;</span>
                      <span>{post.publishedAt}</span>
                    </div>

                    <Link href={`/blog/${post.slug}`}>
                      <h3 className="text-base sm:text-lg font-bold font-serif text-stone-950 group-hover:text-rose-700 transition-colors leading-snug mb-2">
                        {post.title}
                      </h3>
                    </Link>

                    <p className="text-stone-600 text-xs leading-relaxed line-clamp-3 mb-4">
                      {post.excerpt}
                    </p>
                  </div>

                  <div className="pt-3.5 border-t border-stone-100 flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-stone-500">
                      By {post.author.name}
                    </span>
                    <Link
                      href={`/blog/${post.slug}`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 hover:text-rose-800 transition-colors"
                    >
                      <span>Read</span>
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* 7. Bottom In-Feed Ad Banner */}
        <div className="mt-12">
          <AdUnit slotId="blog-catalog-bottom" label="Sponsored Content" />
        </div>
      </section>

      {/* 8. Footer Strip */}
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
