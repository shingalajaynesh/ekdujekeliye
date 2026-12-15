import { Router } from 'express';
import multer from 'multer';
import {
  getPublicEvents,
  getEventBySlug,
  getEventOptions,
  getAdminEvents,
  createEvent,
  updateEvent,
  duplicateEvent,
  deleteEvent,
  getEnablePaymentPreview,
  enablePaymentAndCommunications,
  uploadCardTemplate,
  uploadEventAsset,
  updateEventVisibility,
  previewEventCard
} from './event.controller.js';
import { requireAuth, requireSuperAuth, optionalAuth, requireFeature, requireAssignedEvent } from '../../middleware/auth.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 } // 15MB limit
});

export const eventRouter = Router();

// Public Discovery & Lightweight Selector Endpoints
eventRouter.get('/public', getPublicEvents);
eventRouter.get('/options', getEventOptions);
eventRouter.get('/summary', requireAuth, getAdminEvents);
eventRouter.get('/slug/:slug', getEventBySlug);

// Admin Management Endpoints (Dynamic Switchboard + Event Boundary Enforcement)
eventRouter.get('/', optionalAuth, getAdminEvents);
eventRouter.post('/', requireAuth, requireFeature('programs'), createEvent);
eventRouter.get('/:id/enable-payment-preview', requireAuth, requireFeature('programs'), requireAssignedEvent, getEnablePaymentPreview);
eventRouter.post('/:id/enable-payment', requireAuth, requireFeature('programs'), requireAssignedEvent, enablePaymentAndCommunications);
eventRouter.post('/:id/duplicate', requireAuth, requireFeature('programs'), requireAssignedEvent, duplicateEvent);
eventRouter.post('/:id/upload-template', requireAuth, requireFeature('programs'), requireAssignedEvent, upload.single('templateFile'), uploadCardTemplate);
eventRouter.post('/:id/upload-asset', requireAuth, requireFeature('programs'), requireAssignedEvent, upload.single('assetFile'), uploadEventAsset);
eventRouter.post('/:id/card-preview', requireAuth, requireFeature('programs'), requireAssignedEvent, previewEventCard);
eventRouter.post('/upload-asset', requireAuth, requireFeature('programs'), upload.single('assetFile'), uploadEventAsset);
eventRouter.patch('/:id/visibility', requireAuth, requireFeature('programs'), requireAssignedEvent, updateEventVisibility);
eventRouter.put('/:id', requireAuth, requireFeature('programs'), requireAssignedEvent, updateEvent);
eventRouter.delete('/:id', requireSuperAuth, deleteEvent);
