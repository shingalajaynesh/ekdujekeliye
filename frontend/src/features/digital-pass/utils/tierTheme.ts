import type { PassData } from '../types';

export interface TierTheme {
  id: string;
  name: string;
  badge: string;
  subtitle: string;
  headerGradient: string;
  trimGradient: string;
  cardBorder: string;
  cardRing: string;
  accentText: string;
  lightAccentText: string;
  badgeBg: string;
  gateBadge: string;
  gateText: string;
  priceText: string;
  photoBorder: string;
  pillBorder: string;
  canvas: {
    headerBgStart: string;
    headerBgMid: string;
    headerBgEnd: string;
    trimColor: string;
    trimMidColor: string;
    subColor: string;
    gateColor: string;
    badgeBg: string;
    badgeText: string;
    photoRing: string;
    accent: string;
    cardBorder: string;
  };
}

export const TIER_THEMES: Record<string, TierTheme> = {
  'forever-love': {
    id: 'forever-love',
    name: 'Forever Love',
    badge: 'VVIP FRONT ROW',
    subtitle: 'The Ultimate Ek Duje Ke Liye Experience',
    headerGradient: 'from-[#241203] via-[#3a1d05] to-[#120801]',
    trimGradient: 'from-amber-400 via-yellow-300 to-amber-500',
    cardBorder: 'border-amber-500/40 hover:border-amber-400',
    cardRing: 'ring-amber-400/20',
    accentText: 'text-amber-300',
    lightAccentText: 'text-amber-800',
    badgeBg: 'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 text-stone-950 font-black shadow-md shadow-amber-500/25',
    gateBadge: 'bg-amber-400/10 border-amber-400/40 text-amber-300',
    gateText: 'text-amber-400',
    priceText: 'text-amber-300',
    photoBorder: 'border-amber-400 ring-2 ring-amber-400/30',
    pillBorder: 'border-amber-500/40',
    canvas: {
      headerBgStart: '#241203',
      headerBgMid: '#3A1D05',
      headerBgEnd: '#120801',
      trimColor: '#F59E0B',
      trimMidColor: '#FDE047',
      subColor: '#FDE68A',
      gateColor: '#FBBF24',
      badgeBg: '#F59E0B',
      badgeText: '#0C0A09',
      photoRing: '#FBBF24',
      accent: '#92400E',
      cardBorder: 'rgba(245, 158, 11, 0.45)'
    }
  },
  'beloved': {
    id: 'beloved',
    name: 'Beloved',
    badge: 'PRIME EXECUTIVE',
    subtitle: 'A Premium Couple Experience',
    headerGradient: 'from-[#111236] via-[#1e1b4b] to-[#0a0a23]',
    trimGradient: 'from-indigo-400 via-blue-300 to-indigo-500',
    cardBorder: 'border-indigo-500/40 hover:border-indigo-400',
    cardRing: 'ring-indigo-400/20',
    accentText: 'text-indigo-300',
    lightAccentText: 'text-indigo-800',
    badgeBg: 'bg-gradient-to-r from-indigo-500 via-indigo-400 to-blue-500 text-white font-black shadow-md shadow-indigo-500/25',
    gateBadge: 'bg-indigo-400/10 border-indigo-400/40 text-indigo-300',
    gateText: 'text-indigo-400',
    priceText: 'text-indigo-300',
    photoBorder: 'border-indigo-400 ring-2 ring-indigo-400/30',
    pillBorder: 'border-indigo-500/40',
    canvas: {
      headerBgStart: '#111236',
      headerBgMid: '#1E1B4B',
      headerBgEnd: '#0A0A23',
      trimColor: '#818CF8',
      trimMidColor: '#93C5FD',
      subColor: '#C7D2FE',
      gateColor: '#818CF8',
      badgeBg: '#6366F1',
      badgeText: '#FFFFFF',
      photoRing: '#818CF8',
      accent: '#3730A3',
      cardBorder: 'rgba(99, 102, 241, 0.45)'
    }
  },
  'pure-love': {
    id: 'pure-love',
    name: 'Pure Love',
    badge: 'CENTER HEART',
    subtitle: 'Closer to the Stage, Closer to the Experience',
    headerGradient: 'from-[#4c0519] via-[#881337] to-[#2a020d]',
    trimGradient: 'from-rose-400 via-pink-300 to-rose-500',
    cardBorder: 'border-rose-500/40 hover:border-rose-400',
    cardRing: 'ring-rose-400/20',
    accentText: 'text-rose-300',
    lightAccentText: 'text-[#881337]',
    badgeBg: 'bg-gradient-to-r from-rose-600 via-rose-500 to-pink-500 text-white font-black shadow-md shadow-rose-500/25',
    gateBadge: 'bg-rose-400/10 border-rose-400/40 text-rose-300',
    gateText: 'text-rose-400',
    priceText: 'text-rose-300',
    photoBorder: 'border-rose-400 ring-2 ring-rose-400/30',
    pillBorder: 'border-rose-500/40',
    canvas: {
      headerBgStart: '#4C0519',
      headerBgMid: '#881337',
      headerBgEnd: '#2A020D',
      trimColor: '#FB7185',
      trimMidColor: '#F9A8D4',
      subColor: '#FECDD3',
      gateColor: '#FB7185',
      badgeBg: '#E11D48',
      badgeText: '#FFFFFF',
      photoRing: '#FB7185',
      accent: '#881337',
      cardBorder: 'rgba(244, 63, 94, 0.45)'
    }
  },
  'warm-hug': {
    id: 'warm-hug',
    name: 'Warm Hug',
    badge: 'CLASSIC COUPLE',
    subtitle: 'A Beautiful Experience for Two',
    headerGradient: 'from-[#431407] via-[#7c2d12] to-[#270b04]',
    trimGradient: 'from-orange-400 via-amber-300 to-orange-500',
    cardBorder: 'border-orange-500/40 hover:border-orange-400',
    cardRing: 'ring-orange-400/20',
    accentText: 'text-orange-300',
    lightAccentText: 'text-orange-800',
    badgeBg: 'bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 text-white font-black shadow-md shadow-orange-500/25',
    gateBadge: 'bg-orange-400/10 border-orange-400/40 text-orange-300',
    gateText: 'text-orange-400',
    priceText: 'text-orange-300',
    photoBorder: 'border-orange-400 ring-2 ring-orange-400/30',
    pillBorder: 'border-orange-500/40',
    canvas: {
      headerBgStart: '#431407',
      headerBgMid: '#7C2D12',
      headerBgEnd: '#270B04',
      trimColor: '#FB923C',
      trimMidColor: '#FCD34D',
      subColor: '#FED7AA',
      gateColor: '#FB923C',
      badgeBg: '#F97316',
      badgeText: '#FFFFFF',
      photoRing: '#FB923C',
      accent: '#9A3412',
      cardBorder: 'rgba(249, 115, 22, 0.45)'
    }
  },
  'heartbeat': {
    id: 'heartbeat',
    name: 'Heartbeat',
    badge: 'WORLD RECORD COUPLE PASS',
    subtitle: 'Be Part of History Together',
    headerGradient: 'from-[#022c22] via-[#064e3b] to-[#011712]',
    trimGradient: 'from-emerald-400 via-teal-300 to-emerald-500',
    cardBorder: 'border-emerald-500/40 hover:border-emerald-400',
    cardRing: 'ring-emerald-400/20',
    accentText: 'text-emerald-300',
    lightAccentText: 'text-emerald-800',
    badgeBg: 'bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-600 text-white font-black shadow-md shadow-emerald-500/25',
    gateBadge: 'bg-emerald-400/10 border-emerald-400/40 text-emerald-300',
    gateText: 'text-emerald-400',
    priceText: 'text-emerald-300',
    photoBorder: 'border-emerald-400 ring-2 ring-emerald-400/30',
    pillBorder: 'border-emerald-500/40',
    canvas: {
      headerBgStart: '#022C22',
      headerBgMid: '#064E3B',
      headerBgEnd: '#011712',
      trimColor: '#34D399',
      trimMidColor: '#5EEAD4',
      subColor: '#A7F3D0',
      gateColor: '#34D399',
      badgeBg: '#10B981',
      badgeText: '#FFFFFF',
      photoRing: '#34D399',
      accent: '#065F46',
      cardBorder: 'rgba(16, 185, 129, 0.45)'
    }
  },
  'vvip': {
    id: 'vvip',
    name: 'Special VVIP Guest',
    badge: 'SPECIAL VVIP GUEST',
    subtitle: 'Honored Dignitary & VVIP Special Admission',
    headerGradient: 'from-amber-950 via-[#261502] to-stone-950',
    trimGradient: 'from-amber-300 via-yellow-200 to-amber-500',
    cardBorder: 'border-amber-400/80 hover:border-amber-300',
    cardRing: 'ring-amber-400/40',
    accentText: 'text-amber-300',
    lightAccentText: 'text-amber-900',
    badgeBg: 'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 text-stone-950 font-black shadow-lg shadow-amber-400/30',
    gateBadge: 'bg-amber-400/20 border-amber-400/50 text-amber-300',
    gateText: 'text-amber-300',
    priceText: 'text-amber-300',
    photoBorder: 'border-amber-400 ring-4 ring-amber-400/40',
    pillBorder: 'border-amber-400/60',
    canvas: {
      headerBgStart: '#451A03',
      headerBgMid: '#261502',
      headerBgEnd: '#0C0A09',
      trimColor: '#FCD34D',
      trimMidColor: '#FEF08A',
      subColor: '#FDE68A',
      gateColor: '#FCD34D',
      badgeBg: '#FBBF24',
      badgeText: '#0C0A09',
      photoRing: '#FBBF24',
      accent: '#78350F',
      cardBorder: 'rgba(251, 191, 36, 0.75)'
    }
  },
  'vip': {
    id: 'vip',
    name: 'VIP Special Guest',
    badge: 'VIP SPECIAL GUEST',
    subtitle: 'Honored Dignitary & Guest Admission',
    headerGradient: 'from-stone-950 via-[#1c1917] to-neutral-900',
    trimGradient: 'from-amber-400 via-yellow-200 to-amber-500',
    cardBorder: 'border-amber-400/60 hover:border-amber-300',
    cardRing: 'ring-amber-400/30',
    accentText: 'text-amber-300',
    lightAccentText: 'text-amber-900',
    badgeBg: 'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 text-stone-950 font-black shadow-md shadow-amber-400/30',
    gateBadge: 'bg-amber-400/10 border-amber-400/40 text-amber-300',
    gateText: 'text-amber-300',
    priceText: 'text-amber-300',
    photoBorder: 'border-amber-400 ring-2 ring-amber-400/40',
    pillBorder: 'border-amber-500/50',
    canvas: {
      headerBgStart: '#0C0A09',
      headerBgMid: '#1C1917',
      headerBgEnd: '#171717',
      trimColor: '#FBBF24',
      trimMidColor: '#FEF08A',
      subColor: '#FDE68A',
      gateColor: '#FCD34D',
      badgeBg: '#FBBF24',
      badgeText: '#0C0A09',
      photoRing: '#FBBF24',
      accent: '#78350F',
      cardBorder: 'rgba(251, 191, 36, 0.6)'
    }
  },
  'classic': {
    id: 'classic',
    name: 'Couple Pass',
    badge: 'OFFICIAL PASS',
    subtitle: 'A Special Program for Couples',
    headerGradient: 'from-rose-950 via-rose-900 to-stone-950',
    trimGradient: 'from-rose-400 via-amber-300 to-rose-500',
    cardBorder: 'border-rose-500/30 hover:border-rose-400',
    cardRing: 'ring-rose-400/20',
    accentText: 'text-rose-300',
    lightAccentText: 'text-[#881337]',
    badgeBg: 'bg-gradient-to-r from-rose-600 to-amber-600 text-white font-black shadow-md shadow-rose-600/20',
    gateBadge: 'bg-rose-400/10 border-rose-400/40 text-rose-300',
    gateText: 'text-rose-400',
    priceText: 'text-rose-300',
    photoBorder: 'border-rose-400 ring-2 ring-rose-400/30',
    pillBorder: 'border-rose-500/40',
    canvas: {
      headerBgStart: '#4C0519',
      headerBgMid: '#881337',
      headerBgEnd: '#0C0A09',
      trimColor: '#FB7185',
      trimMidColor: '#FCD34D',
      subColor: '#FECDD3',
      gateColor: '#FB7185',
      badgeBg: '#E11D48',
      badgeText: '#FFFFFF',
      photoRing: '#FB7185',
      accent: '#881337',
      cardBorder: 'rgba(244, 63, 94, 0.35)'
    }
  }
};

