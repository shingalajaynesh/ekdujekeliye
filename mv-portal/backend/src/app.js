import express from 'express';
import compression from 'compression';
import helmet from 'helmet';
import { buildCorsMiddleware } from './config/cors.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { settingsRouter } from './modules/settings/settings.routes.js';
import { bookingRouter } from './modules/bookings/booking.routes.js';
import { messagingRouter } from './modules/messaging/messaging.routes.js';
import { invoiceRouter } from './modules/invoices/invoice.routes.js';
import { documentRouter } from './modules/documents/document.routes.js';

export function createMvApp() {
  const app = express();

  app.set('trust proxy', true);
  app.use(helmet({
    contentSecurityPolicy: false
  }));
  app.use(compression({ threshold: 1024 }));
  app.use(buildCorsMiddleware());
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ limit: '5mb', extended: true }));

  // Strictly block search engine indexing on every response
  app.use((_req, res, next) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ success: true, service: 'mv-portal-backend', status: 'ok' });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/settings', settingsRouter);
  app.use('/api/bookings', bookingRouter);
  app.use('/api/messaging', messagingRouter);
  app.use('/api/invoices', invoiceRouter);
  app.use('/api/documents', documentRouter);

  app.use((_req, res) => {
    res.status(404).json({ success: false, error: 'Route not found.', code: 'NOT_FOUND' });
  });

  app.use((err, _req, res, _next) => {
    const status = err.message?.includes('CORS') ? 403 : 500;
    res.status(status).json({
      success: false,
      error: status === 403 ? err.message : 'Internal server error.',
      code: status === 403 ? 'CORS_BLOCKED' : 'INTERNAL_ERROR'
    });
  });

  return app;
}
