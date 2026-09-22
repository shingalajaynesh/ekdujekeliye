import { Router } from 'express';
import multer from 'multer';

// Controllers for Legacy Route Compatibility
import {
  submitRegistration,
  submitVipRequest,
  getRegistrationStatus,
  getCouplePhotoRedirect,
  getPaymentScreenshotRedirect
} from '../modules/registrations/registration.controller.js';
import {
  createOrder,
  verifyPayment,
  handleRazorpayWebhook,
  getPaymentStatus
} from '../modules/payments/payment.controller.js';
import {
  handlePhonePeWebhook
} from '../modules/payments/phonepe-payment.controller.js';
import {
  handleVerification,
  handleEvents,
  getActiveTemplate,
  getTemplates,
  createTemplate,
  activateTemplate
} from '../modules/whatsapp/whatsapp.controller.js';
import {
  getSettings,
  updateSettings,
  getDbStatus,
  getSystemResources,
  getNotifications,
  dismissNotification,
  getAdminDashboardSummary,
  getSuperAdminDashboardSummary
} from '../modules/admin/admin.controller.js';
import { requireAuth, requireSuperAuth, optionalAuth } from '../middleware/auth.js';

const upload = multer({ storage: multer.memoryStorage() });

export const legacyRouter = Router();

// ============================================================================
// 1. Direct Legacy Registration & Inquiries Endpoints
// ============================================================================
// Required by existing mobile/desktop entry pages, QR codes, and external links
legacyRouter.post('/api/submit', upload.fields([{ name: 'couplePhoto', maxCount: 1 }]), submitRegistration);
legacyRouter.post('/api/vip/request', upload.fields([{ name: 'couplePhoto', maxCount: 1 }]), submitVipRequest);
legacyRouter.post('/api/vip/submit', upload.fields([{ name: 'couplePhoto', maxCount: 1 }]), submitVipRequest);
legacyRouter.post('/api/vip-entry', upload.fields([{ name: 'couplePhoto', maxCount: 1 }]), submitVipRequest);
legacyRouter.get('/api/submissions/status/:inquiryId', getRegistrationStatus);
legacyRouter.get('/api/registrations/status/:inquiryId', getRegistrationStatus);

// Direct CDN Media Redirects (No Media Proxying Through Server)
legacyRouter.get('/api/submissions/:inquiryId/photo', getCouplePhotoRedirect);
legacyRouter.get('/api/submissions/:inquiryId/screenshot', optionalAuth, getPaymentScreenshotRedirect);

// ============================================================================
// 2. Direct Legacy Payment Endpoints & Webhooks
// ============================================================================
legacyRouter.post('/api/payments/create-order', createOrder);
legacyRouter.post('/api/payments/verify', verifyPayment);
legacyRouter.get('/api/payments/status/:inquiryId', getPaymentStatus);
legacyRouter.post('/api/webhooks/razorpay', handleRazorpayWebhook);
legacyRouter.post('/api/webhooks/phonepe', handlePhonePeWebhook);
legacyRouter.post('/api/webhook/phonepe', handlePhonePeWebhook);

// ============================================================================
// 3. Direct Legacy WhatsApp Webhooks & Templates
// ============================================================================
// Meta Webhook Verification and Event Dispatch (supporting various root/api prefix URLs)
legacyRouter.get('/webhook', handleVerification);
legacyRouter.post('/webhook', handleEvents);
legacyRouter.get('/api/webhook', handleVerification);
legacyRouter.post('/api/webhook', handleEvents);
legacyRouter.get('/api/webhooks/whatsapp', handleVerification);
legacyRouter.post('/api/webhooks/whatsapp', handleEvents);

// WhatsApp template legacy aliases
legacyRouter.get('/api/whatsapp-templates/active', getActiveTemplate);
legacyRouter.get('/api/whatsapp-templates', requireAuth, getTemplates);
legacyRouter.post('/api/whatsapp-templates', requireAuth, createTemplate);
legacyRouter.post('/api/whatsapp-templates/:id/use', requireAuth, activateTemplate);

// ============================================================================
// 4. Direct Operational Settings, Resources & Dashboards
// ============================================================================
legacyRouter.get('/api/admin/dashboard', requireAuth, getAdminDashboardSummary);
legacyRouter.get('/api/super-admin/dashboard', requireSuperAuth, getSuperAdminDashboardSummary);
legacyRouter.get('/api/admin/system/resources', requireSuperAuth, getSystemResources);
legacyRouter.get('/api/settings', requireAuth, getSettings);
legacyRouter.post('/api/settings', requireSuperAuth, updateSettings);
legacyRouter.get('/api/db-status', requireSuperAuth, getDbStatus);
legacyRouter.get('/api/notifications', requireAuth, getNotifications);
legacyRouter.post('/api/notifications/dismiss', requireAuth, dismissNotification);
