export type InfluencerPlatform = 'Instagram' | 'YouTube' | 'Facebook' | 'Twitter' | 'Other';

export type ShootStatus = 'PENDING' | 'SCHEDULED' | 'COMPLETED';

export type EditingStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';

export type PostStatus = 'PENDING' | 'POSTED';

export type WorkflowStage = 'SHOOT' | 'EDITING' | 'POSTED';

export interface InfluencerVideoItem {
  _id: string;
  name: string;
  phone: string;
  platform: InfluencerPlatform;
  socialHandle?: string;
  eventId?: string | null;
  eventName?: string;
  shootStatus: ShootStatus;
  shootDate?: string | null;
  editingStatus: EditingStatus;
  postStatus: PostStatus;
  videoLink?: string;
  postedAt?: string | null;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface InfluencerStats {
  total: number;
  shootPending: number;
  editingPending: number;
  postedLive: number;
  notPosted: number;
  withVideoLink: number;
  completionRate: number;
}

export interface InfluencerFormData {
  name: string;
  phone: string;
  platform: InfluencerPlatform;
  socialHandle: string;
  eventId: string;
  shootStatus: ShootStatus;
  shootDate: string;
  editingStatus: EditingStatus;
  postStatus: PostStatus;
  videoLink: string;
  postedAt: string;
  notes: string;
}

export interface InfluencersApiResponse {
  success: boolean;
  data: InfluencerVideoItem[];
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  stats?: InfluencerStats;
  message?: string;
  error?: string;
}

export interface SingleInfluencerApiResponse {
  success: boolean;
  data: InfluencerVideoItem;
  message?: string;
  error?: string;
}
