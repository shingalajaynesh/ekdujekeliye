import {
  EventCommunicationDashboardResponse,
  RegistrationCommunicationRow,
  PersonTimelineResponse,
  WhatsappLogItem
} from '../../../services/admin/whatsappApi';
import { MetaTemplate } from '../../../types/whatsapp';
import { Program } from '../../../types/event';
import { Submission } from '../../../types';

export type WhatsAppSubTab = 'dashboard' | 'inbox' | 'analytics' | 'templates' | 'logs';

export type BroadcastAudience = 'ALL_CONFIRMED' | 'PAYMENT_PENDING' | 'ATTENDED';

export type SpecificBroadcastMode = 'TEMPLATE' | 'FREE_TEXT';

export interface BroadcastPreviewResult {
  totalRegistrations: number;
  eligibleCount: number;
  optedOutCount: number;
  missingPhoneCount: number;
  finalRecipientCount: number;
}

export interface PostEventStatusResult {
  lifecycleStatus?: string;
  eventName?: string;
  presentCount?: number;
  eligibleWhatsappCount?: number;
  alreadySentCount?: number;
  defaultGalleryUrl?: string;
}

export interface SpecificBroadcastPreviewResult {
  inputCount: number;
  matchedCount: number;
  windowOpenCount: number;
  windowClosedCount: number;
  eligibleCount: number;
}

export type {
  EventCommunicationDashboardResponse,
  RegistrationCommunicationRow,
  PersonTimelineResponse,
  WhatsappLogItem,
  MetaTemplate,
  Program,
  Submission
};
