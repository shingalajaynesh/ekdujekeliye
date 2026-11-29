import { Router } from 'express';
import {
  getSystemResources,
  triggerDatabaseBackup,
  getIntegrationsStatus,
  getDbStatus,
  getSettings,
  updateSettings,
  getNotifications,
  dismissNotification,
  clearAllData,
  getAdminDashboardSummary,
  getSuperAdminDashboardSummary,
  getPassViewAuditLogs
} from './admin.controller.js';
import {
  listPromoCodes,
  createPromoCode,
  updatePromoCode,
  togglePromoCode,
  deletePromoCode
} from '../payments/promo.controller.js';
import {
  getStaffUsers,
  postStaffUser,
  putStaffUser,
  putStaffFeatures,
  putStaffEvents,
  putStaffAccessTiming,
  postRevokeStaffSessions,
  putStaffStatus,
  deleteStaff,
  getFeatureConfigHandler,
  putFeatureConfigHandler
} from '../staff/staffUser.controller.js';
import {
  trackClientAuditActivity,
  getUserAuditLogs,
  exportUserAuditLogs
} from './audit.controller.js';
import { requireAuth, requireSuperAuth, requireFeature } from '../../middleware/auth.js';

export const adminRouter = Router();

// Fast Operational Dashboards (< 60ms)
adminRouter.get('/dashboard', requireAuth, getAdminDashboardSummary);
adminRouter.get('/super-dashboard', requireSuperAuth, getSuperAdminDashboardSummary);

// Promo Code Management (Super Admin Only)
adminRouter.get('/promo-codes', requireSuperAuth, listPromoCodes);
adminRouter.post('/promo-codes', requireSuperAuth, createPromoCode);
adminRouter.put('/promo-codes/:id', requireSuperAuth, updatePromoCode);
adminRouter.patch('/promo-codes/:id/toggle', requireSuperAuth, togglePromoCode);
adminRouter.delete('/promo-codes/:id', requireSuperAuth, deletePromoCode);

// Team & Staff Access Management (Super Admin Only)
adminRouter.get('/staff-users', requireSuperAuth, getStaffUsers);
adminRouter.post('/staff-users', requireSuperAuth, postStaffUser);
adminRouter.put('/staff-users/:id', requireSuperAuth, putStaffUser);
adminRouter.put('/staff-users/:id/features', requireSuperAuth, putStaffFeatures);
adminRouter.put('/staff-users/:id/events', requireSuperAuth, putStaffEvents);
adminRouter.put('/staff-users/:id/access-timing', requireSuperAuth, putStaffAccessTiming);
adminRouter.post('/staff-users/:id/revoke-sessions', requireSuperAuth, postRevokeStaffSessions);
adminRouter.put('/staff-users/:id/status', requireSuperAuth, putStaffStatus);
adminRouter.delete('/staff-users/:id', requireSuperAuth, deleteStaff);

// Dynamic Production Feature Switchboard (Super Admin Only)
adminRouter.get('/feature-config', requireSuperAuth, getFeatureConfigHandler);
adminRouter.put('/feature-config', requireSuperAuth, putFeatureConfigHandler);

// Micro-Activity Audit Trail & Client Action Tracking
adminRouter.post('/audit/track', requireAuth, trackClientAuditActivity);
adminRouter.get('/audit/logs', requireSuperAuth, getUserAuditLogs);
adminRouter.get('/audit/logs/export', requireSuperAuth, exportUserAuditLogs);

// System, Resources, Backups & Destructive Actions (Super Admin Only)
adminRouter.get('/system/resources', requireSuperAuth, getSystemResources);
adminRouter.post('/system/backup', requireSuperAuth, triggerDatabaseBackup);
adminRouter.get('/system/integrations', requireSuperAuth, getIntegrationsStatus);
adminRouter.get('/db-status', requireSuperAuth, getDbStatus);
adminRouter.get('/audit/pass-views', requireSuperAuth, getPassViewAuditLogs);
adminRouter.post('/clear-all-data', requireSuperAuth, clearAllData);

// Operational Settings & Notifications (Requires settings toggle ON for this number)
adminRouter.get('/settings', requireFeature('settings'), getSettings);
adminRouter.post('/settings', requireFeature('settings'), updateSettings);
adminRouter.get('/notifications', requireAuth, getNotifications);
adminRouter.post('/notifications/dismiss', requireAuth, dismissNotification);
