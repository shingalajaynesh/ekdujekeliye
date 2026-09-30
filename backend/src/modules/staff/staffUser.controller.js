import {
  listStaffUsers,
  createStaffUser,
  updateStaffFeatures,
  updateStaffEvents,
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

/**
 * GET /api/admin/staff-users
 * List all staff and admin accounts (Super Admin only)
 */
export async function getStaffUsers(req, res) {
  try {
    const users = await listStaffUsers();
    return res.json({ success: true, users, count: users.length });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

/**
 * POST /api/admin/staff-users
 * Add a new staff/admin member with assigned events and features
 */
export async function postStaffUser(req, res) {
  try {
    const { name, phone, email, role, assignedEvents, features, notes } = req.body;
    const user = await createStaffUser({
      name,
      phone,
      email,
      role,
      assignedEvents,
      features,
      notes,
      createdBy: req.user?.identifier || 'SUPER_ADMIN'
    });
    return res.status(201).json({ success: true, user, message: `Staff member "${user.name}" created successfully.` });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
}

/**
 * PUT /api/admin/staff-users/:id/features
 * Real-time plug-and-play toggle switch for individual features
 */
export async function putStaffFeatures(req, res) {
  try {
    const { id } = req.params;
    const features = req.body;
    const result = await updateStaffFeatures(id, features);
    return res.json({ success: true, ...result, message: 'Feature permissions updated.' });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
}

/**
 * PUT /api/admin/staff-users/:id/events
 * Update assigned events for staff member
 */
export async function putStaffEvents(req, res) {
  try {
    const { id } = req.params;
    const { assignedEvents } = req.body;
    const result = await updateStaffEvents(id, assignedEvents);
    return res.json({ success: true, ...result, message: 'Event assignments updated.' });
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
    const result = await updateStaffStatus(id, status);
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
    return res.json(result);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
}

/**
 * POST /api/staff/set-quick-pin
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
      if (user) {
        userId = String(user._id);
      }
    }

    if (!userId && (req.user?.role === 'SUPER_ADMIN' || req.user?.identifier === 'admin')) {
      const superUser = await ensureSuperAdminStaffUser();
      userId = String(superUser._id);
    }

    if (!userId) {
      return res.status(401).json({ error: 'Authentication required to set PIN.' });
    }

    const result = await setQuickPin(userId, pin);
    return res.json(result);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
}

/**
 * POST /api/staff/unlock-quick-pin
 * Fast 1-second unlock using 4-digit PIN (refreshes 24h unlock state)
 */
export async function unlockWithQuickPin(req, res) {
  try {
    const { phone, pin } = req.body;
    if (!phone || !pin) {
      return res.status(400).json({ error: 'Phone number and PIN are required.' });
    }

    const cleanPhone = String(phone).replace(/\D/g, '').slice(-10);
    let user = await StaffUser.findOne({ phone: cleanPhone, status: 'ACTIVE' });
    if (!user && isSuperAdminPhone(cleanPhone)) {
      user = await ensureSuperAdminStaffUser();
    }

    if (!user) {
      return res.status(404).json({ error: 'Staff account not found or suspended.' });
    }

    if (!user.quickPinHash) {
      return res.status(400).json({
        error: 'Quick PIN is not set yet. Please click "Set / Change PIN" to create your 4-digit PIN.'
      });
    }

    const isValid = await verifyQuickPin(user._id, pin);
    if (!isValid) {
      return res.status(401).json({ error: 'Incorrect Quick PIN.' });
    }

    // Refresh unlock timestamp
    user.lastUnlockedAt = new Date();
    await user.save();

    // Issue refreshed session token (21-day overall, 24h unlock)
    const session = createSessionToken({
      role: user.role,
      userId: String(user._id),
      phone: user.phone,
      name: user.name,
      assignedEvents: user.assignedEvents,
      features: user.features,
      unlockedUntil: Math.floor(Date.now() / 1000) + (24 * 60 * 60)
    });

    return res.json({
      success: true,
      token: session.token,
      user: {
        id: String(user._id),
        name: user.name,
        role: user.role,
        phone: user.phone,
        assignedEvents: user.assignedEvents,
        features: user.features,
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
      if (user) {
        userId = String(user._id);
      }
    }

    if (!userId && (req.user?.role === 'SUPER_ADMIN' || req.user?.identifier === 'admin')) {
      const superUser = await ensureSuperAdminStaffUser();
      userId = String(superUser._id);
    }

    if (!userId) {
      return res.status(401).json({ error: 'Authentication required to register passkey.' });
    }

    const result = await registerPasskeyCredential(userId, { credentialId, publicKey, deviceLabel });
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
    let user = await StaffUser.findOne({ phone: cleanPhone, status: 'ACTIVE' });
    if (!user && isSuperAdminPhone(cleanPhone)) {
      user = await ensureSuperAdminStaffUser();
    }

    if (!user) {
      return res.status(404).json({ error: 'Staff account not found or suspended.' });
    }

    if (!user.passkeyCredentials || user.passkeyCredentials.length === 0) {
      return res.status(400).json({
        error: 'Biometric passkey not registered yet on this device. Click "Register Face ID" to set it up.'
      });
    }

    const matchedCredential = (user.passkeyCredentials || []).find(c => c.credentialId === credentialId);
    if (!matchedCredential) {
      return res.status(401).json({ error: 'Unrecognized biometric credential on this account. Please register this device first.' });
    }

    // Refresh unlock timestamp
    user.lastUnlockedAt = new Date();
    await user.save();

    const session = createSessionToken({
      role: user.role,
      userId: String(user._id),
      phone: user.phone,
      name: user.name,
      assignedEvents: user.assignedEvents,
      features: user.features,
      unlockedUntil: Math.floor(Date.now() / 1000) + (24 * 60 * 60)
    });

    return res.json({
      success: true,
      token: session.token,
      user: {
        id: String(user._id),
        name: user.name,
        role: user.role,
        phone: user.phone,
        assignedEvents: user.assignedEvents,
        features: user.features,
        unlockedUntil: Math.floor(Date.now() / 1000) + (24 * 60 * 60)
      },
      message: 'Unlocked with Biometrics successfully.'
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
