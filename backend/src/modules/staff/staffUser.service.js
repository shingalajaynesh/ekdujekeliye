import crypto from 'crypto';
import mongoose from 'mongoose';
import { StaffUser } from '../../models/StaffUser.js';
import { isSuperAdminPhone, isSuperAdminEmail } from '../../config/env.js';
import {
  DEFAULT_LOGIN_METHODS,
  LOGIN_METHOD_CATALOG,
  buildDefaultFeaturesForRole,
  sanitizeFeaturesMap
} from '../../config/featureRegistry.js';
import {
  getCombinedFeatureCatalog,
  getDynamicFeatureConfig,
  resolveUserAccessSnapshot
} from '../../services/featureConfig.service.js';

export function normalizePhone(rawPhone) {
  if (!rawPhone) return '';
  const digits = String(rawPhone).replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 10) return digits;
  return digits.slice(-10);
}

export function hashPin(pin) {
  if (!pin || typeof pin !== 'string') return null;
  return crypto.createHash('sha256').update(`edkl_pin_salt:${pin.trim()}`).digest('hex');
}

function normalizeLoginMethods(rawMethods = {}, existing = DEFAULT_LOGIN_METHODS) {
  const base = { ...DEFAULT_LOGIN_METHODS, ...(existing || {}) };
  if (!rawMethods || typeof rawMethods !== 'object') return base;
  for (const m of LOGIN_METHOD_CATALOG) {
    if (m.key in rawMethods && rawMethods[m.key] !== undefined) {
      base[m.key] = Boolean(rawMethods[m.key]);
    }
  }
  return base;
}

function normalizeAccessSchedule({ accessMode, accessStartsAt, accessExpiresAt, accessExpiryNote } = {}, current = {}) {
  const mode = accessMode === 'TEMPORARY' ? 'TEMPORARY' : (accessMode === 'PERMANENT' ? 'PERMANENT' : (current.accessMode || 'PERMANENT'));
  if (mode === 'PERMANENT') {
    return {
      accessMode: 'PERMANENT',
      accessStartsAt: null,
      accessExpiresAt: null,
      accessExpiryNote: ''
    };
  }

  const parsedStart = accessStartsAt ? new Date(accessStartsAt) : (accessStartsAt === null ? null : current.accessStartsAt || null);
  const parsedEnd = accessExpiresAt ? new Date(accessExpiresAt) : (accessExpiresAt === null ? null : current.accessExpiresAt || null);

  if (parsedStart && Number.isNaN(parsedStart.getTime())) {
    throw new Error('Invalid access start date/time.');
  }
  if (parsedEnd && Number.isNaN(parsedEnd.getTime())) {
    throw new Error('Invalid access expiry date/time.');
  }
  if (!parsedEnd) {
    throw new Error('Temporary access requires an expiration date and time.');
  }
  if (parsedStart && parsedEnd && parsedEnd.getTime() <= parsedStart.getTime()) {
    throw new Error('Access expiry time must be after start time.');
  }

  return {
    accessMode: 'TEMPORARY',
    accessStartsAt: parsedStart,
    accessExpiresAt: parsedEnd,
    accessExpiryNote: typeof accessExpiryNote === 'string' ? accessExpiryNote.trim().slice(0, 300) : (current.accessExpiryNote || '')
  };
}

function normalizeEventAssignment(assignedEvents, eventAccessMode, currentUser = null) {
  const arr = Array.isArray(assignedEvents)
    ? Array.from(new Set(assignedEvents.map((e) => String(e).trim()).filter(Boolean)))
    : (currentUser?.assignedEvents || []);

  let mode = eventAccessMode;
  if (!mode) {
    if (arr.includes('all')) {
      mode = 'ALL';
    } else if (arr.length > 0) {
      mode = 'SELECTED';
    } else {
      mode = currentUser?.eventAccessMode || 'ALL';
    }
  }

  if (mode === 'ALL') {
    return { eventAccessMode: 'ALL', assignedEvents: ['all'] };
  }
  return {
    eventAccessMode: 'SELECTED',
    assignedEvents: arr.filter((id) => id !== 'all')
  };
}

