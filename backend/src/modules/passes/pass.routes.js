import { Router } from 'express';
import { getPassDetails, getPublicKey, adjustPhotoPosition } from './pass.controller.js';

export const passRouter = Router();

passRouter.get('/public-key', getPublicKey);
passRouter.get('/:inquiryId', getPassDetails);
passRouter.post('/:inquiryId/adjust-photo', adjustPhotoPosition);
