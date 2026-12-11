import { Router } from 'express';
import { requireAuth, requireFeature, requireSuperAuth } from '../../middleware/auth.js';
import { cityLeadController } from './cityLead.controller.js';

export const cityLeadPublicRouter = Router();
export const cityLeadAdminRouter = Router();

/**
 * Lightweight sliding-window IP rate limiter for public lead capture endpoint.
 */
function createPublicLeadRateLimiter({ windowMs = 10 * 60 * 1000, maxRequests = 30 } = {}) {
  const hitsByIp = new Map();
  let lastPrunedAt = Date.now();

  return (req, res, next) => {
    const ip = String(req.ip || req.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim();
    const now = Date.now();

    if (now - lastPrunedAt > windowMs) {
      for (const [key, timestamps] of hitsByIp.entries()) {
        const recent = timestamps.filter((ts) => now - ts < windowMs);
        if (recent.length === 0) {
          hitsByIp.delete(key);
        } else {
          hitsByIp.set(key, recent);
        }
      }
      lastPrunedAt = now;
    }

    const existing = (hitsByIp.get(ip) || []).filter((ts) => now - ts < windowMs);
    if (existing.length >= maxRequests) {
      return res.status(429).json({
        success: false,
        error: 'ઘણી બધી વિનંતીઓ મળી છે. કૃપા કરીને થોડીવાર પછી ફરી પ્રયાસ કરો (Too many requests).'
      });
    }
    existing.push(now);
    hitsByIp.set(ip, existing);
    return next();
  };
}

const submitLimiter = createPublicLeadRateLimiter({ windowMs: 10 * 60 * 1000, maxRequests: 30 });

// Public Lead Routes (/api/city-leads)
cityLeadPublicRouter.get('/options', cityLeadController.getPublicOptions);
cityLeadPublicRouter.post('/', submitLimiter, cityLeadController.submitPublicLead);

// Admin & Super Admin Lead Routes (/api/admin/city-leads & /api/super-admin/city-leads)
cityLeadAdminRouter.use(requireAuth, requireFeature('city_leads'));
cityLeadAdminRouter.get('/', cityLeadController.getAdminOverview);
cityLeadAdminRouter.get('/export', requireFeature('export_data'), cityLeadController.exportCsv);
cityLeadAdminRouter.patch('/:id', cityLeadController.updateLead);
cityLeadAdminRouter.delete('/:id', requireSuperAuth, cityLeadController.deleteLead);
