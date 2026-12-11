import { AdminSection } from '../types/admin';

export interface SuperAdminNavItem {
  id: AdminSection;
  label: string;
  gujaratiLabel?: string;
  iconName: string;
}

export const SUPER_ADMIN_NAVIGATION: SuperAdminNavItem[] = [
  {
    id: 'dashboard',
    label: 'Overview',
    iconName: 'LayoutDashboardIcon'
  },
  {
    id: 'scanner',
    label: 'Garuda Fleet',
    gujaratiLabel: 'ગરુડ સિક્યોરિટી ફ્લીટ',
    iconName: 'ShieldCheckIcon'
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
    id: 'staff',
    label: 'Karna Management',
    gujaratiLabel: 'કર્ણ મેનેજમેન્ટ',
    iconName: 'ShieldCheckIcon'
  },
  {
    id: 'vip_passes',
    label: 'VIP Passes',
    iconName: 'AwardIcon'
  },
  {
    id: 'team100',
    label: 'TEAM 100 Race',
    gujaratiLabel: 'ટીમ 100 સ્કોરબોર્ડ',
    iconName: 'TrophyIcon'
  },
  {
    id: 'tracking_links',
    label: 'Tracking Links',
    gujaratiLabel: 'ટ્રેકિંગ લિંક્સ (ઓનલાઇન)',
    iconName: 'LinkIcon'
  },
  {
    id: 'free_seats',
    label: 'Free Seats Links',
    gujaratiLabel: 'ફ્રી સીટ્સ (ગેસ્ટ & ઇન્ફ્લુએન્સર)',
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
    id: 'vvip_guests',
    label: 'Special VVIP (50)',
    gujaratiLabel: 'સ્પેશિયલ VVIP ગેસ્ટ (૫૦)',
    iconName: 'CrownIcon'
  },
  {
    id: 'finance',
    label: 'Finance & Revenue',
    iconName: 'DollarSignIcon'
  },
  {
    id: 'promo_codes',
    label: 'Promo Codes & Coupons',
    gujaratiLabel: 'પ્રોમો કોડ મેનેજમેન્ટ',
    iconName: 'TagIcon'
  },
  {
    id: 'feedback',
    label: 'Couples Feedback',
    gujaratiLabel: 'પ્રતિભાવ ડેશબોર્ડ',
    iconName: 'StarIcon'
  },
  {
    id: 'activities',
    label: 'Couple Activities',
    gujaratiLabel: 'પ્રવૃત્તિઓ',
    iconName: 'ActivityIcon'
  },
  {
    id: 'influencers',
    label: 'Influencer Videos',
    gujaratiLabel: 'ઇન્ફ્લુએન્સર વિડીયો',
    iconName: 'VideoIcon'
  },
  {
    id: 'bio_links',
    label: 'Bio Links (Linktree)',
    gujaratiLabel: 'બાયો લિંક્સ',
    iconName: 'LinkIcon'
  },
  {
    id: 'event_cards',
    label: 'Event Cards (Frames)',
    gujaratiLabel: 'ઇવેન્ટ કાર્ડ્સ & એનાલિટિક્સ',
    iconName: 'ImageIcon'
  },
  {
    id: 'organizer_agreements',
    label: 'Organizer Agreements',
    gujaratiLabel: 'આયોજક કરાર & પોલિસી',
    iconName: 'FileTextIcon'
  },
  {
    id: 'storage',
    label: 'Storage & Archive',
    iconName: 'ArchiveIcon'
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
    gujaratiLabel: 'બ્રોડકાસ્ટ કેમ્પેઈન',
    iconName: 'SendIcon'
  },
  {
    id: 'settings',
    label: 'Global Settings',
    iconName: 'SettingsIcon'
  },
  {
    id: 'resources',
    label: 'System Resources',
    iconName: 'ActivityIcon'
  },
  {
    id: 'integrations',
    label: 'Integrations',
    iconName: 'ShieldCheckIcon'
  }
];
