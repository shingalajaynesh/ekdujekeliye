import { MvSettings } from '../../models/MvSettings.js';
import { MvAuditLog } from '../../models/MvAuditLog.js';

export async function getOrInitSettings() {
  let settings = await MvSettings.findOne({ key: 'global' }).lean();
  if (!settings) {
    const created = await MvSettings.create({ key: 'global' });
    settings = created.toObject();
  }
  return settings;
}

export function sanitizeSettingsForRole(settings, role) {
  if (role === 'MEDIA_DESIGN') {
    return {
      portalTitle: settings.portalTitle,
      speakerName: settings.speakerName,
      brandName: settings.brandName,
      technicalCoordinatorName: settings.technicalCoordinatorName,
      technicalCoordinatorPhone: settings.technicalCoordinatorPhone,
      photoDriveFolderUrl: settings.photoDriveFolderUrl,
      programTypes: settings.programTypes || [],
      shooters: settings.shooters || []
    };
  }
  return settings;
}

export async function getSettings(req, res) {
  try {
    const settings = await getOrInitSettings();
    return res.json({
      success: true,
      data: sanitizeSettingsForRole(settings, req.mvUser.role)
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: 'Failed to load settings.', code: 'SETTINGS_LOAD_ERROR' });
  }
}

export async function updateSettings(req, res) {
  try {
    const allowedFields = [
      'portalTitle',
      'speakerName',
      'brandName',
      'officeInquiryPhone',
      'officeInquiryLabel',
      'technicalCoordinatorName',
      'technicalCoordinatorPhone',
      'photoDriveFolderUrl',
      'brandEmail',
      'brandWebsite',
      'programTypes',
      'bankAccounts',
      'billingIssuers',
      'angadiyaPartners',
      'shooters',
      'cashReceivers',
      'invoiceConfig',
      'greetingConfig'
    ];

    const updates = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    const updated = await MvSettings.findOneAndUpdate(
      { key: 'global' },
      { $set: updates },
      { new: true, upsert: true }
    ).lean();

    await MvAuditLog.create({
      actorId: req.mvUser.id,
      actorUsername: req.mvUser.username,
      role: req.mvUser.role,
      action: 'SETTINGS_UPDATE',
      entityType: 'MvSettings',
      entityId: 'global',
      details: { updatedKeys: Object.keys(updates) }
    }).catch(() => {});

    return res.json({ success: true, data: updated });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message || 'Failed to update settings.', code: 'SETTINGS_UPDATE_ERROR' });
  }
}