function isMasterSuperAdminDoc(user) {
  if (!user) return false;
  return Boolean(
    user.role === 'SUPER_ADMIN' ||
    isSuperAdminPhone(user.phone) ||
    isSuperAdminEmail(user.email)
  );
}

async function formatStaffUserForResponse(u, now = new Date()) {
  const isMasterSuper = isMasterSuperAdminDoc(u);
  const snapshot = await resolveUserAccessSnapshot(
    isMasterSuper ? { ...u, role: 'SUPER_ADMIN', status: 'ACTIVE', accessMode: 'PERMANENT' } : u,
    now
  );
  const rawAssigned = isMasterSuper
    ? ['all']
    : (Array.isArray(u.assignedEvents) ? u.assignedEvents : []);
  const inferredEventMode = isMasterSuper
    ? 'ALL'
    : (u.eventAccessMode || (rawAssigned.length > 0 && !rawAssigned.includes('all') ? 'SELECTED' : 'ALL'));

  return {
    ...u,
    id: String(u._id),
    role: isMasterSuper ? 'SUPER_ADMIN' : u.role,
    status: isMasterSuper ? 'ACTIVE' : u.status,
    eventAccessMode: inferredEventMode,
    assignedEvents: rawAssigned,
    features: isMasterSuper ? snapshot.effectiveFeatures : (u.features || {}),
    effectiveFeatures: snapshot.effectiveFeatures,
    activeTempFeatures: isMasterSuper ? {} : snapshot.activeTempFeatures,
    featureExpiries: isMasterSuper ? {} : (u.featureExpiries || {}),
    accessMode: isMasterSuper ? 'PERMANENT' : (u.accessMode || 'PERMANENT'),
    accessStartsAt: isMasterSuper ? null : (u.accessStartsAt || null),
    accessExpiresAt: isMasterSuper ? null : (u.accessExpiresAt || null),
    accessExpiryNote: isMasterSuper ? '' : (u.accessExpiryNote || ''),
    windowStatus: snapshot.windowStatus,
    allowedLoginMethods: isMasterSuper ? { ...DEFAULT_LOGIN_METHODS } : normalizeLoginMethods(u.allowedLoginMethods),
    tokenVersion: u.tokenVersion || 1,
    hasQuickPin: Boolean(u.quickPinHash),
    passkeyCount: (u.passkeyCredentials || []).length
  };
}

/**
 * List all staff and admin accounts for Super Admin management
 */
export async function listStaffUsers() {
  const now = new Date();
  const users = await StaffUser.find({})
    .select('-quickPinHash -passkeyCredentials.publicKey -currentChallenge')
    .sort({ role: -1, createdAt: -1 })
    .lean();

  const formatted = await Promise.all(users.map((u) => formatStaffUserForResponse(u, now)));
  return formatted;
}

/**
 * Create a new Staff or Admin user
 */
