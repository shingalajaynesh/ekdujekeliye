import mongoose from 'mongoose';
import { Setting } from '../models/Setting.js';
import {
  FEATURE_CATALOG,
  LOGIN_METHOD_CATALOG,
  buildDefaultFeaturesForRole,
  resolveEffectiveFeatures,
  evaluateAccessWindow
} from '../config/featureRegistry.js';

const CACHE_TTL_MS = 10 * 1000;
let cachedConfig = null;
let cacheExpiresAt = 0;

export function invalidateFeatureConfigCache() {
  cachedConfig = null;
  cacheExpiresAt = 0;
}

/**
 * Load global production feature flags and custom role templates from MongoDB Setting.
 */
export async function getDynamicFeatureConfig({ forceRefresh = false } = {}) {
  const now = Date.now();
  if (!forceRefresh && cachedConfig && now < cacheExpiresAt) {
    return cachedConfig;
  }

  if (mongoose.connection.readyState !== 1) {
    return {
      globalFeatureFlags: {},
      roleFeatureTemplates: {},
      customFeatureDefinitions: []
    };
  }

  try {
    const doc = await Setting.findOne({ key: 'global' })
      .select('globalFeatureFlags roleFeatureTemplates customFeatureDefinitions')
      .lean();

    cachedConfig = {
      globalFeatureFlags: (doc?.globalFeatureFlags && typeof doc.globalFeatureFlags === 'object') ? doc.globalFeatureFlags : {},
      roleFeatureTemplates: (doc?.roleFeatureTemplates && typeof doc.roleFeatureTemplates === 'object') ? doc.roleFeatureTemplates : {},
      customFeatureDefinitions: Array.isArray(doc?.customFeatureDefinitions) ? doc.customFeatureDefinitions : []
    };
    cacheExpiresAt = now + CACHE_TTL_MS;
    return cachedConfig;
  } catch {
    return {
      globalFeatureFlags: {},
      roleFeatureTemplates: {},
      customFeatureDefinitions: []
    };
  }
}

/**
 * Persist global production feature flags or role templates in MongoDB Setting.
 */
export async function updateDynamicFeatureConfig({ globalFeatureFlags, roleFeatureTemplates, customFeatureDefinitions }) {
  const updateFields = {};
  if (globalFeatureFlags && typeof globalFeatureFlags === 'object') {
    const normalized = {};
    for (const [k, v] of Object.entries(globalFeatureFlags)) {
      if (v !== undefined && v !== null) {
        normalized[String(k).trim()] = Boolean(v);
      }
    }
    updateFields.globalFeatureFlags = normalized;
  }
  if (roleFeatureTemplates && typeof roleFeatureTemplates === 'object') {
    updateFields.roleFeatureTemplates = roleFeatureTemplates;
  }
  if (Array.isArray(customFeatureDefinitions)) {
    updateFields.customFeatureDefinitions = customFeatureDefinitions;
  }

  const doc = await Setting.findOneAndUpdate(
    { key: 'global' },
    { $set: updateFields },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  ).lean();

  invalidateFeatureConfigCache();

  return {
    globalFeatureFlags: doc?.globalFeatureFlags || {},
    roleFeatureTemplates: doc?.roleFeatureTemplates || {},
    customFeatureDefinitions: doc?.customFeatureDefinitions || []
  };
}

/**
 * Merge built-in FEATURE_CATALOG with any dynamic custom features added in production.
 */
export async function getCombinedFeatureCatalog() {
  const config = await getDynamicFeatureConfig();
  const custom = (config.customFeatureDefinitions || []).filter((d) => d && d.key && d.label);
  const builtInKeys = new Set(FEATURE_CATALOG.map((f) => f.key));
  const merged = [
    ...FEATURE_CATALOG,
    ...custom.filter((c) => !builtInKeys.has(c.key)).map((c) => ({
      key: String(c.key).trim(),
      label: String(c.label).trim(),
      gujaratiLabel: c.gujaratiLabel || '',
      category: c.category || 'Custom Production',
      kind: c.kind === 'action' ? 'action' : 'module',
      icon: c.icon || 'SparklesIcon',
      description: c.description || 'Dynamic production feature switch.',
      defaultByRole: {
        STAFF: Boolean(c.defaultByRole?.STAFF),
        EVENT_ADMIN: Boolean(c.defaultByRole?.EVENT_ADMIN),
        SUPER_ADMIN: true
      },
      legacyUndefinedDefault: {
        STAFF: Boolean(c.defaultByRole?.STAFF),
        EVENT_ADMIN: Boolean(c.defaultByRole?.EVENT_ADMIN),
        SUPER_ADMIN: true
      },
      sensitive: Boolean(c.sensitive),
      isCustom: true
    }))
  ];
  return {
    catalog: merged,
    loginMethods: LOGIN_METHOD_CATALOG,
    ...config
  };
}

/**
 * Resolve complete user access snapshot (effective features, active timers, timing status).
 */
export async function resolveUserAccessSnapshot(userDoc, now = new Date()) {
  const { globalFeatureFlags, roleFeatureTemplates } = await getDynamicFeatureConfig();
  const role = userDoc?.role || 'STAFF';
  const { effectiveFeatures, activeTempFeatures } = resolveEffectiveFeatures({
    role,
    userFeatures: userDoc?.features || {},
    featureExpiries: userDoc?.featureExpiries || {},
    globalFeatureFlags,
    roleTemplates: roleFeatureTemplates,
    now
  });
  const windowStatus = evaluateAccessWindow(userDoc, now);
  return {
    effectiveFeatures,
    activeTempFeatures,
    globalFeatureFlags,
    roleFeatureTemplates,
    windowStatus,
    buildDefaultFeaturesForRole
  };
}
