import fs from 'fs';
import path from 'path';
import { validateSystemConfiguration } from './configValidation.js';

// Load environment variables from .env if running locally
try {
  const candidatePaths = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), 'backend', '.env')
  ];
  for (const envPath of candidatePaths) {
    if (fs.existsSync(envPath)) {
      const envContent = fs.readFileSync(envPath, 'utf-8');
      envContent.split('\n').forEach(line => {
        const trimmed = line.trim();
        if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
          const idx = trimmed.indexOf('=');
          const key = trimmed.substring(0, idx).trim();
          const val = trimmed.substring(idx + 1).trim();
          if (!process.env[key]) process.env[key] = val;
        }
      });
      break;
    }
  }
} catch (e) { }

const APP_ENV = (process.env.APP_ENV || 'development').toLowerCase();
const PRODUCTION_DATABASE_NAME = 'ekdujekeliye';
const ALLOWED_PRODUCTION_DATABASES = ['ekdujekeliye', 'ekdujekeliye_oct25'];

/**
 * Extract database name from MongoDB connection string safely
 */
export function extractDatabaseName(uri) {
  if (!uri) return '';
  try {
    const questionIdx = uri.indexOf('?');
    const cleanUri = questionIdx !== -1 ? uri.substring(0, questionIdx) : uri;
    const lastSlashIdx = cleanUri.lastIndexOf('/');
    if (lastSlashIdx !== -1) {
      return cleanUri.substring(lastSlashIdx + 1).trim();
    }
  } catch (e) { }
  return '';
}

const resolvedMongoUri = (process.env.MONGO_URI || '').trim();
if (!resolvedMongoUri) {
  throw new Error('[CONFIGURATION ERROR] MONGO_URI is required. Configure it in the environment; no database URI fallback is allowed.');
}

const databaseName = extractDatabaseName(resolvedMongoUri);

/**
 * CRITICAL DATABASE & ENVIRONMENT STARTUP GUARDS
 */
if (APP_ENV !== 'production') {
  if (ALLOWED_PRODUCTION_DATABASES.includes(databaseName)) {
    throw new Error(
      `[CRITICAL SAFETY BLOCK] Non-production server (APP_ENV=${APP_ENV}) cannot connect to production database '${databaseName}'. Please configure MONGO_URI to use 'ekdujekeliye_test'.`
    );
  }
} else {
  if (databaseName.includes('test') || databaseName.includes('staging') || databaseName.includes('dev')) {
    throw new Error(
      `[CRITICAL SAFETY BLOCK] Production server (APP_ENV=production) cannot connect to test/staging database '${databaseName}'.`
    );
  }
}

// Razorpay Mode & Prefix Safety Guard
let rawRazorpayMode = (process.env.RAZORPAY_MODE || (APP_ENV === 'production' ? 'live' : 'test')).toLowerCase();
if (rawRazorpayMode === 'production') rawRazorpayMode = 'live';
const RAZORPAY_MODE = rawRazorpayMode;
const razorpayKeyId = process.env.RAZORPAY_KEY_ID || '';

if (razorpayKeyId) {
  if (RAZORPAY_MODE === 'test' && !razorpayKeyId.startsWith('rzp_test_')) {
    throw new Error(
      `[CRITICAL SAFETY BLOCK] RAZORPAY_MODE is 'test' but RAZORPAY_KEY_ID does not start with 'rzp_test_'. Refusing startup.`
    );
  }
  if (RAZORPAY_MODE === 'live' && !razorpayKeyId.startsWith('rzp_live_')) {
    throw new Error(
      `[CRITICAL SAFETY BLOCK] RAZORPAY_MODE is 'live' but RAZORPAY_KEY_ID does not start with 'rzp_live_'. Refusing startup.`
    );
  }
}

/**
 * Safely mask sensitive secrets for logging (e.g. EAAX**************ZD)
 */
export function maskSecret(secret, visibleStart = 4, visibleEnd = 2) {
  if (!secret) return '(not configured)';
  if (secret.length <= visibleStart + visibleEnd) return '********';
  const start = secret.substring(0, visibleStart);
  const end = secret.substring(secret.length - visibleEnd);
  return `${start}${'*'.repeat(Math.max(6, secret.length - visibleStart - visibleEnd))}${end}`;
}

/**
 * Normalize phone number to international digits-only format (e.g., 918320594829)
 */
