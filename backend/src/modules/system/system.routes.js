import { Router } from 'express';
import {
  getHealthStatus,
  getPublicConfig,
  getSystemEnvironment,
  verifyAuthStatus,
  triggerPaymentRemindersJob
} from './system.controller.js';
import { requireAuth, requireCronAuth } from '../../middleware/auth.js';

export const systemRouter = Router();

// Health check & runtime diagnostic
systemRouter.get('/health', getHealthStatus);
systemRouter.get('/config/public', getPublicConfig);
systemRouter.get('/system/environment', requireAuth, getSystemEnvironment);

// Auth session verification
systemRouter.get('/auth/verify', requireAuth, verifyAuthStatus);

// Internal cron job execution
systemRouter.post('/jobs/payment-reminders', requireCronAuth, triggerPaymentRemindersJob);