export async function createStaffUser({
  name,
  phone,
  email = '',
  role = 'STAFF',
  eventAccessMode,
  assignedEvents = [],
  features = {},
  featureExpiries = {},
  accessMode = 'PERMANENT',
  accessStartsAt = null,
  accessExpiresAt = null,
  accessExpiryNote = '',
  allowedLoginMethods = {},
  notes = '',
  createdBy = 'SUPER_ADMIN'
}) {
  const cleanPhone = normalizePhone(phone);
  if (!cleanPhone || cleanPhone.length !== 10 || !/^[6-9]\d{9}$/.test(cleanPhone)) {
    throw new Error('A valid 10-digit Indian mobile number is required.');
  }
  if (!name || typeof name !== 'string' || !name.trim()) {
    throw new Error('Staff/Admin name is required.');
  }

  const cleanEmail = String(email || '').trim().toLowerCase();
  if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }

  const existing = await StaffUser.findOne({ phone: cleanPhone });
  if (existing) {
    throw new Error(`A staff user with phone number +91 ${cleanPhone} already exists.`);
  }
  if (cleanEmail) {
    const emailDup = await StaffUser.findOne({ email: cleanEmail });
    if (emailDup) {
      throw new Error(`A team user with email "${cleanEmail}" already exists.`);
    }
  }

  const effectiveRole = (role === 'SUPER_ADMIN' && isSuperAdminPhone(cleanPhone))
    ? 'SUPER_ADMIN'
    : (role === 'SUPER_ADMIN' ? 'EVENT_ADMIN' : (['STAFF', 'EVENT_ADMIN'].includes(role) ? role : 'STAFF'));

  const dynamicCfg = await getDynamicFeatureConfig();
  const extraKeys = [
    ...Object.keys(dynamicCfg.globalFeatureFlags || {}),
    ...(dynamicCfg.customFeatureDefinitions || []).map((c) => c?.key).filter(Boolean)
  ];

  const baseFeatures = buildDefaultFeaturesForRole(effectiveRole, dynamicCfg.roleFeatureTemplates);
  const mergedFeatures = {
    ...baseFeatures,
    ...sanitizeFeaturesMap(features, extraKeys)
  };

  const normalizedSchedule = normalizeAccessSchedule({ accessMode, accessStartsAt, accessExpiresAt, accessExpiryNote });
  const normalizedEvents = normalizeEventAssignment(assignedEvents, eventAccessMode);
  const normalizedLogin = normalizeLoginMethods(allowedLoginMethods);

  const cleanExpiries = {};
  if (featureExpiries && typeof featureExpiries === 'object') {
    for (const [k, v] of Object.entries(featureExpiries)) {
      if (v) {
        const dt = new Date(v);
        if (!Number.isNaN(dt.getTime())) cleanExpiries[k] = dt.toISOString();
      }
    }
  }

  const user = await StaffUser.create({
    name: name.trim(),
    phone: cleanPhone,
    email: cleanEmail,
    role: effectiveRole,
    status: 'ACTIVE',
    eventAccessMode: normalizedEvents.eventAccessMode,
    assignedEvents: normalizedEvents.assignedEvents,
    features: mergedFeatures,
    featureExpiries: cleanExpiries,
    ...normalizedSchedule,
    allowedLoginMethods: normalizedLogin,
    tokenVersion: 1,
    notes: String(notes || '').trim(),
    createdBy,
    updatedBy: createdBy
  });

  const obj = user.toObject();
  return formatStaffUserForResponse(obj);
}

/**
 * Edit an existing Staff or Admin user completely (profile, role, login policy, events, features, timing).
 */
