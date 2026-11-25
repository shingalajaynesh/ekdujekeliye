import mongoose from 'mongoose';

const BankAccountSchema = new mongoose.Schema({
  id: { type: String, required: true, trim: true },
  label: { type: String, required: true, trim: true },
  accountHolderName: { type: String, required: true, trim: true },
  bankName: { type: String, required: true, trim: true },
  branchName: { type: String, default: '', trim: true },
  accountNumber: { type: String, required: true, trim: true },
  ifscCode: { type: String, required: true, uppercase: true, trim: true },
  upiId: { type: String, default: '', trim: true },
  isDefault: { type: Boolean, default: false },
  isActive: { type: Boolean, default: true }
}, { _id: false });

const BillingIssuerSchema = new mongoose.Schema({
  id: { type: String, required: true, trim: true },
  displayName: { type: String, required: true, trim: true },
  legalName: { type: String, required: true, trim: true },
  panNumber: { type: String, default: '', uppercase: true, trim: true },
  gstin: { type: String, default: '', uppercase: true, trim: true },
  stateName: { type: String, default: 'Gujarat', trim: true },
  stateCode: { type: String, default: '24', trim: true },
  address: { type: String, default: '', trim: true },
  email: { type: String, default: '', trim: true },
  phone: { type: String, default: '', trim: true },
  sacCode: { type: String, default: '999691', trim: true },
  defaultBankAccountId: { type: String, default: '' },
  isGstEligible: { type: Boolean, default: false },
  isDefaultGst: { type: Boolean, default: false },
  isDefaultNonGst: { type: Boolean, default: false },
  isActive: { type: Boolean, default: true }
}, { _id: false });

const ShooterSchema = new mongoose.Schema({
  id: { type: String, required: true, trim: true },
  name: { type: String, required: true, trim: true },
  phone: { type: String, default: '', trim: true },
  specialty: { type: String, default: 'Video & Photo', trim: true },
  isActive: { type: Boolean, default: true }
}, { _id: false });

const AngadiyaPartnerSchema = new mongoose.Schema({
  id: { type: String, required: true, trim: true },
  firmName: { type: String, required: true, trim: true },
  defaultBranch: { type: String, default: '', trim: true },
  notes: { type: String, default: '', trim: true },
  isActive: { type: Boolean, default: true }
}, { _id: false });

const ProgramTypeSchema = new mongoose.Schema({
  code: { type: String, required: true, trim: true },
  name: { type: String, required: true, trim: true },
  defaultDurationMinutes: { type: Number, default: 180 },
  defaultColor: { type: String, default: 'rose' },
  isActive: { type: Boolean, default: true }
}, { _id: false });

const MvSettingsSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, default: 'global' },
  portalTitle: { type: String, default: 'Program Operations Portal' },
  speakerName: { type: String, default: '' },
  brandName: { type: String, default: '' },
  officeInquiryPhone: { type: String, default: '' },
  officeInquiryLabel: { type: String, default: 'Office Inquiry Desk' },
  technicalCoordinatorName: { type: String, default: '' },
  technicalCoordinatorPhone: { type: String, default: '' },
  photoDriveFolderUrl: { type: String, default: '' },
  brandEmail: { type: String, default: '' },
  brandWebsite: { type: String, default: '' },
  programTypes: { type: [ProgramTypeSchema], default: [] },
  bankAccounts: { type: [BankAccountSchema], default: [] },
  billingIssuers: { type: [BillingIssuerSchema], default: [] },
  angadiyaPartners: { type: [AngadiyaPartnerSchema], default: [] },
  shooters: { type: [ShooterSchema], default: [] },
  cashReceivers: { type: [String], default: [] },
  invoiceConfig: {
    gstPrefix: { type: String, default: 'MLC/GST' },
    nonGstPrefix: { type: String, default: 'MLC' },
    defaultGstMode: { type: String, enum: ['EXCLUSIVE', 'INCLUSIVE'], default: 'EXCLUSIVE' },
    defaultSacCode: { type: String, default: '999691' },
    gstRatePercent: { type: Number, default: 18 },
    terms: { type: [String], default: [] }
  },
  greetingConfig: {
    defaultLanguage: { type: String, enum: ['gu', 'en', 'hi', 'bilingual'], default: 'bilingual' },
    signatoryName: { type: String, default: '' },
    signatoryTitle: { type: String, default: '' },
    footerText: { type: String, default: '' }
  }
}, {
  collection: 'mv_settings',
  timestamps: true,
  autoIndex: false
});

MvSettingsSchema.index({ key: 1 }, { unique: true });

export const MvSettings = mongoose.models.MvSettings || mongoose.model('MvSettings', MvSettingsSchema);
