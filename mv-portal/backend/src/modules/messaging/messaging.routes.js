import { Router } from 'express';
import { requireMvAuth } from '../../middleware/auth.js';
import { previewMessage } from './messaging.controller.js';

export const messagingRouter = Router();

messagingRouter.use(requireMvAuth);
messagingRouter.post('/preview/:bookingId', previewMessage);
