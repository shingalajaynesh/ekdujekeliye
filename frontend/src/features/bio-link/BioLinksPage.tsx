'use client';

import React, { useState, useEffect } from 'react';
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
  ExternalLinkIcon,
  Share2Icon,
  CheckIcon,
  InstagramIcon,
  WhatsappIcon,
  YoutubeIcon,
  XIcon
} from '../../components/Icons';
import { bioLinkApi } from '../../services/bioLinkApi';
import { BioLinkItem, BioLinkPublicData } from '../../types/bioLink';
import toast from 'react-hot-toast';

const FALLBACK_DATA: BioLinkPublicData = {
  profileTitle: 'Ek Duje Ke Liye',
  profileTagline: 'by MANISH VAGHASIYA',
  profileBio: `एक दूजे के लिए ❤️ by \nMANISH VAGHASIYA\nपति-पत्नी के बीच प्यार, विश्वास और\nमजबूत रिश्ते की गहरी समझ।`,
  avatarUrl: '/logo.png',
  socialLinks: {
    instagram: 'https://instagram.com/ekdujekeliye01',
    whatsapp: '918320594829',
    youtube: '',
    website: 'https://www.ekdujekeliye.in'
  },
  links: [
    {
      id: 'default_parivarotsav',
      title: 'Parivarotsav Rajkot - 7 Oct 2026',
      subtitle: 'Hemugadhvi Hall, Tagore Road, Rajkot • 07 October',
      url: 'https://wowsly.com/events/parivarotsav-in-rajkot/3401',
      badge: 'Rajkot • 7 Oct',
      icon: 'Users',
      thumbnailUrl: '/images/linktree/parivarotsav_rajkot.jpeg',
      group: 'Family Programs',
      isActive: true,
      isHighlighted: false,
      order: 0
    },
    {
      id: 'default_surat_world_record',
      title: 'Ek Duje Ke Liye - World Record Couple Seminar',
      subtitle: 'Surat • 25 October 2026 • 3,350 Couples Grand Finale',
      url: 'https://www.ekdujekeliye.in/event/couple-seminar-25-october-2026',
      badge: 'World Record',
      icon: 'Ticket',
      thumbnailUrl: '/images/linktree/surat.jpg',
      group: 'Grand Finale 2026',
      isActive: true,
      isHighlighted: true,
      order: 1
    },
    {
      id: 'default_jamnagar_event',
      title: 'Ek Duje Ke Liye Jamnagar - 2 Oct 2026',
      subtitle: 'Town Hall Jamnagar by Manish Vaghasiya',
      url: 'https://heyjoin.me/e/ek-duje-ke-liye-jamnagar-by-manish-vaghasiya-02-oct-town-hall?source=direct',
      badge: 'Jamnagar • 2 Oct',
      icon: 'Calendar',
      thumbnailUrl: '/images/linktree/surat.jpg',
      group: 'Gujarat Seminars',
      isActive: true,
      isHighlighted: false,
      order: 2
    },
    {
      id: 'default_ahmedabad_event',
      title: 'Ek Dooje Ke Liye - Ahmedabad 03 Oct Seminar',
      subtitle: 'Sardar Patel Auditorium, Nikol • 03 October',
      url: 'https://www.ekdujekeliye.in/event-card/3oct',
      badge: 'Ahmedabad • 3 Oct',
      icon: 'Calendar',
      thumbnailUrl: '/images/linktree/surat.jpg',
      group: 'Gujarat Seminars',
      isActive: true,
      isHighlighted: false,
      order: 3
    },
    {
      id: 'default_rajkot_event',
      title: 'Ek Duje Ke Liye ( RAJKOT 6-10-26 ) by 𝐒𝐀𝐏𝐏𝐇𝐈𝐑𝐄 𝐄𝐕𝐄𝐍𝐓𝐒',
      subtitle: 'Rajkot • 06th October by Sapphire Events',
      url: 'https://wowsly.com/events/ek-duje-ke-liye---06ᵗʰ-october-rajkot/3399',
      badge: 'Rajkot • 6 Oct',
      icon: 'Calendar',
      thumbnailUrl: '/images/linktree/rajkot.png',
      group: 'Gujarat Seminars',
      isActive: false,
      isHighlighted: false,
      order: 4
    },
    {
      id: 'default_rajkot_27oct_event',
      title: 'Ek Duje Ke Liye ( RAJKOT 27-10-26 ) by SHREE AKSHAR EVENT',
      subtitle: 'Pramukh Swami Auditorium, Raiya Road, Rajkot • 27 October',
      url: 'https://wowsly.com/events/ek-duje-ke-liye-manish-vaghasiya/3546',
      badge: 'Rajkot • 27 Oct',
      icon: 'Calendar',
      thumbnailUrl: '/images/linktree/d81b7198c.jpg',
      group: 'Gujarat Seminars',
      isActive: true,
      isHighlighted: false,
      order: 5
    },
    {
      id: 'default_bhavnagar_event',
      title: 'Ek Duje Ke Liye | Bhavnagar 8-10-2026',
      subtitle: 'Bhavnagar • 08th October',
      url: 'https://wowsly.com/events/ek-duje-ke-liye/3413',
      badge: 'Bhavnagar • 8 Oct',
      icon: 'Calendar',
      thumbnailUrl: '/images/linktree/bhavnagar.png',
      group: 'Gujarat Seminars',
      isActive: true,
      isHighlighted: false,
      order: 6
    },
    {
      id: 'default_vadodara_event',
      title: 'Ek Duje Ke Liye - 23 oct Ekaa Event | Ekaa Events',
      subtitle: 'Vadodara • 23rd October by Ekaa Events',
      url: 'https://ekaaevent.com/events/ek-duje-ke-liye-ekaa-event',
      badge: 'Vadodara • 23 Oct',
      icon: 'Calendar',
      thumbnailUrl: '/images/linktree/vadodara.jpg',
      group: 'Gujarat Seminars',
      isActive: true,
      isHighlighted: false,
      order: 7
    },
    {
      id: 'default_event_cards',
      title: 'Personalized Couple Event Cards',
      subtitle: 'Generate your free custom couple invitation card',
      url: 'https://www.ekdujekeliye.in/event-card',
      badge: 'Free Card',
      icon: 'Sparkles',
      thumbnailUrl: '/logo.png',
      group: 'Special Initiatives',
      isActive: true,
      isHighlighted: false,
      order: 8
    },
    {
      id: 'default_quiz',
      title: '60-Second Relationship Harmony Quiz',
      subtitle: 'Discover your couple bond score & guidance from Mr. Manish Vaghasiya',
      url: '/#quiz',
      badge: 'Free Quiz',
      icon: 'Sparkles',
      thumbnailUrl: '/logo.png',
      group: 'Couple Assessment',
      isActive: true,
      isHighlighted: false,
      order: 9
    },
    {
      id: 'default_whatsapp',
      title: 'Official WhatsApp Helpline & Inquiries',
      subtitle: 'Direct WhatsApp assistance for passes and registrations',
      url: 'https://wa.me/918320594829?text=Hello%20Ek%20Duje%20Ke%20Liye%20Team',
      badge: 'WhatsApp',
      icon: 'MessageCircle',
      thumbnailUrl: '/logo.png',
      group: 'Direct Support',
      isActive: true,
      isHighlighted: false,
      order: 10
    },
    {
      id: 'default_website',
      title: 'Ek Duje Ke Liye Official Website',
      subtitle: 'Explore full gallery, stories and seminars',
      url: 'https://www.ekdujekeliye.in',
      badge: 'Website',
      icon: 'Globe',
      thumbnailUrl: '/logo.png',
      group: 'Official',
      isActive: true,
      isHighlighted: false,
      order: 11
    }
  ]
};

