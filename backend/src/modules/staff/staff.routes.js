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

export const staffRouter = Router();

// Staff authentication
staffRouter.post('/login', staffLogin);

// Protected Staff Endpoints
staffRouter.get('/events', requireStaffAuth, getStaffEvents);
staffRouter.get('/events/:id/attendees', requireStaffAuth, getStaffAttendees);
staffRouter.post('/events/:id/checkin', requireStaffAuth, staffCheckin);
staffRouter.get('/events/:id/vip', requireStaffAuth, getStaffVipGuests);
staffRouter.post('/events/:id/vip/issue', requireStaffAuth, staffVipIssue);
staffRouter.get('/events/:id/whatsapp-status', requireStaffAuth, getStaffWhatsappStatus);