export async function updateStaffUser(userId, payload = {}, updatedBy = 'SUPER_ADMIN') {
  if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
    throw new Error('Invalid staff user ID.');
  }

  const user = await StaffUser.findById(userId);
  if (!user) throw new Error('Staff user not found.');

  const beforeSnapshot = {
    name: user.name,
    phone: user.phone,
    email: user.email,
    role: user.role,
    status: user.status,
    eventAccessMode: user.eventAccessMode,
    assignedEvents: [...(user.assignedEvents || [])],
    accessMode: user.accessMode,
    accessStartsAt: user.accessStartsAt,
    accessExpiresAt: user.accessExpiresAt,
    allowedLoginMethods: { ...(user.allowedLoginMethods?.toObject ? user.allowedLoginMethods.toObject() : user.allowedLoginMethods) }
  };

  const isTargetMasterSuper = isMasterSuperAdminDoc(user);
  let shouldBumpTokenVersion = false;

  if (payload.name !== undefined) {
    const cleanName = String(payload.name || '').trim();
    if (!cleanName) throw new Error('Name cannot be empty.');
    user.name = cleanName.slice(0, 100);
  }

  if (payload.phone !== undefined) {
    const cleanPhone = normalizePhone(payload.phone);
    if (!cleanPhone || cleanPhone.length !== 10 || !/^[6-9]\d{9}$/.test(cleanPhone)) {
      throw new Error('A valid 10-digit Indian mobile number is required.');
    }
    if (isTargetMasterSuper && cleanPhone !== user.phone) {
      throw new Error('Cannot alter authoritative Master Super Administrator phone number.');
    }
    if (cleanPhone !== user.phone) {
      const dup = await StaffUser.findOne({ phone: cleanPhone, _id: { $ne: user._id } });
      if (dup) throw new Error(`Phone +91 ${cleanPhone} is already assigned to ${dup.name}.`);
      user.phone = cleanPhone;
      shouldBumpTokenVersion = true;
    }
  }

  if (payload.email !== undefined) {
    const cleanEmail = String(payload.email || '').trim().toLowerCase();
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Please enter a valid email address.');
    }
    if (cleanEmail && cleanEmail !== user.email) {
      const emailDup = await StaffUser.findOne({ email: cleanEmail, _id: { $ne: user._id } });
      if (emailDup) throw new Error(`Email "${cleanEmail}" is already assigned to ${emailDup.name}.`);
    }
    if (cleanEmail !== (user.email || '')) {
      user.email = cleanEmail;
      shouldBumpTokenVersion = true;
    }
  }

  if (payload.role !== undefined && !isTargetMasterSuper) {
    const nextRole = ['STAFF', 'EVENT_ADMIN'].includes(payload.role) ? payload.role : user.role;
    if (nextRole !== user.role) {
      user.role = nextRole;
      shouldBumpTokenVersion = true;
    }
  }

  if (payload.status !== undefined && !isTargetMasterSuper) {
    if (!['ACTIVE', 'SUSPENDED'].includes(payload.status)) {
      throw new Error('Invalid status. Choose ACTIVE or SUSPENDED.');
    }
    if (payload.status !== user.status) {
      user.status = payload.status;
      if (payload.status === 'SUSPENDED') shouldBumpTokenVersion = true;
    }
  }

  if (payload.notes !== undefined) {
    user.notes = String(payload.notes || '').trim().slice(0, 500);
  }

  if (payload.assignedEvents !== undefined || payload.eventAccessMode !== undefined) {
    if (!isTargetMasterSuper) {
      const normalizedEvents = normalizeEventAssignment(payload.assignedEvents, payload.eventAccessMode, user);
      user.eventAccessMode = normalizedEvents.eventAccessMode;
      user.assignedEvents = normalizedEvents.assignedEvents;
    } else {
      user.eventAccessMode = 'ALL';
      user.assignedEvents = ['all'];
    }
  }

  if (payload.allowedLoginMethods !== undefined && !isTargetMasterSuper) {
    user.allowedLoginMethods = normalizeLoginMethods(payload.allowedLoginMethods, user.allowedLoginMethods);
  }

  if (payload.accessMode !== undefined || payload.accessStartsAt !== undefined || payload.accessExpiresAt !== undefined || payload.accessExpiryNote !== undefined) {
    if (!isTargetMasterSuper) {
      const schedule = normalizeAccessSchedule(payload, user);
      user.accessMode = schedule.accessMode;
      user.accessStartsAt = schedule.accessStartsAt;
      user.accessExpiresAt = schedule.accessExpiresAt;
      user.accessExpiryNote = schedule.accessExpiryNote;
    }
  }

  if (payload.features && typeof payload.features === 'object' && !isTargetMasterSuper) {
    const dynamicCfg = await getDynamicFeatureConfig();
    const extraKeys = [
      ...Object.keys(dynamicCfg.globalFeatureFlags || {}),
      ...(dynamicCfg.customFeatureDefinitions || []).map((c) => c?.key).filter(Boolean)
    ];
    const sanitized = sanitizeFeaturesMap(payload.features, extraKeys);
    user.features = { ...(user.features || {}), ...sanitized };
    user.markModified('features');
  }

  if (payload.featureExpiries && typeof payload.featureExpiries === 'object' && !isTargetMasterSuper) {
    const nextExpiries = { ...(user.featureExpiries || {}) };
    for (const [k, v] of Object.entries(payload.featureExpiries)) {
      if (!v) {
        delete nextExpiries[k];
      } else {
        const dt = new Date(v);
        if (!Number.isNaN(dt.getTime())) nextExpiries[k] = dt.toISOString();
      }
    }
    user.featureExpiries = nextExpiries;
    user.markModified('featureExpiries');
  }

  if (payload.resetQuickPin === true && !isTargetMasterSuper) {
    user.quickPinHash = null;
  }
  if (payload.clearPasskeys === true && !isTargetMasterSuper) {
    user.passkeyCredentials = [];
    user.currentChallenge = null;
    user.challengeExpiresAt = null;
  }
  if ((payload.revokeSessions === true || shouldBumpTokenVersion) && !isTargetMasterSuper) {
    user.tokenVersion = (user.tokenVersion || 1) + 1;
  }

  user.updatedBy = updatedBy;
  await user.save();

  const formatted = await formatStaffUserForResponse(user.toObject());
  return {
    success: true,
    user: formatted,
    before: beforeSnapshot,
    after: {
      name: formatted.name,
      phone: formatted.phone,
      email: formatted.email,
      role: formatted.role,
      status: formatted.status,
      eventAccessMode: formatted.eventAccessMode,
      assignedEvents: formatted.assignedEvents,
      accessMode: formatted.accessMode,
      accessStartsAt: formatted.accessStartsAt,
      accessExpiresAt: formatted.accessExpiresAt,
      allowedLoginMethods: formatted.allowedLoginMethods,
      tokenVersion: formatted.tokenVersion
    }
  };
}

