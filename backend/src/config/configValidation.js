/**
 * Validates production configuration and enforces fail-closed rules.
 * 
 * @param {Object} config - Configuration object
 * @param {Object} [options]
 * @param {boolean} [options.isProduction=false] - Whether to enforce production-strict gates
 * @returns {{ valid: boolean, errors: string[], warnings: string[] }}
 */
export function validateSystemConfiguration(config, { isProduction = false } = {}) {
  const errors = [];
  const warnings = [];

  // 1. Database validation
  if (!config.MONGO_URI) {
    errors.push('MONGO_URI is required.');
  }

  if (isProduction) {
    const dbEnv = String(config.DATABASE_ENV || '').toLowerCase();
    if (dbEnv !== 'production') {
      errors.push(`Production requires DATABASE_ENV=production, received '${config.DATABASE_ENV}'.`);
    }
    const dbName = String(config.DATABASE_NAME || '').toLowerCase();
    if (dbName.includes('test') || dbName.includes('dev')) {
      errors.push(`Production cannot connect to test/dev database '${config.DATABASE_NAME}'.`);
    }
  }

  // 2. Razorpay Key-Pair Completeness
  const hasKeyId = Boolean(config.RAZORPAY_KEY_ID);
  const hasKeySecret = Boolean(config.RAZORPAY_KEY_SECRET);

  if (hasKeyId !== hasKeySecret) {
    errors.push('Partial Razorpay configuration: both RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET must be provided together.');
  }

  if (hasKeyId) {
    const isTestKey = config.RAZORPAY_KEY_ID.startsWith('rzp_test_');
    const isLiveKey = config.RAZORPAY_KEY_ID.startsWith('rzp_live_');
    if (isProduction && !isLiveKey) {
      errors.push('Production environment requires live Razorpay key (rzp_live_*).');
    }
    if (!isProduction && isLiveKey && config.APP_ENV !== 'production') {
      errors.push('Non-production environment cannot use live Razorpay key.');
    }
  }

  if (isProduction && hasKeyId && !config.RAZORPAY_WEBHOOK_SECRET) {
    errors.push('Production requires RAZORPAY_WEBHOOK_SECRET when payments are enabled. Payment webhooks cannot fail open.');
  }

  if (isProduction && Boolean(config.OCT25_RAZORPAY_KEY_ID) && !config.OCT25_RAZORPAY_WEBHOOK_SECRET) {
    errors.push('Production requires OCT25_RAZORPAY_WEBHOOK_SECRET when dedicated October payments are enabled. Payment webhooks cannot fail open.');
  }

  // 3. Allowed Origins & CORS
  if (isProduction) {
    if (!config.ALLOWED_ORIGINS || config.ALLOWED_ORIGINS.includes('*')) {
      errors.push('Production CORS cannot use wildcard origin (*). Exact origins required.');
    }
  }

  // 4. Session & Authentication Secrets
  if (!config.ADMIN_PASSWORD) {
    errors.push('ADMIN_PASSWORD is required for administrative endpoints.');
  }
  if (!config.SUPER_ADMIN_PASSWORD) {
    errors.push('SUPER_ADMIN_PASSWORD is required for super-admin endpoints.');
  }
  if (config.ADMIN_PASSWORD && config.SUPER_ADMIN_PASSWORD && config.ADMIN_PASSWORD === config.SUPER_ADMIN_PASSWORD) {
    warnings.push('ADMIN_PASSWORD and SUPER_ADMIN_PASSWORD should not be identical.');
  }

  // 5. WhatsApp Provider Completeness
  if (config.WHATSAPP_SEND_ENABLED) {
    if (!config.WHATSAPP_ACCESS_TOKEN || !config.WHATSAPP_PHONE_NUMBER_ID) {
      errors.push('Partial WhatsApp configuration: WHATSAPP_SEND_ENABLED is true but WHATSAPP_ACCESS_TOKEN or WHATSAPP_PHONE_NUMBER_ID is missing.');
    }
  }

  // 6. R2 Storage Validation
  if (config.MEDIA_WRITE_PROVIDER === 'r2') {
    if (!config.R2_ACCESS_KEY_ID || !config.R2_SECRET_ACCESS_KEY || !config.R2_ENDPOINT) {
      errors.push('Partial R2 configuration: R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_ENDPOINT are all required when MEDIA_WRITE_PROVIDER is "r2".');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}
