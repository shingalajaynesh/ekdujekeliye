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
  badgeBg: string;
  gateBadge: string;
  gateText: string;
  priceText: string;
  photoBorder: string;
  pillBorder: string;
  canvas: {
    headerBgStart: string;
    headerBgEnd: string;
    trimColor: string;
    subColor: string;
    gateColor: string;
    badgeBg: string;
    badgeText: string;
    photoRing: string;
    accent: string;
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
    badgeBg: 'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 text-stone-950 font-black shadow-md shadow-amber-500/25',
    gateBadge: 'bg-amber-400/10 border-amber-400/40 text-amber-300',
    gateText: 'text-amber-400',
    priceText: 'text-amber-300',
    photoBorder: 'border-amber-400 ring-2 ring-amber-400/30',
    pillBorder: 'border-amber-500/40',
    canvas: {
      headerBgStart: '#201002',
      headerBgEnd: '#0C0601',
      trimColor: '#F59E0B',
      subColor: '#FDE68A',
      gateColor: '#FBBF24',
      badgeBg: '#D97706',
      badgeText: '#FFFFFF',
      photoRing: '#F59E0B',
      accent: '#B45309'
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
    badgeBg: 'bg-gradient-to-r from-indigo-500 via-indigo-400 to-blue-500 text-white font-black shadow-md shadow-indigo-500/25',
    gateBadge: 'bg-indigo-400/10 border-indigo-400/40 text-indigo-300',
    gateText: 'text-indigo-400',
    priceText: 'text-indigo-300',
    photoBorder: 'border-indigo-400 ring-2 ring-indigo-400/30',
    pillBorder: 'border-indigo-500/40',
    canvas: {
      headerBgStart: '#0F172A',
      headerBgEnd: '#1E1B4B',
      trimColor: '#6366F1',
      subColor: '#C7D2FE',
      gateColor: '#818CF8',
      badgeBg: '#4338CA',
      badgeText: '#FFFFFF',
      photoRing: '#6366F1',
      accent: '#3730A3'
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
    badgeBg: 'bg-gradient-to-r from-rose-600 via-rose-500 to-pink-500 text-white font-black shadow-md shadow-rose-500/25',
    gateBadge: 'bg-rose-400/10 border-rose-400/40 text-rose-300',
    gateText: 'text-rose-400',
    priceText: 'text-rose-300',
    photoBorder: 'border-rose-400 ring-2 ring-rose-400/30',
    pillBorder: 'border-rose-500/40',
    canvas: {
      headerBgStart: '#4C0519',
      headerBgEnd: '#1C030A',
      trimColor: '#E11D48',
      subColor: '#FECDD3',
      gateColor: '#FB7185',
      badgeBg: '#BE123C',
      badgeText: '#FFFFFF',
      photoRing: '#E11D48',
      accent: '#9F1239'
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
    badgeBg: 'bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 text-white font-black shadow-md shadow-orange-500/25',
    gateBadge: 'bg-orange-400/10 border-orange-400/40 text-orange-300',
    gateText: 'text-orange-400',
    priceText: 'text-orange-300',
    photoBorder: 'border-orange-400 ring-2 ring-orange-400/30',
    pillBorder: 'border-orange-500/40',
    canvas: {
      headerBgStart: '#351004',
      headerBgEnd: '#180601',
      trimColor: '#EA580C',
      subColor: '#FED7AA',
      gateColor: '#FB923C',
      badgeBg: '#C2410C',
      badgeText: '#FFFFFF',
      photoRing: '#EA580C',
      accent: '#9A3412'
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
    badgeBg: 'bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-600 text-white font-black shadow-md shadow-emerald-500/25',
    gateBadge: 'bg-emerald-400/10 border-emerald-400/40 text-emerald-300',
    gateText: 'text-emerald-400',
    priceText: 'text-emerald-300',
    photoBorder: 'border-emerald-400 ring-2 ring-emerald-400/30',
    pillBorder: 'border-emerald-500/40',
    canvas: {
      headerBgStart: '#022C22',
      headerBgEnd: '#041A14',
      trimColor: '#10B981',
      subColor: '#A7F3D0',
      gateColor: '#34D399',
      badgeBg: '#059669',
      badgeText: '#FFFFFF',
      photoRing: '#10B981',
      accent: '#047857'
    }
  },
  'vvip': {
    id: 'vvip',
    name: 'Special VVIP Guest',
    badge: '👑 SPECIAL VVIP GUEST',
    subtitle: 'Honored Dignitary & VVIP Special Admission',
    headerGradient: 'from-amber-950 via-[#261502] to-stone-950',
    trimGradient: 'from-amber-300 via-yellow-200 to-amber-500',
    cardBorder: 'border-amber-400/80 hover:border-amber-300',
    cardRing: 'ring-amber-400/40',
    accentText: 'text-amber-300',
    badgeBg: 'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 text-stone-950 font-black shadow-lg shadow-amber-400/30',
    gateBadge: 'bg-amber-400/20 border-amber-400/50 text-amber-300',
    gateText: 'text-amber-300',
    priceText: 'text-amber-300',
    photoBorder: 'border-amber-400 ring-4 ring-amber-400/40',
    pillBorder: 'border-amber-400/60',
    canvas: {
      headerBgStart: '#261502',
      headerBgEnd: '#0C0A09',
      trimColor: '#F59E0B',
      subColor: '#FDE68A',
      gateColor: '#FCD34D',
      badgeBg: '#D97706',
      badgeText: '#000000',
      photoRing: '#F59E0B',
      accent: '#78350F'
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
    badgeBg: 'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 text-stone-950 font-black shadow-md shadow-amber-400/30',
    gateBadge: 'bg-amber-400/10 border-amber-400/40 text-amber-300',
    gateText: 'text-amber-300',
    priceText: 'text-amber-300',
    photoBorder: 'border-amber-400 ring-2 ring-amber-400/40',
    pillBorder: 'border-amber-500/50',
    canvas: {
      headerBgStart: '#1C1917',
      headerBgEnd: '#0C0A09',
      trimColor: '#F59E0B',
      subColor: '#FDE68A',
      gateColor: '#FCD34D',
      badgeBg: '#D97706',
      badgeText: '#000000',
      photoRing: '#F59E0B',
      accent: '#78350F'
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
    badgeBg: 'bg-gradient-to-r from-rose-600 to-amber-600 text-white font-black shadow-md shadow-rose-600/20',
    gateBadge: 'bg-rose-400/10 border-rose-400/40 text-rose-300',
    gateText: 'text-rose-400',
    priceText: 'text-rose-300',
    photoBorder: 'border-rose-400 ring-2 ring-rose-400/30',
    pillBorder: 'border-rose-500/40',
    canvas: {
      headerBgStart: '#4C0519',
      headerBgEnd: '#1C030A',
      trimColor: '#E11D48',
      subColor: '#FECDD3',
      gateColor: '#FB7185',
      badgeBg: '#BE123C',
      badgeText: '#FFFFFF',
      photoRing: '#E11D48',
      accent: '#9F1239'
    }
  }
};

/**
 * Resolves the appropriate tier theme for a pass with bulletproof detection
 */
export function resolveTierTheme(pass: PassData): TierTheme {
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