/**
 * Update plug-and-play feature toggle switches (permanent or temporary timer) for a staff user
 */
export async function updateStaffFeatures(userId, payload = {}, updatedBy = 'SUPER_ADMIN') {
  if (!userId || typeof payload !== 'object') {
    throw new Error('Invalid user ID or features payload.');
  }

  const user = await StaffUser.findById(userId);
  if (!user) throw new Error('Staff user not found.');
  if (isMasterSuperAdminDoc(user)) {
    throw new Error('Strictly Locked: Features cannot be turned off on the Master Super Administrator account.');
  }

  const { catalog, globalFeatureFlags } = await getCombinedFeatureCatalog();
  const allowedKeys = new Set([
    ...catalog.map((c) => c.key),
    ...Object.keys(globalFeatureFlags || {})
  ]);

  const prevFeatures = { ...(user.features || {}) };
  const prevExpiries = { ...(user.featureExpiries || {}) };
  if (!user.features || typeof user.features !== 'object') user.features = {};
  if (!user.featureExpiries || typeof user.featureExpiries !== 'object') user.featureExpiries = {};

  // Mode A: Single temporary or permanent feature grant { featureKey, enabled, expiresInMinutes, expiresAt, clearExpiry }
  if (payload.featureKey && allowedKeys.has(payload.featureKey)) {
    const key = payload.featureKey;
    const enabled = Boolean(payload.enabled);

    if (enabled && (payload.expiresAt || payload.expiresInMinutes)) {
      const expDate = payload.expiresAt
        ? new Date(payload.expiresAt)
        : new Date(Date.now() + Number(payload.expiresInMinutes) * 60 * 1000);
      if (Number.isNaN(expDate.getTime())) {
        throw new Error('Invalid temporary feature expiry time.');
      }
      // Keep permanent underlying toggle OFF so access automatically reverts when timer expires
      user.features[key] = false;
      user.featureExpiries[key] = expDate.toISOString();
    } else {
      user.features[key] = enabled;
      if (payload.clearExpiry || !enabled) {
        delete user.featureExpiries[key];
      }
    }
  } else {
    // Mode B: Standard map update { [featureKey]: boolean } or { features: {...}, featureExpiries: {...} }
    const featureMap = (payload.features && typeof payload.features === 'object') ? payload.features : payload;
    for (const key of Object.keys(featureMap)) {
      if (allowedKeys.has(key) && featureMap[key] !== undefined) {
        user.features[key] = Boolean(featureMap[key]);
        if (!user.features[key] && user.featureExpiries[key]) {
          delete user.featureExpiries[key];
        }
      }
    }
    if (payload.featureExpiries && typeof payload.featureExpiries === 'object') {
      for (const [k, v] of Object.entries(payload.featureExpiries)) {
        if (!v) delete user.featureExpiries[k];
        else {
          const d = new Date(v);
          if (!Number.isNaN(d.getTime())) user.featureExpiries[k] = d.toISOString();
        }
      }
    }
  }

  user.updatedBy = updatedBy;
  user.markModified('features');
  user.markModified('featureExpiries');
  await user.save();

  const formatted = await formatStaffUserForResponse(user.toObject());
  return {
    success: true,
    id: formatted.id,
    features: formatted.features,
    effectiveFeatures: formatted.effectiveFeatures,
    activeTempFeatures: formatted.activeTempFeatures,
    featureExpiries: formatted.featureExpiries,
    user: formatted,
    before: { features: prevFeatures, featureExpiries: prevExpiries },
    after: { features: formatted.features, featureExpiries: formatted.featureExpiries }
  };
}

