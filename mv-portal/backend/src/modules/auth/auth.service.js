import { MvUser, MV_ROLES } from '../../models/MvUser.js';
import { MvAuditLog } from '../../models/MvAuditLog.js';
import { getEnv } from '../../config/env.js';
import { hashSecret, verifySecret, signSessionToken } from '../../utils/crypto.js';
import { MV_SESSION_COOKIE } from '../../middleware/auth.js';

export function buildSessionCookieHeader(token, maxAgeSeconds) {
  const env = getEnv();
  const attrs = [
    `${MV_SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`
  ];
  if (env.IS_PRODUCTION) {
    attrs.push('Secure');
  }
  return attrs.join('; ');
}

export function buildClearSessionCookieHeader() {
  const env = getEnv();
  const attrs = [
    `${MV_SESSION_COOKIE}=`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    'Max-Age=0'
  ];
  if (env.IS_PRODUCTION) {
    attrs.push('Secure');
  }
  return attrs.join('; ');
}

export async function loginWithCredentials({ identifier, password, pin }, clientIp = '') {
  const cleanId = String(identifier || '').trim().toLowerCase();
  if (!cleanId || !password) {
    return { ok: false, status: 400, error: 'Username/phone and password are required.' };
  }

  const cleanDigits = cleanId.replace(/\D/g, '').slice(-10);
  const query = {
    isActive: true,
    $or: [
      { username: cleanId },
      { email: cleanId },
      ...(cleanDigits.length === 10 ? [{ phone: { $regex: `${cleanDigits}$` } }] : [])
    ]
  };

  const user = await MvUser.findOne(query);
  if (!user || !verifySecret(password, user.passwordHash, user.passwordSalt)) {
    return { ok: false, status: 401, error: 'Invalid credentials.' };
  }

  if (user.pinHash && user.pinSalt) {
    if (!pin || !verifySecret(String(pin).trim(), user.pinHash, user.pinSalt)) {
      return { ok: false, status: 401, error: 'Valid security PIN is required.', code: 'PIN_REQUIRED' };
    }
  }

  user.lastLoginAt = new Date();
  user.lastLoginIp = clientIp;
  await user.save();

  const env = getEnv();
  const token = signSessionToken(
    {
      uid: String(user._id),
      username: user.username,
      role: user.role,
      tv: Number(user.tokenVersion || 1)
    },
    env.MV_SESSION_SECRET,
    env.MV_SESSION_TTL_HOURS
  );

  await MvAuditLog.create({
    actorId: String(user._id),
    actorUsername: user.username,
    role: user.role,
    action: 'LOGIN',
    entityType: 'MvUser',
    entityId: String(user._id),
    ip: clientIp
  }).catch(() => {});

  return {
    ok: true,
    token,
    ttlSeconds: env.MV_SESSION_TTL_HOURS * 3600,
    user: {
      id: String(user._id),
      username: user.username,
      fullName: user.fullName,
      phone: user.phone,
      email: user.email,
      role: user.role
    }
  };
}

export async function listUsers() {
  const users = await MvUser.find({})
    .select('username fullName phone email role isActive lastLoginAt createdAt')
    .sort({ createdAt: 1 })
    .lean();
  return users.map(u => ({
    id: String(u._id),
    username: u.username,
    fullName: u.fullName,
    phone: u.phone || '',
    email: u.email || '',
    role: u.role,
    isActive: u.isActive,
    lastLoginAt: u.lastLoginAt
  }));
}

export async function createTeamUser(payload, actor) {
  const username = String(payload.username || '').trim().toLowerCase();
  const fullName = String(payload.fullName || '').trim();
  const password = String(payload.password || '');
  const role = MV_ROLES.includes(payload.role) ? payload.role : 'BOOKING_OPS';

  if (!username || !fullName || password.length < 8) {
    throw new Error('Username, full name, and password (min 8 chars) are required.');
  }

  const { hash, salt } = hashSecret(password);
  const pinData = payload.pin ? hashSecret(String(payload.pin).trim()) : { hash: '', salt: '' };

  const user = await MvUser.create({
    username,
    fullName,
    phone: String(payload.phone || '').trim(),
    email: String(payload.email || '').trim().toLowerCase(),
    role,
    passwordHash: hash,
    passwordSalt: salt,
    pinHash: pinData.hash,
    pinSalt: pinData.salt,
    isActive: true
  });

  await MvAuditLog.create({
    actorId: actor.id,
    actorUsername: actor.username,
    role: actor.role,
    action: 'USER_CREATE',
    entityType: 'MvUser',
    entityId: String(user._id),
    details: { username: user.username, role: user.role }
  }).catch(() => {});

  return {
    id: String(user._id),
    username: user.username,
    fullName: user.fullName,
    phone: user.phone,
    email: user.email,
    role: user.role,
    isActive: user.isActive
  };
}

export async function updateTeamUser(userId, payload, actor) {
  const user = await MvUser.findById(userId);
  if (!user) throw new Error('User not found.');

  if (payload.fullName !== undefined) user.fullName = String(payload.fullName).trim();
  if (payload.phone !== undefined) user.phone = String(payload.phone).trim();
  if (payload.email !== undefined) user.email = String(payload.email).trim().toLowerCase();
  if (payload.role !== undefined && MV_ROLES.includes(payload.role)) user.role = payload.role;
  if (payload.isActive !== undefined) {
    user.isActive = Boolean(payload.isActive);
    if (!user.isActive) user.tokenVersion = Number(user.tokenVersion || 1) + 1;
  }
  if (payload.password && String(payload.password).length >= 8) {
    const { hash, salt } = hashSecret(String(payload.password));
    user.passwordHash = hash;
    user.passwordSalt = salt;
    user.tokenVersion = Number(user.tokenVersion || 1) + 1;
  }
  if (payload.pin !== undefined) {
    if (payload.pin === '') {
      user.pinHash = '';
      user.pinSalt = '';
    } else {
      const pinData = hashSecret(String(payload.pin).trim());
      user.pinHash = pinData.hash;
      user.pinSalt = pinData.salt;
    }
  }

  await user.save();

  await MvAuditLog.create({
    actorId: actor.id,
    actorUsername: actor.username,
    role: actor.role,
    action: 'USER_UPDATE',
    entityType: 'MvUser',
    entityId: String(user._id),
    details: { username: user.username, role: user.role, isActive: user.isActive }
  }).catch(() => {});

  return {
    id: String(user._id),
    username: user.username,
    fullName: user.fullName,
    phone: user.phone,
    email: user.email,
    role: user.role,
    isActive: user.isActive
  };
}
