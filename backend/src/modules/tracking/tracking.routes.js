import express from 'express';
import { requireAuth, requireFeature } from '../../middleware/auth.js';
import {
  getAdminTrackingLinks,
  createTrackingLink,
  updateTrackingLink,
  deleteTrackingLink,
  getTrackingLinkRegistrations,
  resolveTrackingCode,
  getPublicTrackingStats
} from './tracking.controller.js';
import { resolveShortLink } from './shortLink.controller.js';

export const trackingPublicRouter = express.Router();
export const trackingAdminRouter = express.Router();

// Public endpoints (no auth needed)
trackingPublicRouter.get('/resolve', resolveTrackingCode);
trackingPublicRouter.get('/short/:code', resolveShortLink);
trackingPublicRouter.get('/stats/:code', getPublicTrackingStats);
trackingPublicRouter.get('/:code', getPublicTrackingStats);

// Admin / Super Admin endpoints (Dynamic Feature Switchboard)
trackingAdminRouter.use(requireAuth, requireFeature('tracking_links'));
trackingAdminRouter.get('/', getAdminTrackingLinks);
trackingAdminRouter.post('/', createTrackingLink);
trackingAdminRouter.patch('/:id', updateTrackingLink);
trackingAdminRouter.delete('/:id', deleteTrackingLink);
trackingAdminRouter.get('/:id/registrations', getTrackingLinkRegistrations);
