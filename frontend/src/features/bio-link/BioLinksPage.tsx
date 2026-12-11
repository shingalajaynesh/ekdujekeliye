'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  TicketIcon,
  CalendarIcon,
  SparklesIcon,
  HeartIcon,
  UsersIcon,
  MapPinIcon,
  MessageCircleIcon,
  VideoIcon,
  GlobeIcon,
  AwardIcon,
  BookOpenIcon,
  ExternalLinkIcon,
  Share2Icon,
  CheckIcon,
  ChevronRightIcon,
  InstagramIcon,
  WhatsappIcon,
  YoutubeIcon,
  XIcon
} from '../../components/Icons';
import { bioLinkApi } from '../../services/bioLinkApi';
import { BioLinkItem, BioLinkPublicData } from '../../types/bioLink';
import toast from 'react-hot-toast';

const DEFAULT_PROFILE: BioLinkPublicData = {
  profileTitle: 'Ek Duje Ke Liye',
  profileTagline: 'by MANISH VAGHASIYA',
  profileBio: `एक दूजे के लिए by \nMANISH VAGHASIYA\nપતિ-પત્ની વચ્ચે પ્રેમ, વિશ્વાસ અને\nમજબૂત સંબંધની ઊંડી સમજ.`,
  avatarUrl: '/logo.png',
  socialLinks: {
    instagram: 'https://instagram.com/ekdujekeliye01',
    whatsapp: '',
    youtube: '',
    website: 'https://www.ekdujekeliye.in'
  },
  links: []
};

function renderThumbnailIcon(iconType?: string) {
  switch (iconType) {
    case 'Ticket':
      return <TicketIcon className="w-6 h-6 text-[#881337]" />;
    case 'Calendar':
      return <CalendarIcon className="w-6 h-6 text-[#881337]" />;
    case 'Sparkles':
      return <SparklesIcon className="w-6 h-6 text-[#881337]" />;
    case 'Heart':
      return <HeartIcon className="w-6 h-6 text-[#881337]" />;
    case 'Users':
      return <UsersIcon className="w-6 h-6 text-[#881337]" />;
    case 'MapPin':
      return <MapPinIcon className="w-6 h-6 text-[#881337]" />;
    case 'MessageCircle':
      return <MessageCircleIcon className="w-6 h-6 text-[#881337]" />;
    case 'Video':
      return <VideoIcon className="w-6 h-6 text-[#881337]" />;
    case 'Award':
      return <AwardIcon className="w-6 h-6 text-[#881337]" />;
    case 'Globe':
      return <GlobeIcon className="w-6 h-6 text-[#881337]" />;
    case 'BookOpen':
      return <BookOpenIcon className="w-6 h-6 text-[#881337]" />;
    default:
      return <TicketIcon className="w-6 h-6 text-[#881337]" />;
  }
}

function resolveLinkCity(link: BioLinkItem): string {
  const directCity = (link.city || '').trim();
  if (directCity && directCity.toLowerCase() !== 'all') {
    return directCity;
  }
  const groupMatch = (link.group || '').trim().match(/^(.+?)\s+Event$/i);
  if (groupMatch?.[1]) {
    return groupMatch[1].trim();
  }
  return '';
}

function isUtilityLink(link: BioLinkItem): boolean {
  const groupLower = (link.group || '').toLowerCase();
  const idLower = (link.id || '').toLowerCase();
  const urlLower = (link.url || '').toLowerCase();
  return (
    groupLower.includes('support') ||
    groupLower.includes('contact') ||
    groupLower.includes('official') ||
    idLower.includes('whatsapp') ||
    idLower.includes('website') ||
    urlLower.startsWith('https://wa.me/') ||
    urlLower === 'https://www.ekdujekeliye.in'
  );
}

export interface BioLinksPageProps {
  initialData?: BioLinkPublicData;
}

