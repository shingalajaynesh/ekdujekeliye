import { Router } from 'express';
import { getAttendeeDashboard } from './attendee.controller.js';
import { requireAttendeeAuth } from '../../middleware/auth.js';

export const attendeeRouter = Router();

// Secure dashboard endpoint for attendees
attendeeRouter.get('/dashboard', requireAttendeeAuth, getAttendeeDashboard);
