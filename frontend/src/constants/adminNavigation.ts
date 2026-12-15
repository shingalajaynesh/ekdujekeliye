export type NormalAdminSection = 
  | 'dashboard'
  | 'scanner'
  | 'programs'
  | 'registrations'
  | 'vip_passes'
  | 'team100'
  | 'finance'
  | 'event_cards'
  | 'whatsapp'
  | 'whatsapp_inbox'
  | 'whatsapp_broadcast'
  | 'feedback'
  | 'activities'
  | 'settings'
  | 'free_seats'
  | 'vvip_guests'
  | 'tracking_links'
  | 'promo_codes'
  | 'bio_links'
  | 'organizer_agreements'
  | 'influencers'
  | 'storage'
  | 'book_orders'
  | 'city_leads';

export interface AdminNavItem {
  id: NormalAdminSection;
  label: string;
  gujaratiLabel?: string;
  iconName: string;
}

export const NORMAL_ADMIN_NAVIGATION: AdminNavItem[] = [
  {
    id: 'dashboard',
    label: 'Overview',
    iconName: 'LayoutDashboardIcon'
  },
  {
    id: 'scanner',
    label: 'Gate Scanner',
    iconName: 'CameraIcon'
  },
  {
    id: 'programs',
    label: 'Event Slots',
    iconName: 'TicketIcon'
  },
  {
    id: 'registrations',
    label: 'Registrations',
    iconName: 'UsersIcon'
  },
  {
    id: 'vip_passes',
    label: 'VIP Passes',
    iconName: 'AwardIcon'
  },
  {
    id: 'free_seats',
    label: 'Free Seats Links',
    gujaratiLabel: 'ફ્રી સીટ્સ લિંક્સ',
    iconName: 'SparklesIcon'
  },
  {
    id: 'book_orders',
    label: 'Book Orders',
    gujaratiLabel: 'પુસ્તક ઓર્ડર્સ',
    iconName: 'BookOpenIcon'
  },
  {
    id: 'city_leads',
    label: 'City & State Leads',
    gujaratiLabel: 'શહેર અને રાજ્ય લીડ્સ',
    iconName: 'MapPinIcon'
  },
  {
    id: 'team100',
    label: 'TEAM 100 Race',
    gujaratiLabel: 'ટીમ 100 સ્કોરબોર્ડ',
    iconName: 'TrophyIcon'
  },
  {
    id: 'feedback',
    label: 'Couples Feedback',
    iconName: 'StarIcon'
  },
  {
    id: 'activities',
    label: 'Couple Activities',
    iconName: 'ActivityIcon'
  },
  {
    id: 'event_cards',
    label: 'Event Cards (Frames)',
    gujaratiLabel: 'ઇવેન્ટ કાર્ડ્સ & એનાલિટિક્સ',
    iconName: 'ImageIcon'
  },
  {
    id: 'whatsapp',
    label: 'WhatsApp Center',
    iconName: 'MessageCircleIcon'
  },
  {
    id: 'whatsapp_inbox',
    label: 'Support Inbox',
    iconName: 'MessageSquareIcon'
  },
  {
    id: 'whatsapp_broadcast',
    label: 'Broadcast Campaigns',
    iconName: 'SendIcon'
  },
  {
    id: 'vvip_guests',
    label: 'VVIP Guests',
    iconName: 'CrownIcon'
  },
  {
    id: 'tracking_links',
    label: 'Tracking Links',
    iconName: 'LinkIcon'
  },
  {
    id: 'promo_codes',
    label: 'Promo Codes',
    iconName: 'TagIcon'
  },
  {
    id: 'bio_links',
    label: 'Bio Links Hub',
    iconName: 'GlobeIcon'
  },
  {
    id: 'finance',
    label: 'Finance & Revenue',
    iconName: 'DollarSignIcon'
  },
  {
    id: 'organizer_agreements',
    label: 'Agreements',
    iconName: 'FileTextIcon'
  },
  {
    id: 'influencers',
    label: 'Influencers',
    iconName: 'VideoIcon'
  },
  {
    id: 'storage',
    label: 'Media Storage',
    iconName: 'ArchiveIcon'
  },
  {
    id: 'settings',
    label: 'Settings',
    iconName: 'SettingsIcon'
  }
];

