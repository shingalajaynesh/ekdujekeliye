import { Router } from 'express';
import { requirePortalAttendee, requirePortalSuperAdmin } from '../attendee/attendee.auth.js';
import { getPortalSettings, updatePortalSettings } from '../attendee/attendee-settings.controller.js';
import {
  getActivities,
  getParticipationHistory,
  respondActivity,
  getAdminActivities,
  createActivity,
  updateActivity,
  toggleActivity,
  deleteActivity
} from './activity.controller.js';

export const activityRouter = Router();

// Public / Attendee Endpoints
activityRouter.get('/', requirePortalAttendee, getActivities);
activityRouter.get('/history', requirePortalAttendee, getParticipationHistory);
activityRouter.post('/respond', requirePortalAttendee, respondActivity);

// Admin / Super Admin Management Endpoints
activityRouter.get('/admin', requirePortalSuperAdmin, getAdminActivities);
activityRouter.get('/admin/portal-settings', requirePortalSuperAdmin, getPortalSettings);
activityRouter.put('/admin/portal-settings', requirePortalSuperAdmin, updatePortalSettings);
activityRouter.post('/admin', requirePortalSuperAdmin, createActivity);
activityRouter.put('/admin/:id', requirePortalSuperAdmin, updateActivity);
activityRouter.patch('/admin/:id/toggle', requirePortalSuperAdmin, toggleActivity);
activityRouter.delete('/admin/:id', requirePortalSuperAdmin, deleteActivity);
