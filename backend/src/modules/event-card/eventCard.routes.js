import { Router } from 'express';
import { requireAuth, requireFeature } from '../../middleware/auth.js';
import {
  getDefaultCardHandler,
  getCardBySlugHandler,
  recordDownloadHandler,
  recordShareHandler,
  getAdminCardsHandler,
  createAdminCardHandler,
  updateAdminCardHandler,
  deleteAdminCardHandler,
  uploadFrameHandler
} from './eventCard.controller.js';

export const eventCardPublicRouter = Router();
export const eventCardAdminRouter = Router();

// Public Routes (Fast, unauthenticated)
eventCardPublicRouter.get('/default', getDefaultCardHandler);
eventCardPublicRouter.get('/:slug', getCardBySlugHandler);
eventCardPublicRouter.post('/:slug/download', recordDownloadHandler);
eventCardPublicRouter.post('/:slug/share', recordShareHandler);

// Admin Routes (Protected with Dynamic Feature Switchboard)
eventCardAdminRouter.use(requireAuth, requireFeature('event_cards'));
eventCardAdminRouter.get('/', getAdminCardsHandler);
eventCardAdminRouter.post('/upload-frame', uploadFrameHandler);
eventCardAdminRouter.post('/', createAdminCardHandler);
eventCardAdminRouter.put('/:id', updateAdminCardHandler);
eventCardAdminRouter.delete('/:id', deleteAdminCardHandler);
