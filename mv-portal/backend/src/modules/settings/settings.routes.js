import { Router } from 'express';
import { requireMvAuth, requireMvRole } from '../../middleware/auth.js';
import { getSettings, updateSettings } from './settings.controller.js';

export const settingsRouter = Router();

settingsRouter.use(requireMvAuth);
settingsRouter.get('/', getSettings);
settingsRouter.put('/', requireMvRole('OWNER'), updateSettings);
