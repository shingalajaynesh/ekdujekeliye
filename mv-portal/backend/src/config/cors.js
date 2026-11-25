import cors from 'cors';
import { getEnv } from './env.js';

export function buildCorsMiddleware() {
  const env = getEnv();

  return cors({
    origin: (origin, callback) => {
      // Allow direct server-to-server / curl / PDF requests with no Origin header
      if (!origin) return callback(null, true);

      if (env.MV_ALLOWED_ORIGINS.includes(origin)) {
        return callback(null, true);
      }

      if (!env.IS_PRODUCTION && (origin.includes('localhost') || origin.includes('127.0.0.1'))) {
        return callback(null, true);
      }

      return callback(new Error(`[MV CORS Blocked] Unauthorized origin: ${origin}`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept']
  });
}
