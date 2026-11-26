export interface ArchGeometry {
  shape?: 'arch' | 'ellipse' | 'circle' | 'rectangle';
  centerX: number;
  centerY: number;
  radius: number;
  radiusX?: number;
  radiusY?: number;
  leftX: number;
  rightX: number;
  bottomY: number;
  topApexY?: number;
  contentCenterY: number;
  width: number;
  height: number;
}

export interface CardNamingConfig {
  enabled?: boolean;
  label?: string;
  placeholder?: string;
  x?: number;
  y?: number;
  boxX?: number;
  boxY?: number;
  boxWidth?: number;
  boxHeight?: number;
  maxWidth?: number;
  fontSize?: number;
  color?: string;
  align?: 'center' | 'left' | 'right';
}

export interface EventCardData {
  _id?: string;
  slug: string;
  title: string;
  subtitle?: string;
  eventDate?: string;
  city?: string;
  venue?: string;
  coachName?: string;
  frameImageUrl?: string;
  frameWidth?: number;
  frameHeight?: number;
  archGeometry?: ArchGeometry;
  namingConfig?: CardNamingConfig;
  shareMessage?: string;
  badgeText?: string;
  isActive: boolean;
  isDefault: boolean;
  order: number;
  viewsCount: number;
  downloadsCount: number;
  sharesCount: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface EventCardAnalytics {
  totalCards: number;
  totalViews: number;
  totalDownloads: number;
  totalShares: number;
  overallConversionRate: string;
}

export interface EventCardAdminResponse {
  success: boolean;
  cards: EventCardData[];
  analytics: EventCardAnalytics;
}
