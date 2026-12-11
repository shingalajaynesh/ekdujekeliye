export type VipCategory =
  | 'TITLE_SPONSOR'
  | 'POWERED_BY'
  | 'CO_POWERED_BY'
  | 'SUPPORTED_BY'
  | 'VIP_GUEST'
  | 'CUSTOM';

export interface VipLinkItem {
  _id: string;
  name: string;
  code: string;
  category?: VipCategory;
  sponsorName?: string;
  inviterName?: string;
  inviterPhone?: string;
  targetZoneId?: string | null;
  targetZoneName?: string;
  allowAnyTier?: boolean;
  allowedTiers?: string[];
  zonePrice?: number | null;
  zoneGate?: string;
  programId?: string;
  programName?: string;
  programDate?: string;
  maxSeats: number;
  usedSeats: number;
  approvedSeats: number;
  status: 'ACTIVE' | 'HOUSEFULL' | 'CLOSED';
  isDefault: boolean;
  notes?: string;
  createdAt?: string;
}

export const VIP_TIER_PRESETS: {
  id: VipCategory;
  label: string;
  icon: string;
  defaultSeats: number;
  badgeBg: string;
  borderBg: string;
  gradient: string;
  description: string;
}[] = [
  {
    id: 'TITLE_SPONSOR',
    label: 'Title Sponsor',
    icon: '',
    defaultSeats: 20,
    badgeBg: 'bg-amber-100 text-amber-900 border-amber-300',
    borderBg:
      'border-amber-400/80 bg-gradient-to-br from-amber-500/10 via-amber-100/30 to-amber-50/50',
    gradient: 'from-amber-500 to-yellow-600',
    description: 'Title sponsor quota (e.g. 20 couple passes)'
  },
  {
    id: 'POWERED_BY',
    label: 'Powered By',
    icon: '',
    defaultSeats: 15,
    badgeBg: 'bg-purple-100 text-purple-900 border-purple-300',
    borderBg:
      'border-purple-300/80 bg-gradient-to-br from-purple-500/10 via-purple-100/30 to-purple-50/50',
    gradient: 'from-purple-600 to-indigo-600',
    description: 'Powered-by partner quota (e.g. 15 couple passes)'
  },
  {
    id: 'CO_POWERED_BY',
    label: 'Co-Powered By',
    icon: '',
    defaultSeats: 10,
    badgeBg: 'bg-blue-100 text-blue-900 border-blue-300',
    borderBg:
      'border-blue-300/80 bg-gradient-to-br from-blue-500/10 via-blue-100/30 to-blue-50/50',
    gradient: 'from-blue-600 to-cyan-600',
    description: 'Co-powered partner quota (e.g. 10 couple passes)'
  },
  {
    id: 'SUPPORTED_BY',
    label: 'Supported By',
    icon: '',
    defaultSeats: 10,
    badgeBg: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    borderBg:
      'border-emerald-300/80 bg-gradient-to-br from-emerald-500/10 via-emerald-100/30 to-emerald-50/50',
    gradient: 'from-emerald-600 to-teal-600',
    description: 'Supported-by partner quota (e.g. 10 couple passes)'
  },
  {
    id: 'VIP_GUEST',
    label: 'VIP Guest Link',
    icon: '',
    defaultSeats: 25,
    badgeBg: 'bg-rose-100 text-rose-900 border-rose-300',
    borderBg:
      'border-rose-300/80 bg-gradient-to-br from-rose-500/10 via-rose-100/30 to-rose-50/50',
    gradient: 'from-rose-600 to-pink-600',
    description: 'Special VIP invitees, trustees, committee (e.g. 25 couple passes)'
  },
  {
    id: 'CUSTOM',
    label: 'Custom VIP Link',
    icon: '',
    defaultSeats: 0,
    badgeBg: 'bg-slate-100 text-slate-800 border-slate-300',
    borderBg: 'border-slate-300/80 bg-slate-50',
    gradient: 'from-slate-700 to-slate-900',
    description: 'Custom quota & name for any group'
  }
];