export const STAFF_ADMIN_NAVIGATION: AdminNavItem[] = [
  {
    id: 'registrations',
    label: 'Registrations Desk',
    iconName: 'UsersIcon'
  },
  {
    id: 'vip_passes',
    label: 'VIP Passes & Entry',
    iconName: 'AwardIcon'
  },
  {
    id: 'scanner',
    label: 'Gate Scanner',
    iconName: 'CameraIcon'
  },
  {
    id: 'dashboard',
    label: 'Event Overview',
    iconName: 'LayoutDashboardIcon'
  },
  {
    id: 'programs',
    label: 'Events & Venues',
    iconName: 'CalendarIcon'
  },
  {
    id: 'book_orders',
    label: 'Book Orders',
    iconName: 'BookOpenIcon'
  },
  {
    id: 'free_seats',
    label: 'Free Seats Links',
    iconName: 'LinkIcon'
  },
  {
    id: 'vvip_guests',
    label: 'VVIP Guests',
    iconName: 'StarIcon'
  },
  {
    id: 'team100',
    label: 'Team 100',
    iconName: 'TrophyIcon'
  },
  {
    id: 'tracking_links',
    label: 'Tracking Links',
    iconName: 'LinkIcon'
  },
  {
    id: 'promo_codes',
    label: 'Promo Codes',
    iconName: 'TagIcon'
  },
  {
    id: 'event_cards',
    label: 'Event Cards',
    iconName: 'ImageIcon'
  },
  {
    id: 'bio_links',
    label: 'Bio Links Hub',
    iconName: 'GlobeIcon'
  },
  {
    id: 'whatsapp',
    label: 'WhatsApp Status',
    iconName: 'MessageCircleIcon'
  },
  {
    id: 'whatsapp_inbox',
    label: 'Support Inbox',
    iconName: 'MessageSquareIcon'
  },
  {
    id: 'whatsapp_broadcast',
    label: 'Broadcasts',
    iconName: 'SendIcon'
  },
  {
    id: 'feedback',
    label: 'Feedback & Ratings',
    iconName: 'StarIcon'
  },
  {
    id: 'activities',
    label: 'Activities & Polls',
    iconName: 'SparklesIcon'
  },
  {
    id: 'finance',
    label: 'Finance & Revenue',
    iconName: 'DollarSignIcon'
  },
  {
    id: 'organizer_agreements',
    label: 'Agreements',
    iconName: 'FileTextIcon'
  },
  {
    id: 'influencers',
    label: 'Influencers',
    iconName: 'VideoIcon'
  },
  {
    id: 'storage',
    label: 'Media Storage',
    iconName: 'ArchiveIcon'
  },
  {
    id: 'settings',
    label: 'Settings',
    iconName: 'SettingsIcon'
  }
];


export const ADMIN_NAVIGATION = NORMAL_ADMIN_NAVIGATION;

/**
 * Sidebar groups (Phase 5). One map for all three panels; each role's own list still decides
 * labels, and the feature switchboard still decides which items a person sees.
 * A section not listed here falls into the last group so nothing is ever hidden by grouping.
 */
export interface AdminNavGroup {
  id: string;
  label: string;
  gujaratiLabel: string;
  sections: string[];
}

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  { id: 'today', label: 'Today', gujaratiLabel: 'આજે', sections: ['dashboard', 'scanner'] },
  {
    id: 'event',
    label: 'Event',
    gujaratiLabel: 'ઇવેન્ટ',
    sections: ['programs', 'registrations', 'vip_passes', 'vvip_guests', 'free_seats', 'tracking_links', 'promo_codes', 'team100']
  },
  { id: 'couples', label: 'Couples', gujaratiLabel: 'કપલ્સ', sections: ['activities', 'feedback', 'event_cards'] },
  { id: 'communication', label: 'Communication', gujaratiLabel: 'સંદેશા', sections: ['whatsapp', 'whatsapp_inbox', 'whatsapp_broadcast'] },
  { id: 'revenue', label: 'Revenue', gujaratiLabel: 'આવક', sections: ['finance', 'book_orders'] },
  { id: 'growth', label: 'Growth', gujaratiLabel: 'વૃદ્ધિ', sections: ['city_leads', 'influencers', 'bio_links'] },
  {
    id: 'system',
    label: 'System',
    gujaratiLabel: 'સિસ્ટમ',
    sections: ['storage', 'resources', 'integrations', 'settings', 'staff', 'organizer_agreements']
  }
];

/** Arrange already-filtered nav items into ADMIN_NAV_GROUPS order; empty groups are dropped. */
export function groupAdminNavItems<T extends { id: string }>(items: T[]): { group: AdminNavGroup; items: T[] }[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  const placed = new Set<string>();
  const groups = ADMIN_NAV_GROUPS.map((group) => {
    const groupItems = group.sections
      .map((id) => byId.get(id))
      .filter((item): item is T => Boolean(item));
    groupItems.forEach((item) => placed.add(item.id));
    return { group, items: groupItems };
  });
  const leftovers = items.filter((item) => !placed.has(item.id));
  if (leftovers.length > 0) groups[groups.length - 1].items.push(...leftovers);
  return groups.filter((g) => g.items.length > 0);
}