/**
 * Update assigned events for staff member
 */
export async function updateStaffEvents(userId, payload, updatedBy = 'SUPER_ADMIN') {
  const assignedEvents = Array.isArray(payload) ? payload : payload?.assignedEvents;
  const eventAccessMode = Array.isArray(payload) ? undefined : payload?.eventAccessMode;

  if (!userId || (!Array.isArray(assignedEvents) && !eventAccessMode)) {
    throw new Error('Invalid user ID or events assignment payload.');
  }

  const user = await StaffUser.findById(userId);
  if (!user) throw new Error('Staff user not found.');
  if (isMasterSuperAdminDoc(user)) {
    throw new Error('Strictly Locked: Master Super Administrator always retains unrestricted ALL events access.');
  }

  const prev = { eventAccessMode: user.eventAccessMode, assignedEvents: [...(user.assignedEvents || [])] };
  const normalized = normalizeEventAssignment(assignedEvents, eventAccessMode, user);

  user.eventAccessMode = normalized.eventAccessMode;
  user.assignedEvents = normalized.assignedEvents;
  user.updatedBy = updatedBy;
  await user.save();

  const formatted = await formatStaffUserForResponse(user.toObject());
  return {
    success: true,
    id: formatted.id,
    eventAccessMode: formatted.eventAccessMode,
    assignedEvents: formatted.assignedEvents,
    user: formatted,
    before: prev,
    after: normalized
  };
}

/**
 * Update account-level temporary access timing window
 */