export function normalizePhoneNumber(phone) {
  if (!phone) return '';
  let clean = String(phone).replace(/\D/g, '');
  if (clean.length === 11 && clean.startsWith('0')) {
    clean = clean.substring(1);
  }
  if (clean.length === 10) {
    clean = '91' + clean;
  }
  return clean;
}

/**
 * Check if a phone number is authorized for Staff OTP login
 */
export function isAuthorizedStaffPhone(phone) {
  if (!phone) return false;
  const clean = String(phone).replace(/\D/g, '').slice(-10);
  if (!clean || clean.length !== 10) return false;
  const list = env?.STAFF_PHONE_WHITELIST || [];
  return list.includes(clean);
}

export const SUPER_ADMIN_PHONE = '8320594829';
export const SUPER_ADMIN_PHONES = ['8320594829'];

export const SUPER_ADMIN_EMAILS = [
  'shingala.jaynesh@gmail.com',
  'ekdujekeliyeprogram@gmail.com',
  'programekdujekeliye@gmail.com',
  'privacy.ekdujekeliye@gmail.com'
];

/**
 * Check if a phone number is an authoritative Super Admin phone (strictly 8320594829)
 */
export function isSuperAdminPhone(phone) {
  if (!phone) return false;
  const clean = String(phone).replace(/\D/g, '').slice(-10);
  return clean === SUPER_ADMIN_PHONE;
}

/**
 * Check if an email address is an authoritative Super Admin email
 */
export function isSuperAdminEmail(email) {
  if (!email) return false;
  const clean = String(email).trim().toLowerCase();
  return SUPER_ADMIN_EMAILS.includes(clean);
}

/**
 * Check if a phone number is authorized for Admin OTP login
 */
export function isAuthorizedAdminPhone(phone) {
  if (!phone) return false;
  const clean = String(phone).replace(/\D/g, '').slice(-10);
  if (!clean || clean.length !== 10) return false;
  if (clean === SUPER_ADMIN_PHONE) return true;
  const list = env?.ADMIN_PHONE_WHITELIST || [];
  return list.includes(clean);
}

export const META_GRAPH_API_VERSION = process.env.META_GRAPH_API_VERSION || 'v26.0';

/**
 * Central Meta Graph API URL constructor
 */
export function getMetaGraphApiUrl(path = '') {
  const cleanPath = path.startsWith('/') ? path.substring(1) : path;
  return `https://graph.facebook.com/${META_GRAPH_API_VERSION}/${cleanPath}`;
}

function readOptionalEnv(name) {
  return process.env[name] || '';
}

function requireEnvWhen(condition, name, reason) {
  const value = readOptionalEnv(name);
  if (condition && !value) {
    throw new Error(`[CONFIGURATION ERROR] ${name} is required when ${reason}. Configure it in the environment; no secret fallback is allowed.`);
  }
  return value;
}

const ADMIN_PASSWORD = readOptionalEnv('ADMIN_PASSWORD') || '';
const SUPER_ADMIN_PASSWORD = readOptionalEnv('SUPER_ADMIN_PASSWORD') || '';
const STAFF_PASSWORD = readOptionalEnv('STAFF_PASSWORD') || '';
const STAFF_SESSION_SECRET = process.env.STAFF_SESSION_SECRET || 'edkl_staff_session_ultra_secret_key_2026_xyz';
const WHATSAPP_SEND_ENABLED = process.env.WHATSAPP_SEND_ENABLED !== 'false';
const WHATSAPP_ACCESS_TOKEN = requireEnvWhen(WHATSAPP_SEND_ENABLED, 'WHATSAPP_ACCESS_TOKEN', 'WHATSAPP_SEND_ENABLED is true');
const WHATSAPP_PHONE_NUMBER_ID = requireEnvWhen(WHATSAPP_SEND_ENABLED, 'WHATSAPP_PHONE_NUMBER_ID', 'WHATSAPP_SEND_ENABLED is true');
const WHATSAPP_WEBHOOK_VERIFY_TOKEN = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || 'edkl_meta_webhook_verify_token_2026';
const RAZORPAY_KEY_SECRET = requireEnvWhen(Boolean(razorpayKeyId), 'RAZORPAY_KEY_SECRET', 'RAZORPAY_KEY_ID is configured');

