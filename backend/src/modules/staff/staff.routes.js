import { Router } from 'express';
import { requireStaffAuth, requireFeature, requireAnyFeature, requireAssignedEvent } from '../../middleware/auth.js';
import {
  staffLogin,
  getStaffEvents,
  getStaffAttendees,
  staffCheckin,
  getStaffVipGuests,
  staffVipIssue,
  getStaffWhatsappStatus
} from './staff.controller.js';
import {
  postQuickPin,
  unlockWithQuickPin,
  postPasskeyRegister,
  unlockWithPasskey
} from './staffUser.controller.js';

export const staffRouter = Router();

// Staff authentication
staffRouter.post('/login', staffLogin);

// Fast Biometric & Quick PIN Unlock Endpoints
staffRouter.post('/quick-pin/set', requireStaffAuth, postQuickPin);
staffRouter.post('/quick-pin/unlock', unlockWithQuickPin);
staffRouter.post('/passkey/register', requireStaffAuth, postPasskeyRegister);
staffRouter.post('/passkey/unlock', unlockWithPasskey);

// Protected Staff Endpoints (Dynamic Feature Switchboard + Assigned Event Boundary)
staffRouter.get('/events', requireStaffAuth, getStaffEvents);
staffRouter.get('/events/:id/attendees', requireStaffAuth, requireAnyFeature(['registrations', 'scanner']), requireAssignedEvent, getStaffAttendees);
staffRouter.post('/events/:id/checkin', requireStaffAuth, requireAnyFeature(['registrations', 'scanner']), requireAssignedEvent, staffCheckin);
staffRouter.get('/events/:id/vip', requireStaffAuth, requireFeature('vip_passes'), requireAssignedEvent, getStaffVipGuests);
staffRouter.post('/events/:id/vip/issue', requireStaffAuth, requireFeature('vip_passes'), requireFeature('send_pass'), requireAssignedEvent, staffVipIssue);
staffRouter.get('/events/:id/whatsapp-status', requireStaffAuth, requireFeature('whatsapp'), requireAssignedEvent, getStaffWhatsappStatus);
