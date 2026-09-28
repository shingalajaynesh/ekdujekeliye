import { Router } from 'express';
import { requireStaffAuth } from '../../middleware/auth.js';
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

// Protected Staff Endpoints
staffRouter.get('/events', requireStaffAuth, getStaffEvents);
staffRouter.get('/events/:id/attendees', requireStaffAuth, getStaffAttendees);
staffRouter.post('/events/:id/checkin', requireStaffAuth, staffCheckin);
staffRouter.get('/events/:id/vip', requireStaffAuth, getStaffVipGuests);
staffRouter.post('/events/:id/vip/issue', requireStaffAuth, staffVipIssue);
staffRouter.get('/events/:id/whatsapp-status', requireStaffAuth, getStaffWhatsappStatus);
