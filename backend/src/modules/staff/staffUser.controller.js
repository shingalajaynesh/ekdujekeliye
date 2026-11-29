import {
  listStaffUsers,
  createStaffUser,
  updateStaffUser,
  updateStaffFeatures,
  updateStaffEvents,
  updateStaffAccessTiming,
  revokeStaffSessions,
  updateStaffStatus,
  deleteStaffUser,
  setQuickPin,
  verifyQuickPin,
  registerPasskeyCredential,
  ensureSuperAdminStaffUser
} from './staffUser.service.js';
import { createSessionToken } from '../auth/auth.service.js';
import { StaffUser } from '../../models/StaffUser.js';
import { isSuperAdminPhone } from '../../config/env.js';
import { evaluateAccessWindow } from '../../config/featureRegistry.js';
import {
  getCombinedFeatureCatalog,
  updateDynamicFeatureConfig,
  resolveUserAccessSnapshot
} from '../../services/featureConfig.service.js';
import { recordAuditLog } from '../../services/auditLog.service.js';

/**
 * GET /api/admin/staff-users
 * List all staff/admin accounts along with dynamic feature catalog & global flags
 */
export async function getStaffUsers(req, res) {
  try {
    const [users, featureConfig] = await Promise.all([
      listStaffUsers(),
      getCombinedFeatureCatalog()
    ]);
    return res.json({
      success: true,
      users,
      count: users.length,
      featureCatalog: featureConfig.catalog,
      loginMethods: featureConfig.loginMethods,
      globalFeatureFlags: featureConfig.globalFeatureFlags,
      roleFeatureTemplates: featureConfig.roleFeatureTemplates,
      customFeatureDefinitions: featureConfig.customFeatureDefinitions
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

/**
 * POST /api/admin/staff-users
 * Add a new staff/admin member with assigned events, login policy, timing, and features
 */
export async function postStaffUser(req, res) {
  try {
    const user = await createStaffUser({
      ...req.body,
      createdBy: req.user?.name || req.user?.phone || req.user?.identifier || 'SUPER_ADMIN'
    });

    await recordAuditLog({
      req,
      res,
      category: 'ACCESS_CONTROL',
      action: 'STAFF_USER_CREATED',
      entityType: 'StaffUser',
      entityId: user.id,
      summary: `Created ${user.role} account "${user.name}" (+91 ${user.phone})`,
      metadata: {
        targetUser: { name: user.name, phone: user.phone, email: user.email, role: user.role },
        eventAccessMode: user.eventAccessMode,
        assignedEvents: user.assignedEvents,
        accessMode: user.accessMode,
        accessExpiresAt: user.accessExpiresAt
      }
    });

    return res.status(201).json({ success: true, user, message: `Team member "${user.name}" created successfully.` });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
}

/**
 * PUT /api/admin/staff-users/:id
 * Full user editor (profile, phone/email, role, login policy, assigned events, timing, PIN/session reset)
 */
export async function putStaffUser(req, res) {
  try {
    const { id } = req.params;
    const actor = req.user?.name || req.user?.phone || req.user?.identifier || 'SUPER_ADMIN';
    const result = await updateStaffUser(id, req.body, actor);

    await recordAuditLog({
      req,
      res,
      category: 'ACCESS_CONTROL',
      action: 'STAFF_USER_UPDATED',
      entityType: 'StaffUser',
      entityId: id,
      summary: `Updated account details for "${result.user.name}" (+91 ${result.user.phone})`,
      metadata: {
        before: result.before,
        after: result.after
      }
    });

    return res.json({
      success: true,
      user: result.user,
      message: `Updated ${result.user.name}'s account successfully.`
    });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
}

/**
 * PUT /api/admin/staff-users/:id/features
 * Real-time plug-and-play toggle switch (or temporary timed feature grant)
 */
export async function putStaffFeatures(req, res) {
  try {
    const { id } = req.params;
    const actor = req.user?.name || req.user?.phone || req.user?.identifier || 'SUPER_ADMIN';
    const result = await updateStaffFeatures(id, req.body, actor);

    await recordAuditLog({
      req,
      res,
      category: 'ACCESS_CONTROL',
      action: 'STAFF_FEATURES_UPDATED',
      entityType: 'StaffUser',
      entityId: id,
      summary: `Updated feature switchboard for ${result.user?.name || id}`,
      metadata: {
        targetPhone: result.user?.phone,
        targetName: result.user?.name,
        payload: req.body,
        before: result.before,
        after: result.after
      }
    });

    return res.json({
      success: true,
      id: result.id,
      features: result.features,
      effectiveFeatures: result.effectiveFeatures,
      activeTempFeatures: result.activeTempFeatures,
      featureExpiries: result.featureExpiries,
      user: result.user,
      message: 'Feature permissions updated.'
    });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
}

/**
 * PUT /api/admin/staff-users/:id/events
 * Update assigned events & scope for staff member
 */
export async function putStaffEvents(req, res) {
  try {
    const { id } = req.params;
    const actor = req.user?.name || req.user?.phone || req.user?.identifier || 'SUPER_ADMIN';
    const result = await updateStaffEvents(id, req.body, actor);

    await recordAuditLog({
      req,
      res,
      category: 'ACCESS_CONTROL',
      action: 'STAFF_EVENTS_UPDATED',
      entityType: 'StaffUser',
      entityId: id,
      summary: `Updated event access (${result.eventAccessMode}) for ${result.user?.name || id}`,
      metadata: {
        targetPhone: result.user?.phone,
        targetName: result.user?.name,
        before: result.before,
        after: result.after
      }
    });

    return res.json({
      success: true,
      id: result.id,
      eventAccessMode: result.eventAccessMode,
      assignedEvents: result.assignedEvents,
      user: result.user,
      message: 'Event assignments updated.'
    });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
}

/**
 * PUT /api/admin/staff-users/:id/access-timing
 * Configure permanent or temporary time-bound access schedule
 */
export async function putStaffAccessTiming(req, res) {
  try {
    const { id } = req.params;
    const actor = req.user?.name || req.user?.phone || req.user?.identifier || 'SUPER_ADMIN';
    const result = await updateStaffAccessTiming(id, req.body, actor);

    await recordAuditLog({
      req,
      res,
      category: 'ACCESS_CONTROL',
      action: 'STAFF_ACCESS_TIMING_UPDATED',
      entityType: 'StaffUser',
      entityId: id,
      summary: `Updated access timing (${result.user.accessMode}) for ${result.user.name}`,
      metadata: {
        targetPhone: result.user.phone,
        targetName: result.user.name,
        before: result.before,
        after: result.after
      }
    });

    return res.json({
      success: true,
      user: result.user,
      message: result.user.accessMode === 'TEMPORARY'
        ? `Temporary access window updated for ${result.user.name}.`
        : `${result.user.name} switched to permanent access.`
    });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
}

/**
 * POST /api/admin/staff-users/:id/revoke-sessions
 * Force logout all devices for a team user (and optionally reset Quick PIN / biometrics)
 */
export async function postRevokeStaffSessions(req, res) {
  try {
    const { id } = req.params;
    const { clearPin = false, clearPasskeys = false } = req.body || {};
    const actor = req.user?.name || req.user?.phone || req.user?.identifier || 'SUPER_ADMIN';
    const result = await revokeStaffSessions(id, { clearPin, clearPasskeys }, actor);

    await recordAuditLog({
      req,
      res,
      category: 'ACCESS_CONTROL',
      action: 'STAFF_SESSIONS_REVOKED',
      entityType: 'StaffUser',
      entityId: id,
      summary: `Force-revoked active sessions for ${result.user.name} (v${result.tokenVersion})`,
      metadata: { clearPin, clearPasskeys, tokenVersion: result.tokenVersion }
    });

    return res.json(result);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
}

/**
 * PUT /api/admin/staff-users/:id/status
 * Toggle ACTIVE / SUSPENDED status
 */
export async function putStaffStatus(req, res) {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const actor = req.user?.name || req.user?.phone || req.user?.identifier || 'SUPER_ADMIN';
    const result = await updateStaffStatus(id, status, actor);

    await recordAuditLog({
      req,
      res,
      category: 'ACCESS_CONTROL',
      action: `STAFF_STATUS_${status}`,
      entityType: 'StaffUser',
      entityId: id,
      summary: `Changed ${result.user?.name || id} status to ${status}`,
      metadata: {
        targetPhone: result.user?.phone,
        before: result.before,
        after: result.after
      }
    });

    return res.json({ success: true, ...result, message: `User status changed to ${status}.` });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
}

/**
 * DELETE /api/admin/staff-users/:id
 * Remove staff user
 */
export async function deleteStaff(req, res) {
  try {
    const { id } = req.params;
    const result = await deleteStaffUser(id);

    await recordAuditLog({
      req,
      res,
      category: 'ACCESS_CONTROL',
      action: 'STAFF_USER_DELETED',
      entityType: 'StaffUser',
      entityId: id,
      summary: `Removed team member "${result.deletedUser?.name}" (+91 ${result.deletedUser?.phone})`,
      metadata: { deletedUser: result.deletedUser }
    });

    return res.json(result);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
}

/**
 * GET /api/admin/feature-config
 * Fetch dynamic feature catalog, global production switches, and role templates
 */
export async function getFeatureConfigHandler(req, res) {
  try {
    const config = await getCombinedFeatureCatalog();
    return res.json({ success: true, ...config });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

/**
 * PUT /api/admin/feature-config
 * Update global production feature switchboard or custom role defaults in MongoDB
 */
export async function putFeatureConfigHandler(req, res) {
  try {
    const { globalFeatureFlags, roleFeatureTemplates, customFeatureDefinitions } = req.body || {};
    const prev = await getCombinedFeatureCatalog();
    const updated = await updateDynamicFeatureConfig({
      globalFeatureFlags,
      roleFeatureTemplates,
      customFeatureDefinitions
    });

    await recordAuditLog({
      req,
      res,
      category: 'ACCESS_CONTROL',
      action: 'GLOBAL_FEATURE_CONFIG_UPDATED',
      entityType: 'FeatureConfig',
      entityId: 'global',
      summary: 'Updated dynamic production global feature switchboard',
      metadata: {
        before: { globalFeatureFlags: prev.globalFeatureFlags },
        after: { globalFeatureFlags: updated.globalFeatureFlags }
      }
    });

    const combined = await getCombinedFeatureCatalog();
    return res.json({
      success: true,
      ...combined,
      message: 'Production feature switchboard updated in real time.'
    });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
}

/**
 * POST /api/staff/quick-pin/set
 * Set or update 4-6 digit quick PIN for current logged-in staff or super admin
 */
export async function postQuickPin(req, res) {
  try {
    const { pin, phone } = req.body;
    let userId = req.user?.userId;
    const candidatePhone = phone || req.user?.phone;

    if (!userId && candidatePhone) {
      const cleanPhone = String(candidatePhone).replace(/\D/g, '').slice(-10);
      let user = await StaffUser.findOne({ phone: cleanPhone });
      if (!user && isSuperAdminPhone(cleanPhone)) {
        user = await ensureSuperAdminStaffUser();
      }
      if (user) userId = String(user._id);
    }

    if (!userId && (req.user?.role === 'SUPER_ADMIN' || req.user?.identifier === 'admin')) {
      const superUser = await ensureSuperAdminStaffUser();
      userId = String(superUser._id);
    }

    if (!userId) {
      return res.status(401).json({ error: 'Authentication required to set PIN.' });
    }

    const result = await setQuickPin(userId, pin);
    await recordAuditLog({
      req,
      res,
      category: 'AUTH',
      action: 'QUICK_PIN_UPDATED',
      entityType: 'StaffUser',
      entityId: userId,
      summary: 'Updated 1-second Quick PIN'
    });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
}

/**
 * POST /api/staff/quick-pin/unlock
 * Fast 1-second unlock using 4-digit PIN (enforces login policy, access window, and tokenVersion)
 */
export async function unlockWithQuickPin(req, res) {
  try {
    const { phone, pin } = req.body;
    if (!phone || !pin) {
      return res.status(400).json({ error: 'Phone number and PIN are required.' });
    }

    const cleanPhone = String(phone).replace(/\D/g, '').slice(-10);
    let user = await StaffUser.findOne({ phone: cleanPhone });
    if (!user && isSuperAdminPhone(cleanPhone)) {
      user = await ensureSuperAdminStaffUser();
    }

    if (!user) {
      return res.status(404).json({ error: 'Staff account not found.' });
    }

    const windowStatus = evaluateAccessWindow(user);
    if (!windowStatus.allowed) {
      return res.status(403).json({ error: windowStatus.message, code: windowStatus.reason });
    }

    if (user.allowedLoginMethods && user.allowedLoginMethods.quickPin === false && user.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ error: 'Quick PIN unlock is disabled for your account.' });
    }

    if (!user.quickPinHash) {
      return res.status(400).json({
        error: 'Quick PIN is not set yet. Please click "Set / Change PIN" to create your 4-digit PIN.'
      });
    }

    const isValid = await verifyQuickPin(user._id, pin);
    if (!isValid) {
      await recordAuditLog({
        req,
        user: { userId: String(user._id), name: user.name, phone: user.phone, email: user.email, role: user.role },
        category: 'AUTH',
        action: 'QUICK_PIN_FAILED',
        entityType: 'StaffUser',
        entityId: String(user._id),
        status: 'FAILED',
        summary: `Incorrect Quick PIN attempt for ${user.name}`
      });
      return res.status(401).json({ error: 'Incorrect Quick PIN.' });
    }

    user.lastUnlockedAt = new Date();
    user.lastActiveAt = new Date();
    await user.save();

    const snapshot = await resolveUserAccessSnapshot(user.toObject());
    const session = createSessionToken({
      role: user.role,
      userId: String(user._id),
      phone: user.phone,
      email: user.email || '',
      name: user.name,
      assignedEvents: user.assignedEvents,
      features: snapshot.effectiveFeatures,
      tokenVersion: user.tokenVersion || 1,
      unlockedUntil: Math.floor(Date.now() / 1000) + (24 * 60 * 60)
    });

    await recordAuditLog({
      req,
      res,
      user: { userId: String(user._id), name: user.name, phone: user.phone, email: user.email, role: user.role },
      category: 'AUTH',
      action: 'QUICK_PIN_UNLOCKED',
      entityType: 'StaffUser',
      entityId: String(user._id),
      summary: `${user.name} unlocked session via Quick PIN`
    });

    return res.json({
      success: true,
      token: session.token,
      user: {
        id: String(user._id),
        userId: String(user._id),
        name: user.name,
        role: user.role,
        phone: user.phone,
        email: user.email || '',
        eventAccessMode: user.eventAccessMode || 'ALL',
        assignedEvents: user.assignedEvents,
        features: snapshot.effectiveFeatures,
        effectiveFeatures: snapshot.effectiveFeatures,
        activeTempFeatures: snapshot.activeTempFeatures,
        accessMode: user.accessMode || 'PERMANENT',
        accessStartsAt: user.accessStartsAt || null,
        accessExpiresAt: user.accessExpiresAt || null,
        allowedLoginMethods: user.allowedLoginMethods || {},
        unlockedUntil: Math.floor(Date.now() / 1000) + (24 * 60 * 60)
      },
      message: 'Unlocked successfully.'
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

/**
 * POST /api/staff/passkey/register
 * Save public key credential from Face ID / Touch ID / Fingerprint
 */
export async function postPasskeyRegister(req, res) {
  try {
    const { credentialId, publicKey, deviceLabel, phone } = req.body;
    let userId = req.user?.userId;
    const candidatePhone = phone || req.user?.phone;

    if (!userId && candidatePhone) {
      const cleanPhone = String(candidatePhone).replace(/\D/g, '').slice(-10);
      let user = await StaffUser.findOne({ phone: cleanPhone });
      if (!user && isSuperAdminPhone(cleanPhone)) {
        user = await ensureSuperAdminStaffUser();
      }
      if (user) userId = String(user._id);
    }

    if (!userId && (req.user?.role === 'SUPER_ADMIN' || req.user?.identifier === 'admin')) {
      const superUser = await ensureSuperAdminStaffUser();
      userId = String(superUser._id);
    }

    if (!userId) {
      return res.status(401).json({ error: 'Authentication required to register passkey.' });
    }

    const result = await registerPasskeyCredential(userId, { credentialId, publicKey, deviceLabel });
    await recordAuditLog({
      req,
      res,
      category: 'AUTH',
      action: 'PASSKEY_REGISTERED',
      entityType: 'StaffUser',
      entityId: userId,
      summary: `Registered biometric passkey (${deviceLabel || 'Device'})`
    });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
}

/**
 * POST /api/staff/passkey/unlock
 * Fast 1-second biometric unlock via Face ID or Fingerprint
 */
export async function unlockWithPasskey(req, res) {
  try {
    const { phone, credentialId } = req.body;
    if (!phone || !credentialId) {
      return res.status(400).json({ error: 'Phone and credential ID are required.' });
    }

    const cleanPhone = String(phone).replace(/\D/g, '').slice(-10);
    let user = await StaffUser.findOne({ phone: cleanPhone });
    if (!user && isSuperAdminPhone(cleanPhone)) {
      user = await ensureSuperAdminStaffUser();
    }

    if (!user) {
      return res.status(404).json({ error: 'Staff account not found.' });
    }

    const windowStatus = evaluateAccessWindow(user);
    if (!windowStatus.allowed) {
      return res.status(403).json({ error: windowStatus.message, code: windowStatus.reason });
    }

    if (user.allowedLoginMethods && user.allowedLoginMethods.passkey === false && user.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ error: 'Biometric passkey unlock is disabled for your account.' });
    }

    if (!user.passkeyCredentials || user.passkeyCredentials.length === 0) {
      return res.status(400).json({
        error: 'Biometric passkey not registered yet on this device. Click "Register Face ID" to set it up.'
      });
    }

    const matchedCredential = (user.passkeyCredentials || []).find((c) => c.credentialId === credentialId);
    if (!matchedCredential) {
      return res.status(401).json({ error: 'Unrecognized biometric credential on this account. Please register this device first.' });
    }

    user.lastUnlockedAt = new Date();
    user.lastActiveAt = new Date();
    await user.save();

    const snapshot = await resolveUserAccessSnapshot(user.toObject());
    const session = createSessionToken({
      role: user.role,
      userId: String(user._id),
      phone: user.phone,
      email: user.email || '',
      name: user.name,
      assignedEvents: user.assignedEvents,
      features: snapshot.effectiveFeatures,
      tokenVersion: user.tokenVersion || 1,
      unlockedUntil: Math.floor(Date.now() / 1000) + (24 * 60 * 60)
    });

    await recordAuditLog({
      req,
      res,
      user: { userId: String(user._id), name: user.name, phone: user.phone, email: user.email, role: user.role },
      category: 'AUTH',
      action: 'PASSKEY_UNLOCKED',
      entityType: 'StaffUser',
      entityId: String(user._id),
      summary: `${user.name} unlocked session via Biometrics`
    });

    return res.json({
      success: true,
      token: session.token,
      user: {
        id: String(user._id),
        userId: String(user._id),
        name: user.name,
        role: user.role,
        phone: user.phone,
        email: user.email || '',
        eventAccessMode: user.eventAccessMode || 'ALL',
        assignedEvents: user.assignedEvents,
        features: snapshot.effectiveFeatures,
        effectiveFeatures: snapshot.effectiveFeatures,
        activeTempFeatures: snapshot.activeTempFeatures,
        accessMode: user.accessMode || 'PERMANENT',
        accessStartsAt: user.accessStartsAt || null,
        accessExpiresAt: user.accessExpiresAt || null,
        allowedLoginMethods: user.allowedLoginMethods || {},
        unlockedUntil: Math.floor(Date.now() / 1000) + (24 * 60 * 60)
      },
      message: 'Unlocked with Biometrics successfully.'
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
