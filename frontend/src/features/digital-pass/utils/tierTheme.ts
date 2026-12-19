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
  'new-year': {
    id: 'new-year',
    name: 'New Year Special',
    badge: 'GALA EDITION',
    subtitle: 'Celestial Midnight & Champagne Celebration',
    headerGradient: 'from-[#080B14] via-[#121A31] to-[#060911]',
    trimGradient: 'from-[#FDE68A] via-[#FFF3C4] to-[#D4A853]',
    cardBorder: 'border-[#D4A853]/55 hover:border-[#FDE68A]',
    cardRing: 'ring-amber-300/25',
    accentText: 'text-[#F6D58E]',
    lightAccentText: 'text-[#1E293B]',
    badgeBg: 'bg-gradient-to-r from-[#FFF0BE] via-[#F6C453] to-[#D4962A] text-[#0B0F19] font-black shadow-md shadow-amber-400/20',
    gateBadge: 'bg-amber-300/12 border-amber-300/40 text-amber-200',
    gateText: 'text-[#F6D58E]',
    priceText: 'text-[#F6D58E]',
    photoBorder: 'border-[#E7C278] ring-2 ring-amber-300/35',
    pillBorder: 'border-[#D4A853]/45',
    canvas: {
      headerBgStart: '#080B14',
      headerBgMid: '#121A31',
      headerBgEnd: '#060911',
      trimColor: '#D4A853',
      trimMidColor: '#FFF3C4',
      subColor: '#FDE68A',
      gateColor: '#F6D58E',
      badgeBg: '#F6C453',
      badgeText: '#090D16',
      photoRing: '#E7C278',
      accent: '#1E293B',
      cardBorder: 'rgba(212, 168, 83, 0.55)'
    }
  },
  'forever-love': {
    id: 'forever-love',
    name: 'Forever Love',
    badge: 'VVIP FRONT ROW',
    subtitle: 'Imperial Onyx & 24K Champagne Edition',
    headerGradient: 'from-[#09090B] via-[#1C1914] to-[#050507]',
    trimGradient: 'from-amber-300 via-yellow-200 to-amber-500',
    cardBorder: 'border-amber-400/55 hover:border-amber-300',
    cardRing: 'ring-amber-400/25',
    accentText: 'text-amber-300',
    lightAccentText: 'text-amber-900',
    badgeBg: 'bg-gradient-to-r from-[#FFF3C4] via-[#FACC15] to-[#D97706] text-stone-950 font-black shadow-md shadow-amber-500/25',
    gateBadge: 'bg-amber-400/12 border-amber-400/40 text-amber-200',
    gateText: 'text-amber-300',
    priceText: 'text-amber-300',
    photoBorder: 'border-amber-400 ring-2 ring-amber-400/35',
    pillBorder: 'border-amber-500/40',
    canvas: {
      headerBgStart: '#09090B',
      headerBgMid: '#1C1914',
      headerBgEnd: '#050507',
      trimColor: '#EAB308',
      trimMidColor: '#FEF08A',
      subColor: '#FDE68A',
      gateColor: '#FCD34D',
      badgeBg: '#FACC15',
      badgeText: '#09090B',
      photoRing: '#FBBF24',
      accent: '#78350F',
      cardBorder: 'rgba(234, 179, 8, 0.55)'
    }
  },
  'beloved': {
    id: 'beloved',
    name: 'Beloved',
    badge: 'PRIME EXECUTIVE',
    subtitle: 'Midnight Sapphire & Platinum Foil',
    headerGradient: 'from-[#060B19] via-[#101E42] to-[#050812]',
    trimGradient: 'from-sky-300 via-cyan-200 to-indigo-400',
    cardBorder: 'border-sky-400/50 hover:border-sky-300',
    cardRing: 'ring-sky-400/25',
    accentText: 'text-sky-200',
    lightAccentText: 'text-indigo-900',
    badgeBg: 'bg-gradient-to-r from-sky-200 via-cyan-200 to-indigo-200 text-slate-950 font-black shadow-md shadow-sky-400/25',
    gateBadge: 'bg-sky-400/12 border-sky-400/40 text-sky-200',
    gateText: 'text-sky-300',
    priceText: 'text-sky-300',
    photoBorder: 'border-sky-300 ring-2 ring-sky-400/30',
    pillBorder: 'border-sky-400/40',
    canvas: {
      headerBgStart: '#060B19',
      headerBgMid: '#101E42',
      headerBgEnd: '#050812',
      trimColor: '#38BDF8',
      trimMidColor: '#E0F2FE',
      subColor: '#BAE6FD',
      gateColor: '#7DD3FC',
      badgeBg: '#7DD3FC',
      badgeText: '#090D16',
      photoRing: '#7DD3FC',
      accent: '#1E3A8A',
      cardBorder: 'rgba(56, 189, 248, 0.5)'
    }
  },
  'pure-love': {
    id: 'pure-love',
    name: 'Pure Love',
    badge: 'CENTER HEART',
    subtitle: 'Velvet Noir & Rose-Champagne Atelier',
    headerGradient: 'from-[#120912] via-[#261224] to-[#090509]',
    trimGradient: 'from-[#FBCFE8] via-[#FDE68A] to-[#F472B6]',
    cardBorder: 'border-rose-300/50 hover:border-rose-200',
    cardRing: 'ring-rose-300/25',
    accentText: 'text-rose-200',
    lightAccentText: 'text-rose-900',
    badgeBg: 'bg-gradient-to-r from-[#FFE4E6] via-[#FDE68A] to-[#FDA4AF] text-stone-950 font-black shadow-md shadow-rose-400/20',
    gateBadge: 'bg-rose-300/12 border-rose-300/40 text-rose-200',
    gateText: 'text-rose-200',
    priceText: 'text-rose-200',
    photoBorder: 'border-rose-300 ring-2 ring-amber-200/35',
    pillBorder: 'border-rose-300/45',
    canvas: {
      headerBgStart: '#120912',
      headerBgMid: '#261224',
      headerBgEnd: '#090509',
      trimColor: '#F472B6',
      trimMidColor: '#FDE68A',
      subColor: '#FBCFE8',
      gateColor: '#FDA4AF',
      badgeBg: '#FDE68A',
      badgeText: '#140912',
      photoRing: '#FDA4AF',
      accent: '#881337',
      cardBorder: 'rgba(244, 114, 182, 0.5)'
    }
  },
  'warm-hug': {
    id: 'warm-hug',
    name: 'Warm Hug',
    badge: 'CLASSIC COUPLE',
    subtitle: 'Smoked Charcoal & Copper Silk',
    headerGradient: 'from-[#140E0A] via-[#261911] to-[#0B0705]',
    trimGradient: 'from-orange-300 via-amber-200 to-amber-400',
    cardBorder: 'border-orange-300/50 hover:border-amber-200',
    cardRing: 'ring-orange-300/20',
    accentText: 'text-orange-200',
    lightAccentText: 'text-orange-900',
    badgeBg: 'bg-gradient-to-r from-[#FFEDD5] via-[#FDBA74] to-[#F59E0B] text-stone-950 font-black shadow-md shadow-orange-400/20',
    gateBadge: 'bg-orange-300/12 border-orange-300/40 text-orange-200',
    gateText: 'text-orange-200',
    priceText: 'text-orange-200',
    photoBorder: 'border-orange-300 ring-2 ring-amber-200/30',
    pillBorder: 'border-orange-300/40',
    canvas: {
      headerBgStart: '#140E0A',
      headerBgMid: '#261911',
      headerBgEnd: '#0B0705',
      trimColor: '#FB923C',
      trimMidColor: '#FDE68A',
      subColor: '#FED7AA',
      gateColor: '#FDBA74',
      badgeBg: '#FDBA74',
      badgeText: '#140E0A',
      photoRing: '#FDBA74',
      accent: '#9A3412',
      cardBorder: 'rgba(251, 146, 60, 0.5)'
    }
  },
  'heartbeat': {
    id: 'heartbeat',
    name: 'Heartbeat',
    badge: 'WORLD RECORD COUPLE PASS',
    subtitle: 'Obsidian Jade & Emerald Prism',
    headerGradient: 'from-[#041410] via-[#0B2A22] to-[#030B09]',
    trimGradient: 'from-emerald-300 via-teal-200 to-amber-200',
    cardBorder: 'border-emerald-400/50 hover:border-emerald-300',
    cardRing: 'ring-emerald-400/25',
    accentText: 'text-emerald-200',
    lightAccentText: 'text-emerald-900',
    badgeBg: 'bg-gradient-to-r from-[#A7F3D0] via-[#6EE7B7] to-[#FDE68A] text-stone-950 font-black shadow-md shadow-emerald-400/20',
    gateBadge: 'bg-emerald-400/12 border-emerald-400/40 text-emerald-200',
    gateText: 'text-emerald-300',
    priceText: 'text-emerald-200',
    photoBorder: 'border-emerald-300 ring-2 ring-teal-300/35',
    pillBorder: 'border-emerald-400/40',
    canvas: {
      headerBgStart: '#041410',
      headerBgMid: '#0B2A22',
      headerBgEnd: '#030B09',
      trimColor: '#34D399',
      trimMidColor: '#A7F3D0',
      subColor: '#A7F3D0',
      gateColor: '#6EE7B7',
      badgeBg: '#6EE7B7',
      badgeText: '#041410',
      photoRing: '#6EE7B7',
      accent: '#065F46',
      cardBorder: 'rgba(52, 211, 153, 0.5)'
    }
  },
  'vvip': {
    id: 'vvip',
    name: 'Special VVIP Guest',
    badge: 'SPECIAL VVIP GUEST',
    subtitle: 'Honored Dignitary Sovereign Edition',
    headerGradient: 'from-[#070709] via-[#171510] to-[#050507]',
    trimGradient: 'from-amber-200 via-yellow-100 to-amber-400',
    cardBorder: 'border-amber-300/75 hover:border-amber-200',
    cardRing: 'ring-amber-300/35',
    accentText: 'text-amber-200',
    lightAccentText: 'text-amber-900',
    badgeBg: 'bg-gradient-to-r from-[#FFF8DC] via-[#FDE047] to-[#D97706] text-stone-950 font-black shadow-lg shadow-amber-400/25',
    gateBadge: 'bg-amber-300/15 border-amber-300/45 text-amber-200',
    gateText: 'text-amber-200',
    priceText: 'text-amber-200',
    photoBorder: 'border-amber-300 ring-4 ring-amber-300/35',
    pillBorder: 'border-amber-300/55',
    canvas: {
      headerBgStart: '#070709',
      headerBgMid: '#171510',
      headerBgEnd: '#050507',
      trimColor: '#FDE047',
      trimMidColor: '#FEF9C3',
      subColor: '#FDE68A',
      gateColor: '#FDE047',
      badgeBg: '#FDE047',
      badgeText: '#09090B',
      photoRing: '#FDE047',
      accent: '#78350F',
      cardBorder: 'rgba(253, 224, 71, 0.7)'
    }
  },
  'vip': {
    id: 'vip',
    name: 'VIP Special Guest',
    badge: 'VIP SPECIAL GUEST',
    subtitle: 'Distinguished Dignitary Pass',
    headerGradient: 'from-[#0A0C12] via-[#1B1D26] to-[#08090D]',
    trimGradient: 'from-amber-300 via-yellow-100 to-amber-400',
    cardBorder: 'border-amber-300/60 hover:border-amber-200',
    cardRing: 'ring-amber-300/30',
    accentText: 'text-amber-200',
    lightAccentText: 'text-amber-900',
    badgeBg: 'bg-gradient-to-r from-[#FFF6D6] via-[#FACC15] to-[#D97706] text-stone-950 font-black shadow-md shadow-amber-400/25',
    gateBadge: 'bg-amber-300/15 border-amber-300/40 text-amber-200',
    gateText: 'text-amber-200',
    priceText: 'text-amber-200',
    photoBorder: 'border-amber-300 ring-2 ring-amber-300/35',
    pillBorder: 'border-amber-400/50',
    canvas: {
      headerBgStart: '#0A0C12',
      headerBgMid: '#1B1D26',
      headerBgEnd: '#08090D',
      trimColor: '#FBBF24',
      trimMidColor: '#FEF08A',
      subColor: '#FDE68A',
      gateColor: '#FCD34D',
      badgeBg: '#FCD34D',
      badgeText: '#0A0C12',
      photoRing: '#FCD34D',
      accent: '#78350F',
      cardBorder: 'rgba(251, 191, 36, 0.55)'
    }
  },
  'classic': {
    id: 'classic',
    name: 'Couple Pass',
    badge: 'OFFICIAL PASS',
    subtitle: 'Celestial Slate & Champagne Edition',
    headerGradient: 'from-[#0B1120] via-[#172033] to-[#080C17]',
    trimGradient: 'from-[#E2E8F0] via-[#FDE68A] to-[#CBD5E1]',
    cardBorder: 'border-[#CBD5E1]/60 hover:border-[#FDE68A]',
    cardRing: 'ring-amber-200/20',
    accentText: 'text-amber-200',
    lightAccentText: 'text-slate-900',
    badgeBg: 'bg-gradient-to-r from-[#FFF7DF] via-[#FDE68A] to-[#E2E8F0] text-slate-950 font-black shadow-md shadow-slate-900/20',
    gateBadge: 'bg-slate-400/15 border-slate-300/40 text-amber-200',
    gateText: 'text-amber-200',
    priceText: 'text-amber-200',
    photoBorder: 'border-[#E7C278] ring-2 ring-amber-200/30',
    pillBorder: 'border-slate-400/40',
    canvas: {
      headerBgStart: '#0B1120',
      headerBgMid: '#172033',
      headerBgEnd: '#080C17',
      trimColor: '#E2E8F0',
      trimMidColor: '#FDE68A',
      subColor: '#FDE68A',
      gateColor: '#FDE68A',
      badgeBg: '#FDE68A',
      badgeText: '#0B1120',
      photoRing: '#E7C278',
      accent: '#1E293B',
      cardBorder: 'rgba(203, 213, 225, 0.55)'
    }
  }
};

