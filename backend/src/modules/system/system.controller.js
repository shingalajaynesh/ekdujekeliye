import { Setting } from '../../models/Setting.js';
import { OFFICIAL_HELPLINE, normalizePublicHelpline } from '../../config/helpline.js';
import { getRazorpayKeyId } from '../../integrations/razorpay/razorpay.service.js';
import { env } from '../../config/env.js';
import { runPaymentReminders } from '../../jobs/paymentReminders.job.js';

/**
 * Health check endpoint for uptime monitors and deployment checks.
 */
export function getHealthStatus(req, res) {
  return res.status(200).json({
    status: 'ok',
    message: 'Backend server is running successfully.',
    version: '2.0.0'
  });
}

/**
 * Public system and brand configuration endpoint.
 * Provides public site branding, contact details, and Razorpay client key.
 */
export async function getPublicConfig(req, res) {
  try {
    const setting = await Setting.findOne({ key: 'global' }).lean();
    return res.json({
      brandName: setting?.brandName || 'Ek Duje Ke Liye',
      businessCategory: setting?.businessCategory || 'Events & Programs',
      businessDescription: setting?.businessDescription || 'Ek Duje Ke Liye - A Special Program for Couples',
      supportPhone: normalizePublicHelpline(setting?.supportPhone, OFFICIAL_HELPLINE.display),
      supportWhatsapp: normalizePublicHelpline(setting?.supportWhatsapp, OFFICIAL_HELPLINE.display),
      supportEmail: setting?.supportEmail || 'privacy.ekdujekeliye@gmail.com',
      websiteEmail: setting?.websiteEmail || '',
      instagramUrl: setting?.instagramUrl || 'https://www.instagram.com/ekdujekeliye',
      facebookUrl: setting?.facebookUrl || 'https://www.facebook.com/ekdujekeliye',
      youtubeUrl: setting?.youtubeUrl || '',
      linktreeUrl: setting?.linktreeUrl || 'https://linktr.ee/ekdujekeliye',
      manishYoutubeUrl: setting?.manishYoutubeUrl || 'https://www.youtube.com/@manishvaghasiya',
      manishInstagramUrl: setting?.manishInstagramUrl || 'https://www.instagram.com/manishvaghasiya_',
      manishFacebookUrl: setting?.manishFacebookUrl || 'https://www.facebook.com/manishvaghasiya',
      manishLinkedinUrl: setting?.manishLinkedinUrl || 'https://www.linkedin.com/in/manishvaghasiya',
      manishTwitterUrl: setting?.manishTwitterUrl || 'https://twitter.com/manishvaghasiya',
      defaultCity: setting?.defaultCity || 'Surat',
      defaultCountry: setting?.defaultCountry || 'India',
      defaultCurrency: setting?.defaultCurrency || 'INR',
      defaultPrice: setting?.defaultPrice || Number(setting?.amount) || 1500,
      defaultSpeakerName: setting?.defaultSpeakerName || 'Mr. Manish Vaghasiya',
      defaultSpeakerTitle: setting?.defaultSpeakerTitle || 'Couple Relationship Counselor & Life Coach',
      defaultFooterCopy: setting?.defaultFooterCopy || '',
      razorpayKeyId: getRazorpayKeyId(),
      currency: 'INR',
      defaultAmount: setting?.defaultPrice || Number(setting?.amount) || 1500
    });
  } catch (err) {
    return res.json({
      brandName: 'Ek Duje Ke Liye',
      businessCategory: 'Events & Programs',
      businessDescription: 'Ek Duje Ke Liye - A Special Program for Couples',
      supportPhone: OFFICIAL_HELPLINE.display,
      supportWhatsapp: OFFICIAL_HELPLINE.display,
      supportEmail: 'privacy.ekdujekeliye@gmail.com',
      razorpayKeyId: getRazorpayKeyId(),
      currency: 'INR',
      defaultAmount: 1500
    });
  }
}

/**
 * System environment diagnostic endpoint for debugging active providers.
 */
export function getSystemEnvironment(req, res) {
  return res.json({
    appEnv: env.APP_ENV,
    databaseEnvironment: env.DATABASE_ENV,
    databaseName: env.DATABASE_NAME,
    razorpayMode: env.RAZORPAY_MODE.toUpperCase(),
    whatsappMode: env.WHATSAPP_MODE.toUpperCase(),
    cloudinaryEnvironment: env.CLOUDINARY_ENV.toUpperCase(),
    driveEnvironment: env.DRIVE_ENV.toUpperCase()
  });
}

/**
 * Session verification endpoint for checking JWT/session validity and role.
 */
export function verifyAuthStatus(req, res) {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  const role = req.user.role === 'SUPER_ADMIN' ? 'superadmin' : req.user.role === 'STAFF' ? 'staff' : 'admin';
  return res.json({
    role,
    authenticated: true
  });
}

/**
 * Trigger payment reminder background worker via cron secret.
 */
export async function triggerPaymentRemindersJob(req, res) {
  try {
    const result = await runPaymentReminders();
    return res.json({ success: true, ...result });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to run payment reminders job.' });
  }
}
