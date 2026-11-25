import { Router } from 'express';
import { requireMvAuth } from '../../middleware/auth.js';
import { downloadSoundRiderPdf, downloadLedRiderPdf, downloadGreetingPdf } from './document.controller.js';

export const documentRouter = Router();

documentRouter.use(requireMvAuth);
documentRouter.get('/riders/sound.pdf', downloadSoundRiderPdf);
documentRouter.get('/riders/led.pdf', downloadLedRiderPdf);
documentRouter.get('/greetings/:bookingId', downloadGreetingPdf);