/**
 * Resolves the appropriate tier theme for a pass with bulletproof detection
 */
export function resolveTierTheme(pass: PassData): TierTheme {
  // Theme chosen for the tier in the event editor wins; name matching below is for older events.
  const chosen = String(pass.zoneTheme || '').trim();
  if (chosen && TIER_THEMES[chosen]) return TIER_THEMES[chosen];

  const zoneId = String(pass.zoneId || '').toLowerCase();
  const zoneName = String(pass.zoneName || '').toLowerCase();
  const inquiryId = String(pass.inquiryId || '').toUpperCase();

  // 0. Special VVIP Check
  if (
    zoneId.includes('vvip') ||
    zoneName.includes('vvip') ||
    inquiryId.includes('-VVIP-') ||
    inquiryId.startsWith('EKDL-VVIP')
  ) {
    return TIER_THEMES['vvip'];
  }

  // 1. VIP Check
  if (
    zoneId.includes('vip') ||
    zoneName.includes('vip') ||
    inquiryId.startsWith('VIP') ||
    inquiryId.includes('-VIP')
  ) {
    return TIER_THEMES['vip'];
  }

  // 2. Forever Love Check (FL)
  if (
    zoneId.includes('forever-love') ||
    zoneName.includes('forever love') ||
    inquiryId.includes('-FL-') ||
    inquiryId.startsWith('EKDL-FL')
  ) {
    return TIER_THEMES['forever-love'];
  }

  // 3. Beloved Check (BL)
  if (
    zoneId.includes('beloved') ||
    zoneName.includes('beloved') ||
    inquiryId.includes('-BL-') ||
    inquiryId.startsWith('EKDL-BL')
  ) {
    return TIER_THEMES['beloved'];
  }

  // 4. Pure Love Check (PL)
  if (
    zoneId.includes('pure-love') ||
    zoneName.includes('pure love') ||
    inquiryId.includes('-PL-') ||
    inquiryId.startsWith('EKDL-PL')
  ) {
    return TIER_THEMES['pure-love'];
  }

  // 5. Warm Hug Check (WH)
  if (
    zoneId.includes('warm-hug') ||
    zoneName.includes('warm hug') ||
    inquiryId.includes('-WH-') ||
    inquiryId.startsWith('EKDL-WH')
  ) {
    return TIER_THEMES['warm-hug'];
  }

  // 6. Heartbeat Check (HB / HC / HD)
  if (
    zoneId.includes('heartbeat') ||
    zoneName.includes('heartbeat') ||
    inquiryId.includes('-HB-') ||
    inquiryId.includes('-HC-') ||
    inquiryId.includes('-HD-') ||
    inquiryId.startsWith('EKDL-HB') ||
    inquiryId.startsWith('EKDL-HC') ||
    inquiryId.startsWith('EKDL-HD')
  ) {
    return TIER_THEMES['heartbeat'];
  }

  // 7. Generic Mega Event check
  if (pass.isMegaEvent || pass.zoneName) {
    return TIER_THEMES['pure-love'];
  }

  // 8. Default Classic Pass
  return TIER_THEMES['classic'];
}