export async function updateStaffAccessTiming(userId, payload = {}, updatedBy = 'SUPER_ADMIN') {
  const user = await StaffUser.findById(userId);
  if (!user) throw new Error('Staff user not found.');
  if (isMasterSuperAdminDoc(user)) {
    throw new Error('Cannot apply temporary expiration to Master Super Administrator.');
  }

  const prev = {
    accessMode: user.accessMode,
    accessStartsAt: user.accessStartsAt,
    accessExpiresAt: user.accessExpiresAt,
    accessExpiryNote: user.accessExpiryNote
  };

  // Support quick presetMinutes / extendMinutes helpers as well as explicit dates
  let effectivePayload = { ...payload };
  if (payload.extendMinutes && Number(payload.extendMinutes) > 0) {
    const baseMs = user.accessExpiresAt && new Date(user.accessExpiresAt).getTime() > Date.now()
      ? new Date(user.accessExpiresAt).getTime()
      : Date.now();
    effectivePayload.accessMode = 'TEMPORARY';
    effectivePayload.accessStartsAt = user.accessStartsAt || new Date();
    effectivePayload.accessExpiresAt = new Date(baseMs + Number(payload.extendMinutes) * 60 * 1000);
  } else if (payload.presetMinutes && Number(payload.presetMinutes) > 0) {
    effectivePayload.accessMode = 'TEMPORARY';
    effectivePayload.accessStartsAt = payload.accessStartsAt || new Date();
    effectivePayload.accessExpiresAt = new Date(Date.now() + Number(payload.presetMinutes) * 60 * 1000);
  }

  const schedule = normalizeAccessSchedule(effectivePayload, user);
  user.accessMode = schedule.accessMode;
  user.accessStartsAt = schedule.accessStartsAt;
  user.accessExpiresAt = schedule.accessExpiresAt;
  user.accessExpiryNote = schedule.accessExpiryNote;

  if (payload.revokeSessions === true) {
    user.tokenVersion = (user.tokenVersion || 1) + 1;
  }
  user.updatedBy = updatedBy;
  await user.save();

  const formatted = await formatStaffUserForResponse(user.toObject());
  return {
    success: true,
    user: formatted,
    before: prev,
    after: schedule
  };
}

/**
 * Immediately revoke all active sessions (and optionally reset Quick PIN / Passkeys)
 */
export async function revokeStaffSessions(userId, { clearPin = false, clearPasskeys = false } = {}, updatedBy = 'SUPER_ADMIN') {
  const user = await StaffUser.findById(userId);
  if (!user) throw new Error('Staff user not found.');
  if (isMasterSuperAdminDoc(user)) {
    throw new Error('Strictly Locked: Master Super Administrator sessions cannot be forcibly revoked here.');
  }

  user.tokenVersion = (user.tokenVersion || 1) + 1;
  user.currentChallenge = null;
  user.challengeExpiresAt = null;
  if (clearPin) user.quickPinHash = null;
  if (clearPasskeys) user.passkeyCredentials = [];
  user.updatedBy = updatedBy;
  await user.save();

  const formatted = await formatStaffUserForResponse(user.toObject());
  return {
    success: true,
    user: formatted,
    tokenVersion: user.tokenVersion,
    message: `All active sessions revoked for ${user.name}.`
  };
}

/**
 * Toggle ACTIVE / SUSPENDED status
 */
export async function updateStaffStatus(userId, status, updatedBy = 'SUPER_ADMIN') {
  if (!['ACTIVE', 'SUSPENDED'].includes(status)) {
    throw new Error('Invalid status. Choose ACTIVE or SUSPENDED.');
  }

  const existing = await StaffUser.findById(userId);
  if (!existing) throw new Error('Staff user not found.');

  if (isMasterSuperAdminDoc(existing) && status === 'SUSPENDED') {
    throw new Error('Cannot suspend the Master Super Administrator account.');
  }

  const prevStatus = existing.status;
  existing.status = status;
  if (status === 'SUSPENDED') {
    existing.tokenVersion = (existing.tokenVersion || 1) + 1;
  }
  existing.updatedBy = updatedBy;
  await existing.save();

  const formatted = await formatStaffUserForResponse(existing.toObject());
  return {
    success: true,
    id: formatted.id,
    status: formatted.status,
    user: formatted,
    before: { status: prevStatus },
    after: { status: formatted.status }
  };
}

/**
 * Delete a staff user
 */
export async function deleteStaffUser(userId) {
  const target = await StaffUser.findById(userId).lean();
  if (!target) throw new Error('Staff user not found.');
  if (isMasterSuperAdminDoc(target)) {
    throw new Error('Cannot delete the Master Super Administrator account.');
  }

  await StaffUser.findByIdAndDelete(userId);
  return {
    success: true,
    deletedUser: {
      id: String(target._id),
      name: target.name,
      phone: target.phone,
      email: target.email,
      role: target.role
    },
    message: 'Staff user removed successfully.'
  };
}