/**
 * Resolves the appropriate tier theme for a pass dynamically.
 */
export function resolveTierTheme(pass: PassData): TierTheme {
  const chosen = String(pass.zoneTheme || '').trim();
  if (chosen && TIER_THEMES[chosen]) return TIER_THEMES[chosen];

  const zoneId = String(pass.zoneId || '').toLowerCase();
  const zoneName = String(pass.zoneName || '').toLowerCase();
  const zoneCode = String(pass.zoneCode || '').toUpperCase();
  const inquiryId = String(pass.inquiryId || '').toUpperCase();
  const seatNumber = String(pass.seatNumber || '').toUpperCase();

  if (
    zoneId.includes('vvip') ||
    zoneName.includes('vvip') ||
    inquiryId.includes('-VVIP-') ||
    inquiryId.startsWith('EKDL-VVIP')
  ) {
    return TIER_THEMES['vvip'];
  }

  if (
    zoneId.includes('vip') ||
    zoneName.includes('vip') ||
    inquiryId.startsWith('VIP') ||
    inquiryId.includes('-VIP')
  ) {
    return TIER_THEMES['vip'];
  }

  if (
    zoneId.includes('forever-love') ||
    zoneName.includes('forever love') ||
    inquiryId.includes('-FL-') ||
    inquiryId.startsWith('EKDL-FL')
  ) {
    return TIER_THEMES['forever-love'];
  }

  if (
    zoneId.includes('beloved') ||
    zoneName.includes('beloved') ||
    inquiryId.includes('-BL-') ||
    inquiryId.startsWith('EKDL-BL')
  ) {
    return TIER_THEMES['beloved'];
  }

  if (
    zoneId.includes('pure-love') ||
    zoneName.includes('pure love') ||
    inquiryId.includes('-PL-') ||
    inquiryId.startsWith('EKDL-PL')
  ) {
    return TIER_THEMES['pure-love'];
  }

  if (
    zoneId.includes('warm-hug') ||
    zoneName.includes('warm hug') ||
    inquiryId.includes('-WH-') ||
    inquiryId.startsWith('EKDL-WH')
  ) {
    return TIER_THEMES['warm-hug'];
  }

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

  if (
    zoneId.includes('new-year') ||
    zoneName.includes('new year') ||
    zoneCode === 'NY' ||
    seatNumber.includes('-NY-') ||
    inquiryId.includes('-NY-')
  ) {
    return TIER_THEMES['new-year'];
  }

  if (pass.isMegaEvent || pass.zoneName) {
    return TIER_THEMES['new-year'];
  }

  return TIER_THEMES['classic'];
}
