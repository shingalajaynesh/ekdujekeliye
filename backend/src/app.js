import express from 'express';
import compression from 'compression';
import path from 'path';
import fs from 'fs';
import { corsMiddleware } from './config/cors.js';
import { requestLogger } from './middleware/requestLogger.js';
import { auditActivityMiddleware } from './middleware/auditActivity.js';
import { errorHandler } from './middleware/errorHandler.js';
import { rootRouter } from './routes/index.js';

export const app = express();

// High-Performance HTTP Response Compression (Gzip / Brotli)
app.use(compression({
  threshold: 1024,
  level: 6
}));

// Enable reverse proxy support (Render, Cloudflare)
app.set('trust proxy', true);

// Cross-Origin Resource Sharing
app.use(corsMiddleware);
app.options('*', corsMiddleware);

// Structured HTTP Request Logging
app.use(requestLogger);

// Capture raw body buffer for Razorpay Webhook signature verification
app.use(express.json({
  limit: '20mb',
  verify: (req, res, buf) => {
    if (req.originalUrl && (req.originalUrl.startsWith('/api/webhooks/razorpay') || req.originalUrl.startsWith('/api/payments/webhook'))) {
      req.rawBody = buf;
    }
  }
}));
app.use(express.urlencoded({ limit: '20mb', extended: true }));

// Local uploads static directory with 7-day browser caching
const uploadsDir = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
app.use('/uploads', express.static(uploadsDir, {
  maxAge: '7d',
  immutable: true,
  etag: true
}));

// Sample couple static image route (prevents ORB/404 if requested directly from backend API host)
const publicDir = path.resolve(process.cwd(), 'public');
const sampleCouplePath = path.resolve(publicDir, 'sample_couple.png');
const fallbackFrontendSample = path.resolve(process.cwd(), '..', 'frontend', 'public', 'sample_couple.png');

app.get('/sample_couple.png', (req, res) => {
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
  res.setHeader('Access-Control-Allow-Origin', '*');

  if (fs.existsSync(sampleCouplePath)) {
    return res.sendFile(sampleCouplePath);
  }
  if (fs.existsSync(fallbackFrontendSample)) {
    return res.sendFile(fallbackFrontendSample);
  }
  return res.redirect(302, 'https://www.ekdujekeliye.in/sample_couple.png');
});

// Mount Micro-Activity Audit Middleware & Canonical Application Router
app.use(auditActivityMiddleware);
app.use(rootRouter);

// Centralized Global Error Handler
app.use(errorHandler);