/**
 * Lookup staff user by phone
 */
export async function findStaffByPhone(phone) {
  const clean = normalizePhone(phone);
  if (!clean) return null;
  return StaffUser.findOne({ phone: clean, status: 'ACTIVE' }).lean();
}

/**
 * Set 4 or 6 digit quick PIN
 */
export async function setQuickPin(userId, pin) {
  if (!pin || !/^\d{4,6}$/.test(String(pin).trim())) {
    throw new Error('PIN must be 4 to 6 digits.');
  }
  const pinHash = hashPin(pin);
  await StaffUser.findByIdAndUpdate(userId, { quickPinHash: pinHash });
  return { success: true, message: 'Quick PIN saved successfully.' };
}

/**
 * Verify 4 or 6 digit quick PIN
 */
export async function verifyQuickPin(userId, pin) {
  if (!pin) return false;
  const user = await StaffUser.findById(userId);
  if (!user || !user.quickPinHash) return false;
  return user.quickPinHash === hashPin(pin);
}

/**
 * Register a WebAuthn passkey credential (Face ID / Fingerprint / Windows Hello)
 */
export async function registerPasskeyCredential(userId, { credentialId, publicKey, deviceLabel = '' }) {
  if (!credentialId || !publicKey) {
    throw new Error('Invalid WebAuthn credential payload.');
  }

  const user = await StaffUser.findById(userId);
  if (!user) throw new Error('Staff user not found.');
  if (isMasterSuperAdminDoc(user)) {
    throw new Error('Strictly Locked: Master Super Administrator always retains unrestricted ALL events access.');
  }
  if (isMasterSuperAdminDoc(user)) {
    throw new Error('Strictly Locked: Features cannot be turned off on the Master Super Administrator account.');
  }

  user.passkeyCredentials = (user.passkeyCredentials || []).filter((c) => c.credentialId !== credentialId);
  user.passkeyCredentials.push({
    credentialId,
    publicKey,
    deviceLabel: deviceLabel || 'Biometric Device',
    counter: 0,
    createdAt: new Date()
  });

  await user.save();
  return { success: true, message: 'Biometric passkey registered successfully.' };
}

/**
 * Ensures the authoritative Super Administrator (8320594829) has an active StaffUser account
 */
export async function ensureSuperAdminStaffUser() {
  const superPhone = '8320594829';
  let user = await StaffUser.findOne({ phone: superPhone });
  const allFeatures = buildDefaultFeaturesForRole('SUPER_ADMIN');

  if (!user) {
    user = await StaffUser.create({
      name: 'Super Administrator',
      phone: superPhone,
      email: '',
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
      eventAccessMode: 'ALL',
      assignedEvents: ['all'],
      features: allFeatures,
      accessMode: 'PERMANENT',
      allowedLoginMethods: DEFAULT_LOGIN_METHODS,
      tokenVersion: 1,
      notes: 'Authoritative Super Administrator Account',
      createdBy: 'SYSTEM_BOOTSTRAP'
    });
  } else {
    let modified = false;
    if (user.role !== 'SUPER_ADMIN') {
      user.role = 'SUPER_ADMIN';
      modified = true;
    }
    if (user.status !== 'ACTIVE') {
      user.status = 'ACTIVE';
      modified = true;
    }
    if (user.accessMode !== 'PERMANENT') {
      user.accessMode = 'PERMANENT';
      modified = true;
    }
    if (user.eventAccessMode !== 'ALL' || !Array.isArray(user.assignedEvents) || !user.assignedEvents.includes('all')) {
      user.eventAccessMode = 'ALL';
      user.assignedEvents = ['all'];
      modified = true;
    }
    if (modified) {
      await user.save();
    }
  }

  return user;
}
