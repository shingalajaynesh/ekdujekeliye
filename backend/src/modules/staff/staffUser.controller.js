import {
  listStaffUsers,
  createStaffUser,
  updateStaffFeatures,
  updateStaffEvents,
  updateStaffStatus,
  deleteStaffUser,
  setQuickPin,
  verifyQuickPin,
  registerPasskeyCredential
} from './staffUser.service.js';
import { createSessionToken } from '../auth/auth.service.js';
import { StaffUser } from '../../models/StaffUser.js';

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
 * Set or update 4-6 digit quick PIN for current logged-in staff
 */
export async function postQuickPin(req, res) {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      return res.status(401).json({ error: 'Authentication required to set PIN.' });
    }
    const { pin } = req.body;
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
    const user = await StaffUser.findOne({ phone: cleanPhone, status: 'ACTIVE' });
    if (!user) {
      return res.status(404).json({ error: 'Staff account not found or suspended.' });
    }

    const isValid = await verifyQuickPin(user._id, pin);
    if (!isValid) {
      return res.status(401).json({ error: 'Incorrect PIN.' });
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
        features: user.features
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
    const userId = req.user?.userId;
    if (!userId) {
      return res.status(401).json({ error: 'Authentication required to register passkey.' });
    }
    const { credentialId, publicKey, deviceLabel } = req.body;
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
    const user = await StaffUser.findOne({ phone: cleanPhone, status: 'ACTIVE' });
    if (!user) {
      return res.status(404).json({ error: 'Staff account not found or suspended.' });
    }

    const matchedCredential = (user.passkeyCredentials || []).find(c => c.credentialId === credentialId);
    if (!matchedCredential) {
      return res.status(401).json({ error: 'Unrecognized biometric credential on this account.' });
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
        features: user.features
      },
      message: 'Biometric unlock successful.'
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
