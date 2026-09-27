import mongoose from 'mongoose';

const ActivitySchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, default: '', trim: true },
  targetAudience: {
    type: String,
    enum: ['COUPLE', 'HUSBAND', 'WIFE'],
    default: 'COUPLE',
    index: true
  },
  category: {
    type: String,
    enum: ['PRE_SEMINAR', 'WORKSHOP_STAGE', 'POST_SEMINAR_7DAY', 'DAILY_BONDING'],
    default: 'DAILY_BONDING',
    index: true
  },
  estimatedMinutes: { type: Number, default: 10 },
  promptQuestions: { type: [String], default: [] },
  mentorNote: { type: String, default: '' },
  eventId: { type: String, default: '', index: true },
  type: { type: String, enum: ['TASK', 'TIMER', 'DATE', 'APPRECIATION', 'MEMORY', 'CHOICE', 'JOURNEY', 'REFLECTION'], default: 'TASK' },
  steps: { type: [String], default: [] },
  options: { type: [String], default: [] },
  publicationStatus: { type: String, enum: ['DRAFT', 'PUBLISHED', 'PAUSED', 'ARCHIVED'], default: 'DRAFT' },
  availableFrom: { type: Date, default: null },
  availableUntil: { type: Date, default: null },
  version: { type: Number, default: 1 },
  isActive: { type: Boolean, default: false, index: true },
  sortOrder: { type: Number, default: 0 },
  translations: {
    gu: {
      title: { type: String, default: '' },
      description: { type: String, default: '' },
      promptQuestions: { type: [String], default: [] },
      mentorNote: { type: String, default: '' },
      steps: { type: [String], default: [] },
      options: { type: [String], default: [] }
    },
    hi: {
      title: { type: String, default: '' },
      description: { type: String, default: '' },
      promptQuestions: { type: [String], default: [] },
      mentorNote: { type: String, default: '' },
      steps: { type: [String], default: [] },
      options: { type: [String], default: [] }
    }
  }
}, {
  collection: 'activities',
  timestamps: true,
  autoIndex: false
});


ActivitySchema.index({ targetAudience: 1, isActive: 1, sortOrder: 1 });
ActivitySchema.index({ eventId: 1, isActive: 1 });

export const Activity = mongoose.models.Activity || mongoose.model('Activity', ActivitySchema);