function renderThumbnailIcon(iconType?: string) {
  switch (iconType) {
    case 'Ticket':
      return <TicketIcon className="w-5 h-5 text-[#362630]" />;
    case 'Calendar':
      return <CalendarIcon className="w-5 h-5 text-[#362630]" />;
    case 'Sparkles':
      return <SparklesIcon className="w-5 h-5 text-[#362630]" />;
    case 'Heart':
      return <HeartIcon className="w-5 h-5 text-[#362630]" />;
    case 'Users':
      return <UsersIcon className="w-5 h-5 text-[#362630]" />;
    case 'MapPin':
      return <MapPinIcon className="w-5 h-5 text-[#362630]" />;
    case 'MessageCircle':
      return <MessageCircleIcon className="w-5 h-5 text-[#362630]" />;
    case 'Video':
      return <VideoIcon className="w-5 h-5 text-[#362630]" />;
    case 'Award':
      return <AwardIcon className="w-5 h-5 text-[#362630]" />;
    case 'Globe':
      return <GlobeIcon className="w-5 h-5 text-[#362630]" />;
    default:
      return <TicketIcon className="w-5 h-5 text-[#362630]" />;
  }
}

export function BioLinksPage() {
  const [data, setData] = useState<BioLinkPublicData>(FALLBACK_DATA);
  const [copiedLink, setCopiedLink] = useState<string | null>(null);
  const [shareModalItem, setShareModalItem] = useState<{ title: string; url: string } | null>(null);

  useEffect(() => {
    let isMounted = true;
    bioLinkApi
      .getPublicLinks()
      .then((res) => {
        if (isMounted && res && res.links && res.links.length > 0) {
          setData(res);
        }
      })
      .catch((err) => {
        console.error('Failed to load bio links:', err);
      });

    return () => {
      isMounted = false;
    };
  }, []);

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

  // Filter active links
  const activeLinks = (data.links || []).filter((link) => link.isActive !== false);

  // Group active links by their section group
  const groupedLinks = activeLinks.reduce<Record<string, BioLinkItem[]>>((acc, item) => {
    const groupName = item.group || 'Links';
    if (!acc[groupName]) acc[groupName] = [];
    acc[groupName].push(item);
    return acc;
  }, {});

  const groups = Object.keys(groupedLinks);
  const hasMultipleMeaningfulGroups =
    groups.length > 1 && groups.some((g) => g !== 'Links' && g !== 'Events');

  const profilePageUrl =
    typeof window !== 'undefined' ? window.location.href : 'https://www.ekdujekeliye.in/links';

  return (
    <div className="min-h-screen bg-[#f5e1e4] text-[#362630] font-sans selection:bg-[#362630]/10 selection:text-[#362630] flex flex-col justify-between relative overflow-x-hidden">
      {/* Top Floating Action Bar */}
      <header className="sticky top-0 z-30 w-full backdrop-blur-md bg-[#f5e1e4]/70 px-4 py-3 border-b border-[#362630]/5">
        <div className="max-w-[580px] mx-auto flex items-center justify-between">
          <Link
            href="/"
            title="Ek Duje Ke Liye Homepage"
            className="flex items-center gap-2 p-1 rounded-full text-[#362630] hover:bg-black/5 transition-colors"
          >
            <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center shadow-xs overflow-hidden p-1 border border-black/5">
              <img src="/logo.png" alt="Ek Duje Ke Liye" className="w-full h-full object-contain" />
            </div>
            <span className="text-xs font-bold tracking-tight text-[#362630] hidden xs:inline">
              ekdujekeliye.in
            </span>
          </Link>

          <button
            type="button"
            onClick={(e) => handleShareClick(e, data.profileTitle, profilePageUrl)}
            aria-label="Share profile"
            className="w-9 h-9 rounded-full bg-white text-[#362630] flex items-center justify-center shadow-xs hover:bg-white/80 active:scale-95 transition-all cursor-pointer border border-black/5"
            title="Share Profile"
          >
            <Share2Icon className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Linktree Profile Canvas */}
      <main className="w-full max-w-[580px] mx-auto px-4 pt-6 pb-12 flex-1 flex flex-col items-center">
        {/* Profile Avatar */}
        <div className="relative mb-3">
          <div className="w-24 h-24 rounded-full bg-white p-1 shadow-sm border border-black/5 flex items-center justify-center overflow-hidden">
            <img
              src={data.avatarUrl || '/logo.png'}
              alt={data.profileTitle || 'Ek Duje Ke Liye'}
              className="w-full h-full object-contain rounded-full"
            />
          </div>
        </div>

        {/* Profile Title */}
        <h1 className="text-[20px] sm:text-[22px] font-bold text-[#362630] tracking-tight text-center">
          {data.profileTitle || 'Ek Duje Ke Liye'}
        </h1>

        {/* Profile Bio */}
        {data.profileBio && (
          <div className="mt-1 px-4 max-w-[420px] mx-auto text-center">
            <p className="whitespace-pre-line text-[#362630] text-[14px] sm:text-[15px] font-medium leading-relaxed">
              {data.profileBio}
            </p>
          </div>
        )}

        {/* Centered Social Icons Row */}
        <div className="flex items-center justify-center gap-3 mt-3 mb-5">
          {data.socialLinks?.instagram && (
            <a
              href={data.socialLinks.instagram}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram"
              title="Follow on Instagram"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#362630] hover:scale-110 active:scale-95 transition-transform"
            >
              <InstagramIcon className="w-6 h-6" />
            </a>
          )}

          {data.socialLinks?.whatsapp && (
            <a
              href={
                data.socialLinks.whatsapp.startsWith('http')
                  ? data.socialLinks.whatsapp
                  : `https://wa.me/${data.socialLinks.whatsapp.replace(/\D/g, '')}?text=Hello%20Ek%20Duje%20Ke%20Liye`
              }
              target="_blank"
              rel="noopener noreferrer"
              aria-label="WhatsApp"
              title="WhatsApp Helpline"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#362630] hover:scale-110 active:scale-95 transition-transform"
            >
              <WhatsappIcon className="w-6 h-6" />
            </a>
          )}

          {data.socialLinks?.youtube && (
            <a
              href={data.socialLinks.youtube}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="YouTube"
              title="Watch on YouTube"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#362630] hover:scale-110 active:scale-95 transition-transform"
            >
              <YoutubeIcon className="w-6 h-6" />
            </a>
          )}

          {data.socialLinks?.website && (
            <a
              href={data.socialLinks.website}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Official Website"
              title="Visit Official Website"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#362630] hover:scale-110 active:scale-95 transition-transform"
            >
              <GlobeIcon className="w-5 h-5" />
            </a>
          )}
        </div>

        {/* Vertical Stack of Linktree Rounded-Full Pill Buttons */}
        <div className="w-full space-y-3.5 sm:space-y-4">
          {hasMultipleMeaningfulGroups ? (
            groups.map((groupName) => (
              <div key={groupName} className="space-y-3.5">
                {groupName !== 'Links' && groupName !== 'Events' && (
                  <h3 className="text-center font-bold text-[14px] sm:text-[15px] text-[#362630] pt-2 pb-0.5 tracking-tight">
                    {groupName}
                  </h3>
                )}

                <div className="space-y-3.5">
                  {groupedLinks[groupName].map((link) => (
                    <LinktreePillButton
                      key={link.id}
                      link={link}
                      onShare={(e) => handleShareClick(e, link.title, link.url)}
                      onClick={() => handleLinkClick(link)}
                    />
                  ))}
                </div>
              </div>
            ))
          ) : (
            activeLinks.map((link) => (
              <LinktreePillButton
                key={link.id}
                link={link}
                onShare={(e) => handleShareClick(e, link.title, link.url)}
                onClick={() => handleLinkClick(link)}
              />
            ))
          )}
        </div>
      </main>

      {/* Linktree Clean Footer */}
      <footer className="w-full max-w-[580px] mx-auto px-4 py-8 text-center flex flex-col items-center gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/70 hover:bg-white text-[#362630] text-xs font-semibold shadow-2xs border border-[#362630]/10 transition-all hover:scale-105 active:scale-95 cursor-pointer"
        >
          <span>Visit Official Ek Duje Ke Liye Website</span>
          <ExternalLinkIcon className="w-3.5 h-3.5 opacity-70" />
        </Link>
        <p className="text-[12px] font-semibold text-[#362630]/70">
          Ek Duje Ke Liye • by Manish Vaghasiya
        </p>
      </footer>

      {/* Share Bottom Sheet / Modal */}
      {shareModalItem && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setShareModalItem(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl text-center space-y-4 border border-black/5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-stone-100">
              <h3 className="font-bold text-base text-[#362630]">Share Link</h3>
              <button
                type="button"
                onClick={() => setShareModalItem(null)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-stone-400 hover:text-stone-800 hover:bg-stone-100 cursor-pointer"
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
              {/* Copy Link Button */}
              <button
                type="button"
                onClick={() => handleCopy(shareModalItem.url)}
                className="w-full py-3 px-4 rounded-full bg-[#f5e1e4] hover:bg-[#ebd3d7] text-[#362630] font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-95"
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

              {/* Share on WhatsApp */}
              <a
                href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                  `${shareModalItem.title}\n${shareModalItem.url}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 px-4 rounded-full bg-[#25D366]/10 hover:bg-[#25D366]/20 text-[#128C7E] font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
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

/**
 * Signature Linktree Rounded-Full Pill Button
 */
interface LinktreePillButtonProps {
  link: BioLinkItem;
  onShare: (e: React.MouseEvent) => void;
  onClick: () => void;
}

function LinktreePillButton({ link, onShare, onClick }: LinktreePillButtonProps) {
  const isExternal = link.url.startsWith('http://') || link.url.startsWith('https://');

  return (
    <div className="relative group w-full">
      <a
        href={link.url}
        target={isExternal ? '_blank' : '_self'}
        rel={isExternal ? 'noopener noreferrer' : undefined}
        onClick={onClick}
        className={`w-full min-h-[58px] sm:min-h-[62px] bg-white rounded-full shadow-[0_2px_8px_rgba(0,0,0,0.06)] hover:shadow-[0_4px_16px_rgba(0,0,0,0.09)] transition-all duration-150 hover:scale-[1.012] active:scale-[0.988] flex items-center relative px-2.5 py-2 cursor-pointer border ${
          link.isHighlighted
            ? 'border-rose-300 ring-2 ring-rose-300/40'
            : 'border-transparent'
        }`}
      >
        {/* Left Thumbnail or Icon */}
        <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full overflow-hidden flex items-center justify-center flex-shrink-0 bg-[#f5e1e4] p-1 border border-black/5">
          {link.thumbnailUrl ? (
            <img
              src={link.thumbnailUrl}
              alt=""
              className="w-full h-full object-cover rounded-full"
            />
          ) : (
            renderThumbnailIcon(link.icon)
          )}
        </div>

        {/* Center Title (Prominently Centered Linktree Style) */}
        <div className="flex-1 px-3 sm:px-4 text-center">
          <span className="text-[14px] sm:text-[15.5px] font-semibold text-[#362630] line-clamp-2 leading-snug tracking-tight">
            {link.title}
          </span>
        </div>

        {/* Right 3-Dots Share Button */}
        <button
          type="button"
          onClick={onShare}
          title="Share link"
          aria-label={`Share ${link.title}`}
          className="w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-[#362630]/60 hover:text-[#362630] hover:bg-black/5 active:scale-90 transition-all flex-shrink-0 cursor-pointer"
        >
          {/* Vertical 3 dots */}
          <svg
            width="4"
            height="14"
            viewBox="0 0 4 14"
            fill="currentColor"
            className="pointer-events-none"
          >
            <circle cx="2" cy="2" r="1.5" />
            <circle cx="2" cy="7" r="1.5" />
            <circle cx="2" cy="12" r="1.5" />
          </svg>
        </button>
      </a>
    </div>
  );
}
