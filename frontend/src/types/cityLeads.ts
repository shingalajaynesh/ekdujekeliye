export type CityLeadStatus = 'new' | 'contacted' | 'converted' | 'archived';

export interface PublicActiveCityEvent {
  id: string;
  name: string;
  slug: string;
  city: string;
  date: string;
  time: string;
  venue: string;
  status: string;
  registrationMode: 'internal' | 'external' | string;
  externalRegistrationUrl?: string;
}

export interface PublicCityLeadOptions {
  states: string[];
  citiesByState: Record<string, string[]>;
  activeEventsByCity: Record<string, PublicActiveCityEvent[]>;
}

export interface SubmitCityLeadPayload {
  husbandName: string;
  wifeName: string;
  surname: string;
  phoneNumber: string;
  state: string;
  city: string;
  customCity?: string;
  whatsappOptIn: boolean;
  source?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  website?: string;
}

export interface SubmitCityLeadResponse {
  success: boolean;
  message?: string;
  lead: {
    id: string;
    husbandName: string;
    wifeName: string;
    surname: string;
    state: string;
    city: string;
    whatsappOptIn: boolean;
    submissionCount: number;
    isRepeat: boolean;
  };
  matchedLiveEvents: PublicActiveCityEvent[];
}

export interface CityLeadRecord {
  _id: string;
  husbandName: string;
  wifeName: string;
  surname: string;
  phoneNumber: string;
  state: string;
  stateNormalized: string;
  city: string;
  cityNormalized: string;
  status: CityLeadStatus;
  adminNotes?: string;
  matchedEventId?: string | null;
  submissionCount: number;
  lastSubmittedAt?: string;
  source?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  whatsappOptIn: boolean;
  whatsappOptInAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CityLeadStateSummary {
  stateNormalized: string;
  state: string;
  totalLeads: number;
  newCount: number;
  contactedCount: number;
  convertedCount: number;
  whatsappOptInCount: number;
  cityCount: number;
  latestLeadAt?: string;
}

export interface CityLeadCitySummary {
  stateNormalized: string;
  cityNormalized: string;
  state: string;
  city: string;
  totalLeads: number;
  newCount: number;
  contactedCount: number;
  convertedCount: number;
  whatsappOptInCount: number;
  latestLeadAt?: string;
}

export interface AdminCityLeadsOverviewResponse {
  success: boolean;
  leads: CityLeadRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  summary: {
    totalLeads: number;
    filteredTotal: number;
    uniqueStatesCount: number;
    uniqueCitiesCount: number;
    statusCounts: {
      all: number;
      new: number;
      contacted: number;
      converted: number;
      archived: number;
    };
    byState: CityLeadStateSummary[];
    byCity: CityLeadCitySummary[];
  };
  catalog?: {
    states: string[];
    citiesByState: Record<string, string[]>;
  };
}
