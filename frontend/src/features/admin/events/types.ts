import React from 'react';
import { SelectOption } from '../../../components/LuxurySelect';
import {
  CalendarIcon,
  DollarSignIcon,
  ImageIcon,
  SparklesIcon,
  PhoneIcon,
  ShieldCheckIcon
} from '../../../components/Icons';
import { Program } from '../../../types';

export type SectionId = 'schedule' | 'pricing' | 'media' | 'invitation' | 'speaker' | 'pass_seo';

export interface SectionConfig {
  id: SectionId;
  stepNumber: string;
  title: string;
  subtitle: string;
  icon: React.FC<{ className?: string }>;
}

export type CategoryFilter = 'all' | 'upcoming' | 'tbd' | 'completed';

export const SECTIONS: SectionConfig[] = [
  {
    id: 'schedule',
    stepNumber: '01',
    title: 'Schedule & Venue',
    subtitle: 'Date, time, city, venue & Google Maps link',
    icon: CalendarIcon
  },
  {
    id: 'pricing',
    stepNumber: '02',
    title: 'Capacity & Pricing',
    subtitle: 'Couples limit, ticket price, status & registration mode',
    icon: DollarSignIcon
  },
  {
    id: 'media',
    stepNumber: '03',
    title: 'Visual Media & Banners',
    subtitle: 'Hero banner, poster image & event highlights',
    icon: ImageIcon
  },
  {
    id: 'invitation',
    stepNumber: '04',
    title: 'Invitation Card PNG',
    subtitle: 'Event-specific PNG template & heart cutout coordinates',
    icon: SparklesIcon
  },
  {
    id: 'speaker',
    stepNumber: '05',
    title: 'Host & Helpline',
    subtitle: 'Speaker credentials, support phone & WhatsApp',
    icon: PhoneIcon
  },
  {
    id: 'pass_seo',
    stepNumber: '06',
    title: 'Pass & SEO Guidelines',
    subtitle: 'Pass instructions & search meta tags',
    icon: ShieldCheckIcon
  }
];

export const STATUS_OPTIONS: SelectOption[] = [
  { value: 'upcoming', label: 'Upcoming (Open for Registrations)', badge: 'Upcoming' },
  { value: 'few_seats', label: 'Few Seats Left (High Demand)', badge: 'Few Seats' },
  { value: 'housefull', label: 'Housefull (Sold Out / Capacity Full)', badge: 'Housefull' },
  { value: 'registration_closed', label: 'Registration Closed', badge: 'Closed' },
  { value: 'date_tba', label: 'Date TBA (To Be Announced)', badge: 'Date TBA' },
  { value: 'completed', label: 'Completed Seminar', badge: 'Completed' },
  { value: 'archived', label: 'Archived', badge: 'Archived' }
];

export const REGISTRATION_MODE_OPTIONS: SelectOption[] = [
  { value: 'internal', label: 'Internal (Website Booking & Razorpay)', badge: 'Standard' },
  { value: 'external', label: 'External (Redirect to External URL)', badge: 'External' }
];

export const INITIAL_EVENT_FORM: Partial<Program> = {
  name: '',
  shortName: '',
  slug: '',
  date: '',
  time: '8:30 PM',
  price: 1500,
  currency: 'INR',
  city: '',
  venue: '',
  venueAddress: '',
  mapUrl: '',
  description: '',
  headline: '',
  subheadline: '',
  instructions: '',
  heroImage: '',
  posterImage: '',
  contactPhone: '+91 92135 32835',
  contactWhatsapp: '+91 92135 32835',
  contactEmail: '',
  speakerName: 'Mr. Manish Vaghasiya',
  speakerTitle: 'Couple Relationship Counselor & Life Coach',
  speakerImage: '',
  speakerBio: '',
  ctaLabel: 'Book Couple Pass',
  passTitle: '',
  passInstructions: '',
  seoTitle: '',
  seoDescription: '',
  status: 'upcoming',
  registrationMode: 'internal',
  externalRegistrationUrl: '',
  capacity: 1000,
  isDateFinal: true,
  isInquiryClosed: false,
  cardTemplate: '',
  cardTemplateUrl: '',
  personalizedInvitationEnabled: true,
  photoShape: 'heart',
  heartX: 157,
  heartY: 91,
  heartWidth: 260,
  heartHeight: 312,
  photoZoom: 0.55,
  photoOffsetY: 0,
  idBoxX: null,
  idBoxY: null,
  idBoxWidth: null,
  idBoxHeight: null,
  idBoxColor: '',
  photoLink: ''
};
