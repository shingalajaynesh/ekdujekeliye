import fs from 'fs';
import path from 'path';

// Load local .env if running standalone
const envCandidates = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), 'mv-portal', 'backend', '.env')
];

for (const candidate of envCandidates) {
  if (fs.existsSync(candidate)) {
    const raw = fs.readFileSync(candidate, 'utf-8');
    for (const line of raw.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
      const idx = trimmed.indexOf('=');
      const key = trimmed.slice(0, idx).trim();
      const value = trimmed.slice(idx + 1).trim();
      if (!process.env[key]) {
        process.env[key] = value;
      }
    }
    break;
  }
}

export function extractDatabaseName(uri) {
  if (!uri) return '';
  const withoutQuery = String(uri).split('?')[0];
  const lastSlash = withoutQuery.lastIndexOf('/');
  if (lastSlash === -1) return '';
  return withoutQuery.slice(lastSlash + 1).trim();
}

export function validateIsolationConfig(rawEnv = process.env) {
  const appEnv = String(rawEnv.APP_ENV || rawEnv.NODE_ENV || 'development').toLowerCase();
  const isProduction = appEnv === 'production';
  const mongoUri = String(rawEnv.MV_MONGO_URI || '').trim();

  if (!mongoUri) {
    throw new Error('[MV ISOLATION BLOCK] MV_MONGO_URI is required. Never reuse EDKL MONGO_URI.');
  }

  const dbName = extractDatabaseName(mongoUri);
  const forbiddenDbNames = ['ekdujekeliye', 'ekdujekeliye_oct25', 'ekdujekeliye_test'];
  if (!dbName || forbiddenDbNames.includes(dbName.toLowerCase()) || dbName.toLowerCase().includes('ekdujekeliye')) {
    throw new Error(
      `[MV ISOLATION BLOCK] Forbidden database name "${dbName}". MV Portal must use its own isolated MongoDB cluster and database (e.g. mv_booking_ops).`
    );
  }

  // Fail closed if someone accidentally supplies EDKL's PROD_MONGO_URI host
  if (rawEnv.PROD_MONGO_URI && rawEnv.PROD_MONGO_URI.trim() === mongoUri) {
    throw new Error('[MV ISOLATION BLOCK] MV_MONGO_URI cannot match PROD_MONGO_URI.');
  }

  if (isProduction && (dbName.toLowerCase().includes('test') || dbName.toLowerCase().includes('staging'))) {
    throw new Error(`[MV ISOLATION BLOCK] Production MV server cannot connect to test/staging database "${dbName}".`);
  }

  const sessionSecret = String(rawEnv.MV_SESSION_SECRET || '').trim();
  if (isProduction && sessionSecret.length < 32) {
    throw new Error('[MV SECURITY BLOCK] MV_SESSION_SECRET must be at least 32 characters in production.');
  }
  if (!isProduction && !sessionSecret) {
    throw new Error('[MV CONFIG ERROR] MV_SESSION_SECRET is required.');
  }

  const allowedOrigins = String(rawEnv.MV_ALLOWED_ORIGINS || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);

  return {
    APP_ENV: appEnv,
    IS_PRODUCTION: isProduction,
    PORT: Number(rawEnv.PORT || 5055),
    MV_MONGO_URI: mongoUri,
    DATABASE_NAME: dbName,
    MV_SESSION_SECRET: sessionSecret,
    MV_SESSION_TTL_HOURS: Number(rawEnv.MV_SESSION_TTL_HOURS || 168),
    MV_PORTAL_URL: (rawEnv.MV_PORTAL_URL || (isProduction ? 'https://mv.ekdujekeliye.in' : 'http://localhost:3055')).replace(/\/+$/, ''),
    MV_ALLOWED_ORIGINS: allowedOrigins.length > 0
      ? allowedOrigins
      : (isProduction ? ['https://mv.ekdujekeliye.in'] : ['http://localhost:3055', 'http://127.0.0.1:3055']),
    R2_ENDPOINT: String(rawEnv.MV_R2_ENDPOINT || '').trim(),
    R2_ACCESS_KEY_ID: String(rawEnv.MV_R2_ACCESS_KEY_ID || '').trim(),
    R2_SECRET_ACCESS_KEY: String(rawEnv.MV_R2_SECRET_ACCESS_KEY || '').trim(),
    R2_PRIVATE_BUCKET: String(rawEnv.MV_R2_PRIVATE_BUCKET || 'mv-portal-private').trim()
  };
}

let cachedEnv = null;
export function getEnv() {
  if (!cachedEnv) {
    cachedEnv = validateIsolationConfig(process.env);
  }
  return cachedEnv;
}
