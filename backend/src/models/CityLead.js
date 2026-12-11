import mongoose from 'mongoose';

const CityLeadSchema = new mongoose.Schema(
  {
    husbandName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80
    },
    wifeName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80
    },
    surname: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80
    },
    phoneNumber: {
      type: String,
      required: true,
      trim: true
    },
    state: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80
    },
    stateNormalized: {
      type: String,
      required: true,
      trim: true,
      lowercase: true
    },
    city: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80
    },
    cityNormalized: {
      type: String,
      required: true,
      trim: true,
      lowercase: true
    },
    status: {
      type: String,
      enum: ['new', 'contacted', 'converted', 'archived'],
      default: 'new'
    },
    adminNotes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1000
    },
    matchedEventId: {
      type: String,
      default: null,
      trim: true
    },
    submissionCount: {
      type: Number,
      default: 1,
      min: 1
    },
    lastSubmittedAt: {
      type: Date,
      default: Date.now
    },
    source: {
      type: String,
      default: 'public_request_show',
      trim: true,
      maxlength: 80
    },
    utmSource: {
      type: String,
      default: '',
      trim: true,
      maxlength: 80
    },
    utmMedium: {
      type: String,
      default: '',
      trim: true,
      maxlength: 80
    },
    utmCampaign: {
      type: String,
      default: '',
      trim: true,
      maxlength: 120
    },
    whatsappOptIn: {
      type: Boolean,
      default: false
    },
    whatsappOptInSource: {
      type: String,
      default: 'public_request_show',
      trim: true,
      maxlength: 80
    },
    whatsappOptInAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true,
    collection: 'city_leads',
    autoIndex: false
  }
);

CityLeadSchema.index(
  { phoneNumber: 1, stateNormalized: 1, cityNormalized: 1 },
  { unique: true, name: 'uniq_city_lead_phone_state_city' }
);
CityLeadSchema.index(
  { stateNormalized: 1, cityNormalized: 1, createdAt: -1 },
  { name: 'idx_city_lead_state_city_created' }
);
CityLeadSchema.index(
  { status: 1, createdAt: -1 },
  { name: 'idx_city_lead_status_created' }
);
CityLeadSchema.index(
  { createdAt: -1 },
  { name: 'idx_city_lead_created' }
);

export const CityLead = mongoose.models.CityLead || mongoose.model('CityLead', CityLeadSchema);
