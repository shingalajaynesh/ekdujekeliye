import crypto from 'crypto';
import { StaffUser } from '../../models/StaffUser.js';
import { isSuperAdminPhone } from '../../config/env.js';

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

/**
 * List all staff and admin accounts for Super Admin management
 */
export async function listStaffUsers() {
  const users = await StaffUser.find({})
    .select('-quickPinHash -passkeyCredentials.publicKey -currentChallenge')
    .sort({ role: -1, createdAt: -1 })
    .lean();
  return users.map(u => ({
    ...u,
    id: String(u._id),
    hasQuickPin: Boolean(u.quickPinHash),
    passkeyCount: (u.passkeyCredentials || []).length
  }));
}

/**
 * Create a new Staff or Admin user
 */
export async function createStaffUser({ name, phone, email = '', role = 'STAFF', assignedEvents = [], features = {}, notes = '', createdBy = 'SUPER_ADMIN' }) {
  const cleanPhone = normalizePhone(phone);
  if (!cleanPhone || cleanPhone.length !== 10) {
    throw new Error('A valid 10-digit Indian mobile number is required.');
  }
  if (!name || typeof name !== 'string' || !name.trim()) {
    throw new Error('Staff/Admin name is required.');
  }

  const existing = await StaffUser.findOne({ phone: cleanPhone });
  if (existing) {
    throw new Error(`A staff user with phone number +91 ${cleanPhone} already exists.`);
  }

  const defaultFeatures = {
    scanner: true,
    registrations: true,
    vip_passes: role === 'EVENT_ADMIN' || role === 'SUPER_ADMIN',
    free_seats: role === 'EVENT_ADMIN' || role === 'SUPER_ADMIN',
    whatsapp: role === 'EVENT_ADMIN' || role === 'SUPER_ADMIN',
    whatsapp_inbox: role === 'EVENT_ADMIN' || role === 'SUPER_ADMIN',
    whatsapp_broadcast: role === 'SUPER_ADMIN',
    finance: role === 'SUPER_ADMIN',
    feedback: role === 'EVENT_ADMIN' || role === 'SUPER_ADMIN',
    activities: role === 'SUPER_ADMIN',
    settings: role === 'SUPER_ADMIN',
    ...features
  };

  const user = await StaffUser.create({
    name: name.trim(),
    phone: cleanPhone,
    email: (email || '').trim().toLowerCase(),
    role: (role === 'SUPER_ADMIN' && isSuperAdminPhone(cleanPhone))
      ? 'SUPER_ADMIN'
      : (role === 'SUPER_ADMIN' ? 'EVENT_ADMIN' : (['STAFF', 'EVENT_ADMIN'].includes(role) ? role : 'STAFF')),
    status: 'ACTIVE',
    assignedEvents: Array.isArray(assignedEvents) ? assignedEvents : [],
    features: defaultFeatures,
    notes: (notes || '').trim(),
    createdBy
  });

  return {
    ...user.toObject(),
    id: String(user._id),
    hasQuickPin: false,
    passkeyCount: 0
  };
}

/**
 * Update plug-and-play feature toggle switches for a staff user
 */
export async function updateStaffFeatures(userId, featuresUpdate) {
  if (!userId || typeof featuresUpdate !== 'object') {
    throw new Error('Invalid user ID or features payload.');
  }

  const user = await StaffUser.findById(userId);
  if (!user) throw new Error('Staff user not found.');

  // Merge feature flags
  const allowedKeys = ['scanner', 'registrations', 'vip_passes', 'free_seats', 'whatsapp', 'whatsapp_inbox', 'whatsapp_broadcast', 'finance', 'feedback', 'activities', 'settings'];
  for (const key of allowedKeys) {
    if (key in featuresUpdate) {
      user.features[key] = Boolean(featuresUpdate[key]);
    }
  }

  user.markModified('features');
  await user.save();

  return {
    success: true,
    id: String(user._id),
    features: user.features
  };
}

/**
 * Update assigned events for staff member
 */
export async function updateStaffEvents(userId, assignedEvents) {
  if (!userId || !Array.isArray(assignedEvents)) {
    throw new Error('Invalid user ID or events array.');
  }

  const user = await StaffUser.findById(userId);
  if (!user) throw new Error('Staff user not found.');

  user.assignedEvents = assignedEvents;
  await user.save();

  return {
    success: true,
    id: String(user._id),
    assignedEvents: user.assignedEvents
  };
}

/**
 * Toggle ACTIVE / SUSPENDED status
 */
export async function updateStaffStatus(userId, status) {
  if (!['ACTIVE', 'SUSPENDED'].includes(status)) {
    throw new Error('Invalid status. Choose ACTIVE or SUSPENDED.');
  }

  const user = await StaffUser.findByIdAndUpdate(userId, { status }, { new: true }).lean();
  if (!user) throw new Error('Staff user not found.');

  return {
    success: true,
    id: String(user._id),
    status: user.status
  };
}

/**
 * Delete a staff user
 */
export async function deleteStaffUser(userId) {
  const result = await StaffUser.findByIdAndDelete(userId);
  if (!result) throw new Error('Staff user not found.');
  return { success: true, message: 'Staff user removed successfully.' };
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

  // Filter out duplicate if re-registering same device
  user.passkeyCredentials = (user.passkeyCredentials || []).filter(c => c.credentialId !== credentialId);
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

  const allFeatures = {
    scanner: true,
    registrations: true,
    vip_passes: true,
    whatsapp: true,
    whatsapp_inbox: true,
    whatsapp_broadcast: true,
    finance: true,
    feedback: true,
    activities: true,
    settings: true
  };

  if (!user) {
    user = await StaffUser.create({
      name: 'Super Administrator',
      phone: superPhone,
      email: '',
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
      assignedEvents: [],
      features: allFeatures,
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
    if (modified) {
      await user.save();
    }
  }

  return user;
}

