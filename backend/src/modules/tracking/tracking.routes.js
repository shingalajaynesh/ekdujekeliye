import express from 'express';
import { requireAuth } from '../../middleware/auth.js';
import {
  getAdminTrackingLinks,
  createTrackingLink,
  updateTrackingLink,
  deleteTrackingLink,
  getTrackingLinkRegistrations,
  resolveTrackingCode,
  getPublicTrackingStats
} from './tracking.controller.js';

export const trackingPublicRouter = express.Router();
export const trackingAdminRouter = express.Router();

// Public endpoints (no auth needed)
trackingPublicRouter.get('/resolve', resolveTrackingCode);
trackingPublicRouter.get('/stats/:code', getPublicTrackingStats);
trackingPublicRouter.get('/:code', getPublicTrackingStats);

// Super Admin endpoints (require auth)
trackingAdminRouter.get('/', requireAuth, getAdminTrackingLinks);
trackingAdminRouter.post('/', requireAuth, createTrackingLink);
trackingAdminRouter.patch('/:id', requireAuth, updateTrackingLink);
trackingAdminRouter.delete('/:id', requireAuth, deleteTrackingLink);
trackingAdminRouter.get('/:id/registrations', requireAuth, getTrackingLinkRegistrations);
