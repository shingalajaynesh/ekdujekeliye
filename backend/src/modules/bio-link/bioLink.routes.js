import { Router } from 'express';
import { requireAuth, requireFeature } from '../../middleware/auth.js';
import {
  getPublicLinksHandler,
  getAdminConfigHandler,
  updateAdminConfigHandler,
  syncLiveEventsHandler,
  recordClickHandler,
  uploadBioLinkImageHandler
} from './bioLink.controller.js';

export const bioLinkPublicRouter = Router();
export const bioLinkAdminRouter = Router();

// Public Routes (Unauthenticated, fast cached)
bioLinkPublicRouter.get('/', getPublicLinksHandler);
bioLinkPublicRouter.post('/:linkId/click', recordClickHandler);

// Admin Routes (Protected with Dynamic Feature Switchboard)
bioLinkAdminRouter.use(requireAuth, requireFeature('bio_links'));
bioLinkAdminRouter.get('/', getAdminConfigHandler);
bioLinkAdminRouter.put('/', updateAdminConfigHandler);
bioLinkAdminRouter.post('/sync-events', syncLiveEventsHandler);
bioLinkAdminRouter.post('/upload-image', uploadBioLinkImageHandler);
