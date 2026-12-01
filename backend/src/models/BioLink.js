import mongoose from 'mongoose';
import { OFFICIAL_HELPLINE } from '../config/helpline.js';

export const BioLinkItemSchema = new mongoose.Schema({
  id: {
    type: String,
    required: true
  },
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 150
  },
  subtitle: {
    type: String,
    trim: true,
    default: '',
    maxlength: 250
  },
  url: {
    type: String,
    required: true,
    trim: true,
    maxlength: 1000
  },
  badge: {
    type: String,
    trim: true,
    default: '',
    maxlength: 50
  },
  icon: {
    type: String,
    trim: true,
    enum: ['Ticket', 'Calendar', 'Sparkles', 'Heart', 'Users', 'MapPin', 'ExternalLink', 'MessageCircle', 'Video', 'Award', 'Globe', 'BookOpen'],
    default: 'Ticket'
  },
  thumbnailUrl: {
    type: String,
    trim: true,
    default: '',
    maxlength: 1000
  },
  group: {
    type: String,
    trim: true,
    default: 'Events',
    maxlength: 80
  },
  city: {
    type: String,
    trim: true,
    default: '',
    maxlength: 80
  },
  isActive: {
    type: Boolean,
    default: true
  },
  isHighlighted: {
    type: Boolean,
    default: false
  },
  order: {
    type: Number,
    default: 0
  },
  clickCount: {
    type: Number,
    default: 0
  }
}, { _id: false });

export const BioLinkSchema = new mongoose.Schema({
  slug: {
    type: String,
    required: true,
    unique: true,
    default: 'default',
    trim: true,
    index: true
  },
  profileTitle: {
    type: String,
    trim: true,
    default: 'Ek Duje Ke Liye',
    maxlength: 100
  },
  profileTagline: {
    type: String,
    trim: true,
    default: 'by MANISH VAGHASIYA',
    maxlength: 120
  },
  profileBio: {
    type: String,
    trim: true,
    default: 'એક દૂજે કે લિયે • પતિ-પત્ની વચ્ચે પ્રેમ, વિશ્વાસ અને મજબૂત સંબંધની ઊંડી સમજ.',
    maxlength: 500
  },
  avatarUrl: {
    type: String,
    trim: true,
    default: '/logo.png',
    maxlength: 1000
  },
  socialLinks: {
    instagram: { type: String, trim: true, default: 'https://instagram.com/ekdujekeliye01' },
    whatsapp: { type: String, trim: true, default: OFFICIAL_HELPLINE.wa },
    youtube: { type: String, trim: true, default: '' },
    website: { type: String, trim: true, default: 'https://www.ekdujekeliye.in' }
  },
  links: {
    type: [BioLinkItemSchema],
    default: []
  },
  autoIncludeLiveEvents: {
    type: Boolean,
    default: true
  }
}, {
  collection: 'bio_links',
  timestamps: true,
  autoIndex: false
});

export const BioLink = mongoose.models.BioLink || mongoose.model('BioLink', BioLinkSchema);
