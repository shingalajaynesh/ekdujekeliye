import { Router } from 'express';
import { getInvitationCard, downloadInvitationCard, getInvitationCardJpeg, ensureInvitationBatch } from './invitation.controller.js';
import { adjustPhotoPosition } from '../passes/pass.controller.js';
import { requireAuth, requireAnyFeature } from '../../middleware/auth.js';

export const invitationRouter = Router();

invitationRouter.post('/ensure-batch', requireAuth, requireAnyFeature(['export_data', 'registrations']), ensureInvitationBatch);
invitationRouter.get('/:inquiryId/card.jpg', getInvitationCardJpeg);
invitationRouter.get('/:inquiryId', getInvitationCard);
invitationRouter.get('/:inquiryId/preview', getInvitationCard);
invitationRouter.get('/:inquiryId/download', downloadInvitationCard);
invitationRouter.post('/:inquiryId/adjust-photo', adjustPhotoPosition);


