export type BioLinkIconType =
  | 'Ticket'
  | 'Calendar'
  | 'Sparkles'
  | 'Heart'
  | 'Users'
  | 'MapPin'
  | 'ExternalLink'
  | 'MessageCircle'
  | 'Video'
  | 'Award'
  | 'Globe'
  | 'BookOpen';

export interface BioLinkItem {
  id: string;
  title: string;
  subtitle?: string;
  url: string;
  badge?: string;
  icon?: BioLinkIconType | string;
  thumbnailUrl?: string;
  group?: string;
  city?: string;
  isActive: boolean;
  isHighlighted?: boolean;
  order: number;
  clickCount?: number;
}

export interface BioLinkProfile {
  profileTitle: string;
  profileTagline: string;
  profileBio: string;
  avatarUrl: string;
  socialLinks: {
    instagram?: string;
    whatsapp?: string;
    youtube?: string;
    website?: string;
  };
  links: BioLinkItem[];
  autoIncludeLiveEvents?: boolean;
}

export interface BioLinkPublicData {
  profileTitle: string;
  profileTagline: string;
  profileBio: string;
  avatarUrl: string;
  socialLinks: {
    instagram?: string;
    whatsapp?: string;
    youtube?: string;
    website?: string;
  };
  links: BioLinkItem[];
}
