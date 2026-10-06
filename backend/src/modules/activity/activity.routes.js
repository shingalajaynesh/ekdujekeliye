import { Router } from 'express';
import { requirePortalAttendee } from '../attendee/attendee.auth.js';
import { requireFeature, requireSuperAuth } from '../../middleware/auth.js';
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

// Admin / Super Admin Management Endpoints (Requires activities toggle ON for this number)
activityRouter.get('/admin', requireFeature('activities'), getAdminActivities);
activityRouter.get('/admin/portal-settings', requireFeature('activities'), getPortalSettings);
activityRouter.put('/admin/portal-settings', requireFeature('activities'), updatePortalSettings);
activityRouter.post('/admin', requireFeature('activities'), createActivity);
activityRouter.put('/admin/:id', requireFeature('activities'), updateActivity);
activityRouter.patch('/admin/:id/toggle', requireFeature('activities'), toggleActivity);
activityRouter.delete('/admin/:id', requireSuperAuth, deleteActivity);
