import { Router } from 'express';
import { getAttendeeDashboard } from './attendee.controller.js';
import { requirePortalAttendee } from './attendee.auth.js';

export const attendeeRouter = Router();

// Secure dashboard endpoint for attendees
attendeeRouter.get('/dashboard', requirePortalAttendee, getAttendeeDashboard);
