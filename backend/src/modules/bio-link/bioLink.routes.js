import { Router } from 'express';
import { requireAdminAuth } from '../../middleware/auth.js';
import {
  getPublicLinksHandler,
  getAdminConfigHandler,
  updateAdminConfigHandler,
  syncLiveEventsHandler,
  recordClickHandler
} from './bioLink.controller.js';

export const bioLinkPublicRouter = Router();
export const bioLinkAdminRouter = Router();

// Public Routes (Unauthenticated, fast cached)
bioLinkPublicRouter.get('/', getPublicLinksHandler);
bioLinkPublicRouter.post('/:linkId/click', recordClickHandler);

// Admin Routes (Protected with Admin / Super Admin credentials)
bioLinkAdminRouter.use(requireAdminAuth);
bioLinkAdminRouter.get('/', getAdminConfigHandler);
bioLinkAdminRouter.put('/', updateAdminConfigHandler);
bioLinkAdminRouter.post('/sync-events', syncLiveEventsHandler);