export const env = {
  APP_ENV,
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: process.env.PORT || 5001,
  PUBLIC_APP_URL: process.env.PUBLIC_APP_URL || (APP_ENV === 'production' ? 'https://www.ekdujekeliye.in' : 'http://localhost:3000'),
  BACKEND_URL: process.env.BACKEND_URL || (APP_ENV === 'production' ? 'https://api.ekdujekeliye.in' : 'http://localhost:5001'),

  // Database
  MONGO_URI: resolvedMongoUri,
  PROD_MONGO_URI: readOptionalEnv('PROD_MONGO_URI'),
  DATABASE_NAME: databaseName,
  DATABASE_ENV: databaseName.includes('test') ? 'TEST' : (databaseName.includes('staging') ? 'STAGING' : 'PRODUCTION'),

  // Passwords & Authorized Phone Access
  ADMIN_PASSWORD,
  SUPER_ADMIN_PASSWORD,
  STAFF_PASSWORD,
  STAFF_SESSION_SECRET,
  SUPER_ADMIN_PHONE: '8320594829',
  STAFF_PHONE_WHITELIST: process.env.STAFF_PHONE_WHITELIST
    ? process.env.STAFF_PHONE_WHITELIST.split(',').map(s => s.replace(/\D/g, '').slice(-10)).filter(Boolean)
    : (APP_ENV === 'production' ? [] : ['8320594829', '9924904555']),
  ADMIN_PHONE_WHITELIST: process.env.ADMIN_PHONE_WHITELIST
    ? process.env.ADMIN_PHONE_WHITELIST.split(',').map(s => s.replace(/\D/g, '').slice(-10)).filter(Boolean)
    : (APP_ENV === 'production' ? [] : ['8320594829', '9924904555']),

  // Cloudinary
  CLOUDINARY_ENV: process.env.CLOUDINARY_ENV || (APP_ENV === 'production' ? 'production' : 'test'),
  CLOUDINARY_FOLDER_PREFIX: (process.env.CLOUDINARY_ENV || (APP_ENV === 'production' ? 'production' : 'test')) === 'test' ? 'edkl-test/' : '',
  CLOUDINARY_CLOUD_NAME: readOptionalEnv('CLOUDINARY_CLOUD_NAME'),
  CLOUDINARY_API_KEY: readOptionalEnv('CLOUDINARY_API_KEY'),
  CLOUDINARY_API_SECRET: readOptionalEnv('CLOUDINARY_API_SECRET'),
  CLOUDINARY_CLEANUP_ENABLED: false,

  // Google Drive
  DRIVE_ENV: process.env.DRIVE_ENV || (APP_ENV === 'production' ? 'production' : 'test'),
  DRIVE_ROOT_FOLDER_NAME: (process.env.DRIVE_ENV || (APP_ENV === 'production' ? 'production' : 'test')) === 'test' ? 'Ek Duje Ke Liye TEST' : 'Ek Duje Ke Liye',

  // Razorpay
  RAZORPAY_MODE,
  RAZORPAY_KEY_ID: razorpayKeyId,
  RAZORPAY_KEY_SECRET,
  RAZORPAY_WEBHOOK_SECRET: readOptionalEnv('RAZORPAY_WEBHOOK_SECRET'),

  // Dedicated 25 Oct Mega Seminar Configurations
  OCT25_DB_NAME: readOptionalEnv('OCT25_DB_NAME'),
  OCT25_RAZORPAY_KEY_ID: readOptionalEnv('OCT25_RAZORPAY_KEY_ID'),
  OCT25_RAZORPAY_KEY_SECRET: readOptionalEnv('OCT25_RAZORPAY_KEY_SECRET'),
  OCT25_RAZORPAY_WEBHOOK_SECRET: readOptionalEnv('OCT25_RAZORPAY_WEBHOOK_SECRET'),

  // PhonePe Dynamic UPI QR Gateway (TrueUPI prod.trueupi.me)
  PHONEPE_ENABLED: process.env.PHONEPE_ENABLED !== 'false',

  // Clerk Authentication
  CLERK_PUBLISHABLE_KEY: readOptionalEnv('NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY') || readOptionalEnv('CLERK_PUBLISHABLE_KEY') || '',
  CLERK_SECRET_KEY: readOptionalEnv('CLERK_SECRET_KEY') || '',
  PHONEPE_BASE_URL: (readOptionalEnv('PHONEPE_BASE_URL') || 'https://prod.trueupi.me').replace(/\/+$/, ''),
  PHONEPE_API_KEY: readOptionalEnv('PHONEPE_API_KEY') || 'cmuca482w0001nsmkilt7tpiu',
  PHONEPE_PHONE: readOptionalEnv('PHONEPE_PHONE') || '9924904555',
  PHONEPE_MERCHANT_ID: readOptionalEnv('PHONEPE_MERCHANT_ID') || 'M23S03VHZSCXE',
  PHONEPE_GROUP_ID: readOptionalEnv('PHONEPE_GROUP_ID') || '19148660',
  PHONEPE_STORE_ID: readOptionalEnv('PHONEPE_STORE_ID') || 'MS2601291440429724675776',
  PHONEPE_VPA: readOptionalEnv('PHONEPE_VPA') || 'Q240427916@ybl',
  PHONEPE_MERCHANT_NAME: readOptionalEnv('PHONEPE_MERCHANT_NAME') || 'SEVEN HEAVEN SUPER MART',
  PHONEPE_WEBHOOK_SECRET: readOptionalEnv('PHONEPE_WEBHOOK_SECRET'),

  // Meta WhatsApp Cloud API
  META_GRAPH_API_VERSION,
  WHATSAPP_MODE: (process.env.WHATSAPP_MODE || (APP_ENV === 'production' ? 'production' : 'test')).toLowerCase(),
  WHATSAPP_SEND_ENABLED,
  WHATSAPP_TEST_RECIPIENTS: (process.env.WHATSAPP_TEST_RECIPIENTS || '918320594829')
    .split(',')
    .map(s => normalizePhoneNumber(s.trim()))
    .filter(Boolean),
  WHATSAPP_PHONE_NUMBER_ID,
  WHATSAPP_WABA_ID: readOptionalEnv('WHATSAPP_WABA_ID'),
  WHATSAPP_ACCESS_TOKEN,
  WHATSAPP_WEBHOOK_VERIFY_TOKEN,
  WHATSAPP_BATCH_SIZE: Number(process.env.WHATSAPP_BATCH_SIZE) || 25,
  WHATSAPP_BATCH_DELAY_MS: Number(process.env.WHATSAPP_BATCH_DELAY_MS) || 200,
  PAYMENT_COMMUNICATION_MODE: (process.env.PAYMENT_COMMUNICATION_MODE || 'COMBINED').toUpperCase(),

  // Worker Security Secrets
  CRON_SECRET: readOptionalEnv('CRON_SECRET'),
  ARCHIVE_WORKER_SECRET: readOptionalEnv('ARCHIVE_WORKER_SECRET'),
  BACKUP_WORKER_SECRET: readOptionalEnv('BACKUP_WORKER_SECRET'),
  GOOGLE_MEDIA_VIEW_SECRET: readOptionalEnv('GOOGLE_MEDIA_VIEW_SECRET'),
  APPS_SCRIPT_VIEWER_URL: readOptionalEnv('APPS_SCRIPT_VIEWER_URL'),
  ALLOW_MOCK_ARCHIVE_VERIFICATION: false,
  ENABLE_BACKEND_BACKUP_CRON: false,

  // Cloudflare R2 (S3-Compatible)
  CLOUDFLARE_ACCOUNT_ID: readOptionalEnv('CLOUDFLARE_ACCOUNT_ID') || readOptionalEnv('R2_ACCOUNT_ID'),
  CLOUDFLARE_API_TOKEN: readOptionalEnv('CLOUDFLARE_API_TOKEN') || readOptionalEnv('R2_API_TOKEN'),
  R2_API_TOKEN: readOptionalEnv('R2_API_TOKEN') || readOptionalEnv('CLOUDFLARE_API_TOKEN'),
  R2_ACCOUNT_ID: readOptionalEnv('R2_ACCOUNT_ID') || readOptionalEnv('CLOUDFLARE_ACCOUNT_ID'),
  R2_ACCESS_KEY_ID: readOptionalEnv('R2_ACCESS_KEY_ID'),
  R2_SECRET_ACCESS_KEY: readOptionalEnv('R2_SECRET_ACCESS_KEY'),
  R2_ENDPOINT: readOptionalEnv('R2_ENDPOINT') || (readOptionalEnv('R2_ACCOUNT_ID') || readOptionalEnv('CLOUDFLARE_ACCOUNT_ID') ? `https://${readOptionalEnv('R2_ACCOUNT_ID') || readOptionalEnv('CLOUDFLARE_ACCOUNT_ID')}.r2.cloudflarestorage.com` : ''),
  R2_PUBLIC_BUCKET: readOptionalEnv('R2_PUBLIC_BUCKET') || 'edkl-public-media',
  R2_PRIVATE_BUCKET: readOptionalEnv('R2_PRIVATE_BUCKET') || 'edkl-private-media',
  R2_PUBLIC_BASE_URL: readOptionalEnv('R2_PUBLIC_BASE_URL') || 'https://pub-b443f0b5d5cd4f0e854c148656b56760.r2.dev',
  R2_ENABLED: Boolean(readOptionalEnv('R2_ACCESS_KEY_ID') && readOptionalEnv('R2_SECRET_ACCESS_KEY')),

  // Authoritative Media Tier Settings
  MEDIA_WRITE_PROVIDER: (process.env.MEDIA_WRITE_PROVIDER || 'r2').toLowerCase(),
  LEGACY_CLOUDINARY_READ_FALLBACK: process.env.LEGACY_CLOUDINARY_READ_FALLBACK !== 'false',
  HISTORICAL_MEDIA_PROVIDER: (process.env.HISTORICAL_MEDIA_PROVIDER || 'drive').toLowerCase(),

  ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map(s => s.trim())
    : (APP_ENV === 'production' ? ['https://ekdujekeliye.in', 'https://www.ekdujekeliye.in'] : ['*'])
};