export function BioLinksPage({ initialData }: BioLinksPageProps = {}) {
  const [data, setData] = useState<BioLinkPublicData>(initialData || DEFAULT_PROFILE);
  const [loading, setLoading] = useState<boolean>(!initialData && (!data.links || data.links.length === 0));
  const [selectedCity, setSelectedCity] = useState<string>('ALL');
  const [copiedLink, setCopiedLink] = useState<string | null>(null);
  const [shareModalItem, setShareModalItem] = useState<{ title: string; url: string } | null>(null);

  useEffect(() => {
    let isMounted = true;
    bioLinkApi
      .getPublicLinks()
      .then((res) => {
        if (isMounted && res && res.links) {
          setData(res);
          setLoading(false);
        }
      })
      .catch((err) => {
        console.error('Failed to load bio links:', err);
        if (isMounted) {
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!shareModalItem) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setShareModalItem(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shareModalItem]);

  const getFullUrl = (rawUrl: string) => {
    if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
      return rawUrl;
    }
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.ekdujekeliye.in';
    return `${origin}${rawUrl.startsWith('/') ? '' : '/'}${rawUrl}`;
  };

  const handleShareClick = async (e: React.MouseEvent, title: string, rawUrl: string) => {
    e.preventDefault();
    e.stopPropagation();

    const url = getFullUrl(rawUrl);

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title,
          text: `${title} • Ek Duje Ke Liye`,
          url
        });
        return;
      } catch {
        // Fallback to modal on rejection or desktop
      }
    }

    setShareModalItem({ title, url });
  };

  const handleCopy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(url);
      toast.success('Link copied to clipboard!');
      setTimeout(() => setCopiedLink(null), 2500);
    } catch {
      toast.error('Unable to copy link.');
    }
  };

  const handleLinkClick = (link: BioLinkItem) => {
    bioLinkApi.recordClick(link.id);
  };

  const activeLinks = useMemo(
    () => (data.links || []).filter((link) => link.isActive !== false),
    [data.links]
  );

  const { eventLinks, utilityLinks, availableCities } = useMemo(() => {
    const events: BioLinkItem[] = [];
    const utilities: BioLinkItem[] = [];
    const citySet = new Set<string>();

    for (const item of activeLinks) {
      if (isUtilityLink(item)) {
        utilities.push(item);
      } else {
        events.push(item);
        const city = resolveLinkCity(item);
        if (city) citySet.add(city);
      }
    }

    return {
      eventLinks: events,
      utilityLinks: utilities,
      availableCities: Array.from(citySet)
    };
  }, [activeLinks]);

  const filteredEventLinks = useMemo(() => {
    if (selectedCity === 'ALL') return eventLinks;
    return eventLinks.filter((item) => resolveLinkCity(item).toLowerCase() === selectedCity.toLowerCase());
  }, [eventLinks, selectedCity]);

  const groupedEventLinks = useMemo(() => {
    return filteredEventLinks.reduce<Record<string, BioLinkItem[]>>((acc, item) => {
      const groupName = item.group || 'Upcoming Seminars';
      if (!acc[groupName]) acc[groupName] = [];
      acc[groupName].push(item);
      return acc;
    }, {});
  }, [filteredEventLinks]);

  const eventGroups = Object.keys(groupedEventLinks);
  const showGroupHeadings =
    eventGroups.length > 1 || (eventGroups.length === 1 && eventGroups[0] !== 'Links' && eventGroups[0] !== 'Events');

  const profilePageUrl =
    typeof window !== 'undefined' ? window.location.href : 'https://www.ekdujekeliye.in/links';

  const whatsappHref = data.socialLinks?.whatsapp
    ? (data.socialLinks.whatsapp.startsWith('http')
        ? data.socialLinks.whatsapp
        : `https://wa.me/${data.socialLinks.whatsapp.replace(/\D/g, '')}?text=Hello%20Ek%20Duje%20Ke%20Liye`)
    : '';

  return (
    <div className="min-h-[100dvh] bg-gradient-to-b from-[#FAF9F6] via-[#fdf3f5] to-[#f7e4e8] text-[#362630] font-sans selection:bg-[#BE123C]/15 selection:text-[#881337] flex flex-col justify-between relative overflow-x-hidden">
      {/* Subtle Brand Ambient Glow */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[360px] bg-[radial-gradient(ellipse_75%_90%_at_50%_0%,rgba(190,18,60,0.10),rgba(217,119,6,0.05)_45%,transparent_75%)]" />

      {/* Top Sticky Action Bar */}
      <header className="sticky top-0 z-30 w-full backdrop-blur-md bg-[#FAF9F6]/85 px-4 py-2.5 border-b border-rose-200/50">
        <div className="max-w-[540px] mx-auto flex items-center justify-between">
          <Link
            href="/"
            title="Ek Duje Ke Liye Homepage"
            className="inline-flex items-center gap-2 min-h-[44px] pr-2 rounded-full text-[#362630] hover:bg-rose-100/60 transition-colors"
          >
            <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-xs overflow-hidden p-1 border border-rose-200/70">
              <img src="/logo.png" alt="Ek Duje Ke Liye" className="w-full h-full object-contain" />
            </div>
            <span className="text-xs font-extrabold tracking-tight text-[#881337]">
              ekdujekeliye.in
            </span>
          </Link>

          <button
            type="button"
            onClick={(e) => handleShareClick(e, data.profileTitle, profilePageUrl)}
            aria-label="Share profile"
            className="w-11 h-11 rounded-full bg-white text-[#362630] flex items-center justify-center shadow-xs hover:border-[#BE123C]/40 hover:text-[#BE123C] active:scale-95 transition-all cursor-pointer border border-rose-200/70"
            title="Share Profile"
          >
            <Share2Icon className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content Canvas */}
      <main className="relative z-10 w-full max-w-[540px] mx-auto px-4 pt-6 pb-10 flex-1 flex flex-col items-center">
        {/* Profile Avatar with Subtle Rose/Gold Halo */}
        <div className="relative mb-3">
          <span
            aria-hidden="true"
            className="absolute -inset-2 rounded-full bg-gradient-to-tr from-[#BE123C]/20 via-amber-400/20 to-[#881337]/15 blur-md"
          />
          <div className="relative w-24 h-24 rounded-full bg-white p-1.5 shadow-sm border border-rose-200/80 flex items-center justify-center overflow-hidden">
            <img
              src={data.avatarUrl || '/logo.png'}
              alt={data.profileTitle || 'Ek Duje Ke Liye'}
              className="w-full h-full object-contain rounded-full"
            />
          </div>
        </div>

        {/* Brand Heading & Tagline */}
        <h1 className="text-[22px] sm:text-[26px] font-extrabold text-[#362630] tracking-tight text-center leading-tight">
          {data.profileTitle || 'Ek Duje Ke Liye'}
        </h1>

        {data.profileTagline && (
          <span className="mt-1.5 inline-flex items-center px-3 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#881337] bg-rose-100/80 border border-rose-200/80">
            {data.profileTagline}
          </span>
        )}

        {data.profileBio && (
          <div className="mt-2.5 px-2 max-w-[420px] mx-auto text-center">
            <p className="whitespace-pre-line text-[#4b3642] text-[13.5px] sm:text-[14.5px] font-medium leading-relaxed">
              {data.profileBio}
            </p>
          </div>
        )}

        {/* Social Quick Icons */}
        <div className="flex items-center justify-center gap-2.5 mt-4 mb-6">
          {data.socialLinks?.instagram && (
            <a
              href={data.socialLinks.instagram}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram"
              title="Follow on Instagram"
              className="w-11 h-11 rounded-full bg-white border border-rose-200/70 shadow-2xs flex items-center justify-center text-[#362630] hover:text-[#BE123C] hover:border-[#BE123C]/50 hover:-translate-y-0.5 active:scale-95 transition-all"
            >
              <InstagramIcon className="w-5 h-5" />
            </a>
          )}

          {whatsappHref && (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="WhatsApp"
              title="WhatsApp Helpline"
              className="w-11 h-11 rounded-full bg-white border border-rose-200/70 shadow-2xs flex items-center justify-center text-[#362630] hover:text-[#128C7E] hover:border-emerald-400 hover:-translate-y-0.5 active:scale-95 transition-all"
            >
              <WhatsappIcon className="w-5 h-5" />
            </a>
          )}

          {data.socialLinks?.youtube && (
            <a
              href={data.socialLinks.youtube}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="YouTube"
              title="Watch on YouTube"
              className="w-11 h-11 rounded-full bg-white border border-rose-200/70 shadow-2xs flex items-center justify-center text-[#362630] hover:text-[#BE123C] hover:border-[#BE123C]/50 hover:-translate-y-0.5 active:scale-95 transition-all"
            >
              <YoutubeIcon className="w-5 h-5" />
            </a>
          )}

          {data.socialLinks?.website && (
            <a
              href={data.socialLinks.website}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Official Website"
              title="Visit Official Website"
              className="w-11 h-11 rounded-full bg-white border border-rose-200/70 shadow-2xs flex items-center justify-center text-[#362630] hover:text-[#BE123C] hover:border-[#BE123C]/50 hover:-translate-y-0.5 active:scale-95 transition-all"
            >
              <GlobeIcon className="w-5 h-5" />
            </a>
          )}
        </div>

        {/* City Quick Filter Bar */}
        {!loading && availableCities.length > 1 && (
          <div className="w-full mb-5" role="region" aria-label="Filter events by city">
            <div className="flex items-center justify-between mb-2 px-0.5">
              <span className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#881337]">
                Filter by City
              </span>
              {selectedCity !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setSelectedCity('ALL')}
                  className="text-[11px] font-bold text-[#BE123C] hover:underline cursor-pointer"
                >
                  Show All ({eventLinks.length})
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setSelectedCity('ALL')}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer border ${
                  selectedCity === 'ALL'
                    ? 'bg-[#BE123C] text-white border-[#BE123C] shadow-xs'
                    : 'bg-white/90 text-[#362630] border-rose-200/80 hover:border-[#BE123C]/50 hover:bg-rose-50/70'
                }`}
              >
                All Cities ({eventLinks.length})
              </button>
              {availableCities.map((city) => {
                const isSelected = selectedCity.toLowerCase() === city.toLowerCase();
                return (
                  <button
                    key={city}
                    type="button"
                    onClick={() => setSelectedCity(city)}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer border inline-flex items-center gap-1 ${
                      isSelected
                        ? 'bg-[#BE123C] text-white border-[#BE123C] shadow-xs'
                        : 'bg-white/90 text-[#362630] border-rose-200/80 hover:border-[#BE123C]/50 hover:bg-rose-50/70'
                    }`}
                  >
                    <MapPinIcon className={`w-3 h-3 shrink-0 ${isSelected ? 'text-white' : 'text-[#BE123C]'}`} />
                    <span>{city}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Event Cards Stack or Skeleton */}
        {loading && activeLinks.length === 0 ? (
          <div className="w-full space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="w-full min-h-[84px] bg-white/85 rounded-2xl shadow-2xs animate-pulse flex items-center gap-3.5 p-3 border border-rose-100"
              >
                <div className="w-16 h-16 rounded-xl bg-rose-100/70 shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-rose-100 rounded-full w-4/5" />
                  <div className="h-3 bg-rose-100/70 rounded-full w-3/5" />
                  <div className="h-3 bg-rose-100/60 rounded-full w-2/5" />
                </div>
                <div className="w-16 h-8 rounded-full bg-rose-100 shrink-0" />
              </div>
            ))}
          </div>
        ) : (
          <div className="w-full space-y-5">
            {filteredEventLinks.length === 0 && eventLinks.length > 0 ? (
              <div className="w-full rounded-2xl bg-white border border-rose-200/80 p-6 text-center space-y-2 shadow-xs">
                <p className="text-sm font-bold text-[#362630]">No upcoming events listed for {selectedCity}.</p>
                <button
                  type="button"
                  onClick={() => setSelectedCity('ALL')}
                  className="min-h-[40px] px-4 py-1.5 rounded-full bg-[#BE123C] text-white text-xs font-bold cursor-pointer"
                >
                  View All Events
                </button>
              </div>
            ) : (
              eventGroups.map((groupName) => (
                <section key={groupName} className="space-y-2.5">
                  {showGroupHeadings && (
                    <h2 className="text-center text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#881337] pt-1">
                      {groupName}
                    </h2>
                  )}

                  <div className="space-y-2.5">
                    {groupedEventLinks[groupName].map((link) => (
                      <EventBioCard
                        key={link.id}
                        link={link}
                        ctaLabel="Book"
                        onShare={(e) => handleShareClick(e, link.title, link.url)}
                        onClick={() => handleLinkClick(link)}
                      />
                    ))}
                  </div>
                </section>
              ))
            )}

            {/* Utility / Support Links & Direct WhatsApp Section */}
            {(utilityLinks.length > 0 || Boolean(whatsappHref)) && (
              <>
                <div aria-hidden="true" className="my-2 h-px w-full bg-gradient-to-r from-transparent via-rose-300/60 to-transparent" />
                <section className="space-y-2.5" aria-label="Direct support and official links">
                  <h2 className="text-center text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#881337]">
                    Help & Official Links
                  </h2>
                  {utilityLinks.map((link) => (
                    <EventBioCard
                      key={link.id}
                      link={link}
                      ctaLabel="Open"
                      onShare={(e) => handleShareClick(e, link.title, link.url)}
                      onClick={() => handleLinkClick(link)}
                    />
                  ))}
                  {utilityLinks.length === 0 && whatsappHref && (
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex min-h-[56px] w-full items-center gap-3 rounded-2xl px-4 py-3 bg-white border border-emerald-200/90 shadow-2xs hover:border-emerald-400 hover:-translate-y-0.5 transition-all"
                    >
                      <span className="flex w-10 h-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#128C7E]">
                        <WhatsappIcon className="w-5 h-5 text-[#25D366]" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold text-[#362630]">Chat on WhatsApp Helpline</span>
                        <span className="block text-xs text-stone-500">Passes, registrations & support</span>
                      </span>
                      <span className="rounded-full bg-emerald-50 text-[#128C7E] px-3 py-1.5 text-xs font-extrabold group-hover:bg-emerald-600 group-hover:text-white transition-colors shrink-0">
                        Chat
                      </span>
                    </a>
                  )}
                </section>
              </>
            )}

            {/* City / State Upcoming Show Lead Request Card */}
            <Link
              href="/request-show"
              className="group flex min-h-[58px] w-full items-center gap-3 rounded-2xl px-4 py-3 bg-white border border-rose-200/90 shadow-2xs hover:border-[#BE123C]/50 hover:-translate-y-0.5 transition-all"
            >
              <span className="flex w-10 h-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-[#881337]">
                <MapPinIcon className="w-5 h-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-[#362630] group-hover:text-[#881337] transition-colors">
                  તમારા શહેરમાં આગામી શો માટે નામ નોંધાવો
                </span>
                <span className="block text-xs text-stone-500">
                  Request an Ek Duje Ke Liye show in your City / State
                </span>
              </span>
              <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-50 text-[#881337] px-3 py-1.5 text-xs font-extrabold group-hover:bg-[#BE123C] group-hover:text-white transition-colors shrink-0">
                <span>Notify</span>
                <ChevronRightIcon className="w-3.5 h-3.5" />
              </span>
            </Link>
          </div>
        )}
      </main>

      {/* Clean Footer */}
      <footer className="relative z-10 w-full max-w-[540px] mx-auto px-4 pb-8 pt-4 text-center flex flex-col items-center gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 min-h-[44px] px-5 py-2 rounded-full bg-white hover:bg-rose-50 text-[#881337] text-xs font-bold shadow-2xs border border-rose-200/80 transition-all hover:scale-[1.02] active:scale-95 cursor-pointer"
        >
          <span>Visit Full Ek Duje Ke Liye Website</span>
          <ExternalLinkIcon className="w-3.5 h-3.5 opacity-75" />
        </Link>
        <p className="text-[12px] font-semibold text-[#362630]/65">
          Ek Duje Ke Liye • by Manish Vaghasiya
        </p>
      </footer>

      {/* Share Modal */}
      {shareModalItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Share event link"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setShareModalItem(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-2xl text-center space-y-4 border border-rose-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-stone-100">
              <h3 className="font-bold text-base text-[#362630]">Share Link</h3>
              <button
                type="button"
                onClick={() => setShareModalItem(null)}
                aria-label="Close share dialog"
                className="w-10 h-10 rounded-full flex items-center justify-center text-stone-400 hover:text-stone-800 hover:bg-stone-100 cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <div className="text-left space-y-1">
              <p className="text-sm font-bold text-[#362630] line-clamp-2">
                {shareModalItem.title}
              </p>
              <p className="text-xs text-stone-500 font-mono truncate">
                {shareModalItem.url}
              </p>
            </div>

            <div className="space-y-2 pt-2">
              <button
                type="button"
                onClick={() => handleCopy(shareModalItem.url)}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-full bg-rose-50 hover:bg-rose-100 text-[#881337] font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-95 border border-rose-200"
              >
                {copiedLink === shareModalItem.url ? (
                  <>
                    <CheckIcon className="w-4 h-4 text-emerald-700" />
                    <span>Copied to Clipboard!</span>
                  </>
                ) : (
                  <>
                    <Share2Icon className="w-4 h-4" />
                    <span>Copy Link</span>
                  </>
                )}
              </button>

              <a
                href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                  `${shareModalItem.title}\n${shareModalItem.url}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[44px] py-2.5 px-4 rounded-full bg-[#25D366]/10 hover:bg-[#25D366]/20 text-[#128C7E] font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <WhatsappIcon className="w-4 h-4 text-[#25D366]" />
                <span>Share on WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface EventBioCardProps {
  link: BioLinkItem;
  ctaLabel: string;
  onShare: (e: React.MouseEvent) => void;
  onClick: () => void;
}

function EventBioCard({ link, ctaLabel, onShare, onClick }: EventBioCardProps) {
  const [imgError, setImgError] = useState(false);
  const isExternal = link.url.startsWith('http://') || link.url.startsWith('https://');
  const city = resolveLinkCity(link);
  const showBanner = Boolean(link.thumbnailUrl && !imgError);
  const showBadge = Boolean(
    link.badge &&
    link.badge.trim().toLowerCase() !== city.toLowerCase()
  );

  return (
    <div
      className={`group flex items-center gap-1.5 rounded-2xl bg-white p-2 sm:p-2.5 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md border ${
        link.isHighlighted
          ? 'border-rose-200 ring-1 ring-rose-300/35 shadow-[0_4px_14px_rgba(190,18,60,0.06)] hover:border-[#BE123C]/45'
          : 'border-stone-200/80 shadow-2xs hover:border-rose-300/70'
      }`}
    >
      <a
        href={link.url}
        target={isExternal ? '_blank' : '_self'}
        rel={isExternal ? 'noopener noreferrer' : undefined}
        onClick={onClick}
        className="flex flex-1 min-w-0 items-center gap-2.5 sm:gap-3.5 cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BE123C]"
      >
        {/* Left Uncropped Banner / Poster Thumbnail */}
        <div className="relative w-14 h-14 sm:w-[72px] sm:h-[72px] shrink-0 overflow-hidden rounded-xl bg-rose-50/90 border border-rose-100 flex items-center justify-center">
          {showBanner ? (
            <>
              <img
                src={link.thumbnailUrl}
                alt=""
                aria-hidden="true"
                loading="lazy"
                decoding="async"
                className="absolute inset-0 w-full h-full object-cover scale-125 opacity-35 blur-md saturate-150"
              />
              <img
                src={link.thumbnailUrl}
                alt=""
                loading="lazy"
                decoding="async"
                onError={() => setImgError(true)}
                className="relative z-10 w-full h-full object-contain"
              />
            </>
          ) : (
            renderThumbnailIcon(link.icon)
          )}
        </div>

        {/* Structured Middle Metadata */}
        <div className="min-w-0 flex-1 py-0.5 text-left">
          <strong className="block text-[14px] sm:text-[15px] font-bold text-[#362630] leading-snug line-clamp-2 tracking-tight group-hover:text-[#881337] transition-colors">
            {link.title}
          </strong>

          {link.subtitle && (
            <span className="mt-1 flex items-start gap-1 text-[12px] text-stone-600 font-medium leading-snug">
              <CalendarIcon className="w-3.5 h-3.5 text-[#BE123C]/75 shrink-0 mt-0.5" />
              <span className="line-clamp-2 sm:line-clamp-1">{link.subtitle}</span>
            </span>
          )}

          {(city || showBadge) && (
            <div className="mt-1.5 flex items-center flex-wrap gap-1.5">
              {city && (
                <span className="inline-flex items-center gap-0.5 text-[10.5px] font-bold text-[#881337] bg-rose-50 border border-rose-200/70 px-2 py-0.5 rounded-full">
                  <MapPinIcon className="w-2.5 h-2.5 shrink-0" />
                  <span>{city}</span>
                </span>
              )}
              {showBadge && (
                <span className="inline-flex items-center text-[10.5px] font-bold text-amber-800 bg-amber-50 border border-amber-200/80 px-2 py-0.5 rounded-full">
                  {link.badge}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Right Book/Open CTA Pill */}
        <span className="inline-flex items-center gap-0.5 sm:gap-1 rounded-full bg-[#BE123C] text-white group-hover:bg-[#881337] px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-extrabold shadow-2xs transition-colors shrink-0 whitespace-nowrap">
          <span>{ctaLabel}</span>
          <ChevronRightIcon className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
        </span>
      </a>

      {/* Share Action (Sibling Button — valid HTML) */}
      <button
        type="button"
        onClick={onShare}
        title="Share link"
        aria-label={`Share ${link.title}`}
        className="w-10 h-10 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-stone-400 hover:text-[#881337] hover:bg-rose-50 active:scale-90 transition-all shrink-0 cursor-pointer"
      >
        <Share2Icon className="w-4 h-4" />
      </button>
    </div>
  );
}
