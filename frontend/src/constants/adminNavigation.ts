export type NormalAdminSection = 
  | 'dashboard'
  | 'scanner'
  | 'programs'
  | 'registrations'
  | 'vip_passes'
  | 'finance'
  | 'event_cards'
  | 'whatsapp'
  | 'whatsapp_inbox'
  | 'settings';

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
    id: 'finance',
    label: 'Finance & Revenue',
    iconName: 'DollarSignIcon'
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
    id: 'whatsapp',
    label: 'WhatsApp Status',
    iconName: 'MessageCircleIcon'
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
  }
];


export const ADMIN_NAVIGATION = NORMAL_ADMIN_NAVIGATION;