// Fail-Fast: If MEDIA_WRITE_PROVIDER is R2, ensure all required R2 credentials are present
if (env.MEDIA_WRITE_PROVIDER === 'r2') {
  if (!env.R2_ACCESS_KEY_ID || !env.R2_SECRET_ACCESS_KEY || !env.R2_ENDPOINT) {
    throw new Error('[CONFIGURATION ERROR] MEDIA_WRITE_PROVIDER is set to "r2" but R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, or R2_ENDPOINT is missing. Backend startup failed.');
  }
}

// System Configuration Readiness Verification
const configValidation = validateSystemConfiguration(env, { isProduction: env.APP_ENV === 'production' });
if (!configValidation.valid) {
  throw new Error(`[CRITICAL CONFIGURATION ERROR] ${configValidation.errors.join('; ')}`);
}
if (configValidation.warnings.length > 0) {
  configValidation.warnings.forEach(w => console.warn(`[Startup Config Warning] ${w}`));
}

console.log('====================================================');
console.log(`[Startup] APP_ENV: ${env.APP_ENV}`);
console.log(`[Startup] DATABASE ENVIRONMENT: ${env.DATABASE_ENV} (${env.DATABASE_NAME})`);
console.log(`[Startup] RAZORPAY MODE: ${env.RAZORPAY_MODE.toUpperCase()}`);
console.log(`[Startup] WHATSAPP MODE: ${env.WHATSAPP_MODE.toUpperCase()} (API: ${env.META_GRAPH_API_VERSION})`);
console.log(`[Startup] WHATSAPP TOKEN: ${env.WHATSAPP_ACCESS_TOKEN ? 'CONFIGURED' : 'MISSING'}`);
console.log(`[Startup] WHATSAPP PHONE ID: ${env.WHATSAPP_PHONE_NUMBER_ID ? 'CONFIGURED' : 'MISSING'}`);
console.log(`[Startup] CLOUDINARY ENV: ${env.CLOUDINARY_ENV.toUpperCase()} (Prefix: "${env.CLOUDINARY_FOLDER_PREFIX}")`);
console.log(`[Startup] DRIVE ENV: ${env.DRIVE_ENV.toUpperCase()} (Root: "${env.DRIVE_ROOT_FOLDER_NAME}")`);
console.log(`[Startup] MEDIA WRITE PROVIDER: ${env.MEDIA_WRITE_PROVIDER.toUpperCase()} (Cloudinary new writes: BLOCKED)`);
console.log(`[Startup] CLOUDINARY READ FALLBACK: ${env.LEGACY_CLOUDINARY_READ_FALLBACK ? 'ENABLED' : 'DISABLED'}`);
console.log(`[Startup] CLOUDFLARE R2: ${env.R2_ENABLED ? 'CONFIGURED' : 'MISSING'} (Public: "${env.R2_PUBLIC_BUCKET}", Private: "${env.R2_PRIVATE_BUCKET}")`);
console.log('====================================================');
