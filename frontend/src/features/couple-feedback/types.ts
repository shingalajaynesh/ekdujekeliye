export interface FeedbackData {
  token: string;
  inquiryId: string;
  coupleName: string;
  eventName: string;
  eventDate: string;
  eventTime?: string;
  eventVenue?: string;
  isSubmitted: boolean;
  overallRating: number;
  contentRating: number;
  speakerRating: number;
  venueRating: number;
  wouldRecommend: boolean;
  feedbackText: string;
  keyTakeaways?: string[];
  connectionRating?: string;
  isTestimonialAllowed?: boolean;
}

export interface TakeawayOption {
  id: string;
  label: string;
  guj: string;
}

export interface ConnectionOption {
  id: string;
  title: string;
  guj: string;
  description: string;
}

export type RecommendLevel = 'DEFINITELY' | 'YES' | 'NEUTRAL';
