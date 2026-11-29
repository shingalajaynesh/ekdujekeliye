import {
  generateOtp,
  hashOtp,
  createSessionToken,
  verifySessionToken,
  sendWhatsappOtpMessage,
  findRegistrationsForUser
} from './auth.service.js';
import { OtpVerification } from '../../models/OtpVerification.js';
import { StaffUser } from '../../models/StaffUser.js';
import { env, isAuthorizedStaffPhone, isAuthorizedAdminPhone, isSuperAdminPhone, isSuperAdminEmail } from '../../config/env.js';
import { ensureSuperAdminStaffUser } from '../staff/staffUser.service.js';
import { sendSecurityAlert } from '../../services/securityAlert.service.js';
import { sendAuthOtpEmail } from '../../services/email.service.js';
import { getClientIp, getClientLocation } from '../../utils/geoIp.js';
import { resolveModelsForEvent } from '../../db/megaEventDb.js';
import { evaluateAccessWindow } from '../../config/featureRegistry.js';
import { resolveUserAccessSnapshot, getCombinedFeatureCatalog } from '../../services/featureConfig.service.js';
import { recordAuditLog } from '../../services/auditLog.service.js';
import mongoose from 'mongoose';

async function findStaffForAuth({ userId = '', phone = '', email = '' }) {
  if (mongoose.connection.readyState !== 1) return null;
  if (userId && mongoose.Types.ObjectId.isValid(userId)) {
    const byId = await StaffUser.findById(userId);
    if (byId) return byId;
  }
  if (phone) {
    const byPhone = await StaffUser.findOne({ phone });
    if (byPhone) return byPhone;
  }
  if (email) {
    const byEmail = await StaffUser.findOne({ email });
    if (byEmail) return byEmail;
  }
  return null;
}

function checkLoginMethodAllowed(dbStaff, methodKey) {
  if (!dbStaff || dbStaff.role === 'SUPER_ADMIN') return { allowed: true };
  const methods = dbStaff.allowedLoginMethods;
  if (methods && methods[methodKey] === false) {
    return {
      allowed: false,
      error: `This sign-in method (${methodKey}) is disabled for your account by Super Administrator.`
    };
  }
  return { allowed: true };
}

/**
 * POST /api/auth/otp/send
 * Request 6-digit OTP via Email or WhatsApp
 */
export const sendOtp = async (req, res) => {
  try {
    const { phone, email, identifier, purpose = 'ATTENDEE_LOGIN' } = req.body;

    const rawTarget = String(email || identifier || phone || '').trim();
    if (!rawTarget) {
      return res.status(400).json({ error: 'Mobile number or Email address is required.' });
    }

    const isEmail = rawTarget.includes('@');

    // --- CHANNEL A: EMAIL AUTHENTICATION ---
    if (isEmail) {
      const cleanEmail = rawTarget.toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }

      const dbStaff = await StaffUser.findOne({ email: cleanEmail });
      const isSuper = isSuperAdminEmail(cleanEmail) || (dbStaff && dbStaff.role === 'SUPER_ADMIN');

      if (purpose === 'SUPER_ADMIN_LOGIN') {
        if (!isSuper) {
          const clientIp = getClientIp(req);
          const clientLocation = await getClientLocation(req);

          sendSecurityAlert({
            type: 'UNAUTHORIZED_SUPER_ADMIN_ACCESS_ATTEMPT',
            severity: 'CRITICAL',
            actorPhone: '',
            actorRole: 'INTRUDER',
            ip: clientIp,
            location: clientLocation,
            userAgent: req.headers['user-agent'],
            targetUrl: req.originalUrl,
            details: `Unauthorized email (${cleanEmail}) attempted to request OTP for Super Administrator Portal from ${clientLocation.formatted}.`
          }).catch(() => {});

          const errorMsg = 'Access Denied: Super Administrator access is strictly reserved for authorized administrator.';
          return res.status(403).json({ error: errorMsg, message: errorMsg });
        }
      } else if (purpose === 'STAFF_LOGIN' || purpose === 'ADMIN_LOGIN') {
        if (!dbStaff && !isSuper) {
          const errorMsg = 'This email address is not authorized or registered for Staff or Admin access. Please contact your Administrator to register your account.';
          return res.status(403).json({ error: errorMsg, message: errorMsg });
        }
      }

      if (dbStaff && !isSuper) {
        const win = evaluateAccessWindow(dbStaff);
        if (!win.allowed) {
          await recordAuditLog({
            req,
            user: { userId: String(dbStaff._id), name: dbStaff.name, phone: dbStaff.phone, email: dbStaff.email, role: dbStaff.role },
            category: 'AUTH',
            action: 'LOGIN_OTP_BLOCKED',
            entityType: 'StaffUser',
            entityId: String(dbStaff._id),
            status: 'DENIED',
            summary: `Blocked Email OTP request for ${dbStaff.name} (${win.reason})`
          });
          return res.status(403).json({ error: win.message, code: win.reason });
        }
        const methodCheck = checkLoginMethodAllowed(dbStaff, 'emailOtp');
        if (!methodCheck.allowed) {
          return res.status(403).json({ error: methodCheck.error, code: 'LOGIN_METHOD_DISABLED' });
        }
      }

      const recentOtp = await OtpVerification.findOne({
        identifier: cleanEmail,
        purpose,
        createdAt: { $gte: new Date(Date.now() - 45 * 1000) }
      }).sort({ createdAt: -1 });

      if (recentOtp) {
        return res.status(429).json({ error: 'Please wait 45 seconds before requesting another code.' });
      }

      await OtpVerification.deleteMany({ identifier: cleanEmail, purpose });

      const otp = generateOtp();
      const otpHash = hashOtp(otp);
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

      await OtpVerification.create({
        identifier: cleanEmail,
        otpHash,
        purpose,
        expiresAt,
        attempts: 0,
        maxAttempts: 5
      });

      const userRegs = await findRegistrationsForUser({ email: cleanEmail });
      const latestReg = userRegs[0] || null;
      const recipientName = dbStaff?.name || latestReg?.husbandName || '';

      const dispatchResult = await sendAuthOtpEmail({
        toEmail: cleanEmail,
        otp,
        purpose,
        recipientName
      });

      if (!dispatchResult.success) {
        return res.status(502).json({
          error: dispatchResult.error || 'Failed to dispatch email verification code.'
        });
      }

      const maskedEmail = cleanEmail.replace(/(.{2})(.*)(@.*)/, (_m, p1, p2, p3) => `${p1}***${p3}`);
      return res.json({
        success: true,
        channel: 'EMAIL',
        message: `A 6-digit verification code was sent to ${maskedEmail}.`,
        expiresInSeconds: 600
      });
    }

    // --- CHANNEL B: WHATSAPP MOBILE OTP ---
    const digits = String(rawTarget).replace(/\D/g, '');
    const cleanPhone = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;

    if (cleanPhone.length !== 10 || !/^[6-9]\d{9}$/.test(cleanPhone)) {
      return res.status(400).json({ error: 'Please enter a valid 10-digit Indian mobile number.' });
    }

    const dbStaff = await StaffUser.findOne({ phone: cleanPhone });

    if (purpose === 'SUPER_ADMIN_LOGIN') {
      if (!isSuperAdminPhone(cleanPhone)) {
        const clientIp = getClientIp(req);
        const clientLocation = await getClientLocation(req);

        sendSecurityAlert({
          type: 'UNAUTHORIZED_SUPER_ADMIN_ACCESS_ATTEMPT',
          severity: 'CRITICAL',
          actorPhone: cleanPhone,
          actorRole: 'INTRUDER',
          ip: clientIp,
          location: clientLocation,
          userAgent: req.headers['user-agent'],
          targetUrl: req.originalUrl,
          details: `Unauthorized mobile number (+91 ${cleanPhone}) attempted to request OTP for Super Administrator Portal from ${clientLocation.formatted}.`
        }).catch(() => {});

        const errorMsg = 'Access Denied: Super Administrator access is strictly reserved for +91 8320594829.';
        return res.status(403).json({ error: errorMsg, message: errorMsg });
      }
    } else if (purpose === 'STAFF_LOGIN' || purpose === 'ADMIN_LOGIN') {
      const isEnvStaff = isAuthorizedStaffPhone(cleanPhone);
      const isEnvAdmin = isAuthorizedAdminPhone(cleanPhone);
      if (!dbStaff && !isEnvStaff && !isEnvAdmin) {
        const errorMsg = 'This mobile number is not authorized or registered for Staff or Admin access. Please contact your Administrator to register your account.';
        return res.status(403).json({ error: errorMsg, message: errorMsg });
      }
    }

    if (dbStaff && !isSuperAdminPhone(cleanPhone)) {
      const win = evaluateAccessWindow(dbStaff);
      if (!win.allowed) {
        await recordAuditLog({
          req,
          user: { userId: String(dbStaff._id), name: dbStaff.name, phone: dbStaff.phone, email: dbStaff.email, role: dbStaff.role },
          category: 'AUTH',
          action: 'LOGIN_OTP_BLOCKED',
          entityType: 'StaffUser',
          entityId: String(dbStaff._id),
          status: 'DENIED',
          summary: `Blocked WhatsApp OTP request for ${dbStaff.name} (${win.reason})`
        });
        return res.status(403).json({ error: win.message, code: win.reason });
      }
      const methodCheck = checkLoginMethodAllowed(dbStaff, 'whatsappOtp');
      if (!methodCheck.allowed) {
        return res.status(403).json({ error: methodCheck.error, code: 'LOGIN_METHOD_DISABLED' });
      }
    }

    const normalizedIdentifier = `91${cleanPhone}`;

    const recentOtp = await OtpVerification.findOne({
      identifier: normalizedIdentifier,
      purpose,
      createdAt: { $gte: new Date(Date.now() - 45 * 1000) }
    }).sort({ createdAt: -1 });

    if (recentOtp) {
      return res.status(429).json({ error: 'Please wait 45 seconds before requesting another OTP.' });
    }

    await OtpVerification.deleteMany({ identifier: normalizedIdentifier, purpose });

    const otp = generateOtp();
    const otpHash = hashOtp(otp);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await OtpVerification.create({
      identifier: normalizedIdentifier,
      otpHash,
      purpose,
      expiresAt,
      attempts: 0,
      maxAttempts: 5
    });

    const dispatchResult = await sendWhatsappOtpMessage(normalizedIdentifier, otp);

    if (!dispatchResult.success) {
      return res.status(502).json({
        error: 'WhatsApp verification is currently unavailable. Please sign in using your Email ID or Google Sign-In.'
      });
    }

    return res.json({
      success: true,
      channel: 'WHATSAPP',
      message: `A 6-digit verification code was sent to WhatsApp (+${normalizedIdentifier.replace(/(\d{2})(\d{4})\d{4}(\d{2})/, '$1 $2****$3')}).`,
      expiresInSeconds: 600
    });
  } catch (err) {
    console.error('[sendOtp Error]:', err);
    return res.status(500).json({ error: 'Server error sending verification code.', details: err.message });
  }
};

/**
 * POST /api/auth/otp/verify
 * Verify OTP and issue 21-day JWT Session Token (Email & WhatsApp Supported)
 */
export const verifyOtp = async (req, res) => {
  try {
    const { phone, email, identifier, otp, purpose = 'ATTENDEE_LOGIN' } = req.body;

    const rawTarget = String(email || identifier || phone || '').trim();
    if (!rawTarget || !otp) {
      return res.status(400).json({ error: 'Mobile number or Email and 6-digit verification code are required.' });
    }

    const cleanOtp = String(otp).trim();
    if (cleanOtp.length !== 6 || !/^\d{6}$/.test(cleanOtp)) {
      return res.status(400).json({ error: 'Verification code must be 6 digits.' });
    }

    const isEmail = rawTarget.includes('@');
    let normalizedIdentifier = '';
    let cleanPhone = '';
    let cleanEmail = '';

    if (isEmail) {
      cleanEmail = rawTarget.toLowerCase();
      normalizedIdentifier = cleanEmail;
    } else {
      const digits = rawTarget.replace(/\D/g, '');
      cleanPhone = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
      normalizedIdentifier = `91${cleanPhone}`;
    }

    let record = await OtpVerification.findOne({
      identifier: normalizedIdentifier,
      purpose,
      isVerified: false,
      expiresAt: { $gt: new Date() }
    }).sort({ createdAt: -1 });

    if (!record) {
      record = await OtpVerification.findOne({
        identifier: normalizedIdentifier,
        isVerified: false,
        expiresAt: { $gt: new Date() }
      }).sort({ createdAt: -1 });
    }

    let isAlreadyVerified = false;
    if (!record) {
      const candidateHash = hashOtp(cleanOtp);
      const recentlyVerified = await OtpVerification.findOne({
        identifier: normalizedIdentifier,
        otpHash: candidateHash,
        isVerified: true,
        updatedAt: { $gte: new Date(Date.now() - 45 * 1000) }
      }).sort({ updatedAt: -1 });

      if (recentlyVerified) {
        record = recentlyVerified;
        isAlreadyVerified = true;
      }
    }

    if (!record) {
      return res.status(400).json({ error: 'Verification code expired or not found. Please request a new code.' });
    }

    if (!isAlreadyVerified) {
      if (record.attempts >= record.maxAttempts) {
        await OtpVerification.deleteOne({ _id: record._id });
        return res.status(400).json({ error: 'Maximum verification attempts exceeded. Please request a new code.' });
      }

      const candidateHash = hashOtp(cleanOtp);
      if (candidateHash !== record.otpHash) {
        record.attempts += 1;
        await record.save();
        const remaining = record.maxAttempts - record.attempts;
        return res.status(400).json({
          error: `Incorrect code. ${remaining} ${remaining === 1 ? 'attempt' : 'attempts'} remaining.`
        });
      }

      record.isVerified = true;
      record.updatedAt = new Date();
      await record.save();
      await OtpVerification.deleteMany({
        identifier: normalizedIdentifier,
        _id: { $ne: record._id }
      });
    }

    // Role resolution (lookup even suspended/expired staff so we enforce blocks cleanly)
    let dbStaff = await findStaffForAuth({ phone: cleanPhone, email: cleanEmail });
    if (!dbStaff && ((cleanEmail && isSuperAdminEmail(cleanEmail)) || (cleanPhone && isSuperAdminPhone(cleanPhone)))) {
      dbStaff = await ensureSuperAdminStaffUser();
    }

    const isEnvStaff = cleanPhone ? isAuthorizedStaffPhone(cleanPhone) : false;
    const isEnvAdmin = cleanPhone ? isAuthorizedAdminPhone(cleanPhone) : false;
    const isSuper = (cleanPhone && isSuperAdminPhone(cleanPhone)) || (cleanEmail && isSuperAdminEmail(cleanEmail)) || (dbStaff && dbStaff.role === 'SUPER_ADMIN');

    if (dbStaff && !isSuper) {
      const win = evaluateAccessWindow(dbStaff);
      if (!win.allowed) {
        await recordAuditLog({
          req,
          user: { userId: String(dbStaff._id), name: dbStaff.name, phone: dbStaff.phone, email: dbStaff.email, role: dbStaff.role },
          category: 'AUTH',
          action: 'LOGIN_BLOCKED',
          entityType: 'StaffUser',
          entityId: String(dbStaff._id),
          status: 'DENIED',
          summary: `Blocked login for ${dbStaff.name} (${win.reason})`
        });
        return res.status(403).json({ error: win.message, code: win.reason });
      }
      const methodCheck = checkLoginMethodAllowed(dbStaff, isEmail ? 'emailOtp' : 'whatsappOtp');
      if (!methodCheck.allowed) {
        return res.status(403).json({ error: methodCheck.error, code: 'LOGIN_METHOD_DISABLED' });
      }
    }

    const effectivePurpose = record.purpose || purpose;
    let role = 'ATTENDEE';

    if (isSuper) {
      role = 'SUPER_ADMIN';
    } else if (effectivePurpose === 'SUPER_ADMIN_LOGIN' || purpose === 'SUPER_ADMIN_LOGIN') {
      return res.status(403).json({
        error: 'Access Denied: Only the authorized Super Administrator can log in as Super Admin.'
      });
    } else if (effectivePurpose === 'STAFF_LOGIN' || effectivePurpose === 'ADMIN_LOGIN' || purpose === 'STAFF_LOGIN' || purpose === 'ADMIN_LOGIN') {
      if (!dbStaff && !isEnvStaff && !isEnvAdmin) {
        return res.status(403).json({ error: 'This account is not authorized for Staff or Admin access.' });
      }
      if (effectivePurpose === 'STAFF_LOGIN' || purpose === 'STAFF_LOGIN') {
        role = dbStaff ? dbStaff.role : 'STAFF';
      } else if (dbStaff) {
        role = (dbStaff.role === 'SUPER_ADMIN' && !isSuper) ? 'EVENT_ADMIN' : dbStaff.role;
      } else {
        role = 'EVENT_ADMIN';
      }
    }

    const lookupQuery = isEmail ? { email: cleanEmail } : { phone: cleanPhone };
    const userRegs = await findRegistrationsForUser(lookupQuery);
    const latestReg = userRegs[0] || null;

    const displayName = isSuper
      ? (dbStaff?.name || 'Super Administrator')
      : (dbStaff
          ? dbStaff.name
          : (latestReg
              ? `${latestReg.husbandName || ''} & ${latestReg.wifeName || ''} ${latestReg.surname || ''}`.trim()
              : (purpose === 'STAFF_LOGIN' ? 'Event Staff' : purpose === 'ADMIN_LOGIN' ? 'Event Administrator' : (isEmail ? cleanEmail : `Attendee (+91 ${cleanPhone.slice(0, 5)} ${cleanPhone.slice(5)})`))));

    const resolvedEmail = cleanEmail || dbStaff?.email || latestReg?.email || latestReg?.partner1?.email || '';
    const resolvedPhone = cleanPhone || dbStaff?.phone || latestReg?.phoneNumber || latestReg?.partner1?.phone || '';

    const tokenPayload = {
      role,
      identifier: normalizedIdentifier,
      phone: resolvedPhone,
      email: resolvedEmail,
      name: displayName,
      inquiryId: latestReg?.inquiryId || ''
    };

    const clientIp = getClientIp(req);
    const clientLocation = await getClientLocation(req);

    let effectiveSnapshot = null;
    if (dbStaff) {
      effectiveSnapshot = await resolveUserAccessSnapshot(dbStaff.toObject ? dbStaff.toObject() : dbStaff);
      const rawAssigned = Array.isArray(dbStaff.assignedEvents) ? dbStaff.assignedEvents : [];
      const eventAccessMode = dbStaff.eventAccessMode || (rawAssigned.length > 0 && !rawAssigned.includes('all') ? 'SELECTED' : 'ALL');

      tokenPayload.userId = String(dbStaff._id);
      tokenPayload.assignedEvents = rawAssigned;
      tokenPayload.eventAccessMode = eventAccessMode;
      tokenPayload.features = effectiveSnapshot.effectiveFeatures;
      tokenPayload.tokenVersion = dbStaff.tokenVersion || 1;
      tokenPayload.unlockedUntil = Math.floor(Date.now() / 1000) + (24 * 60 * 60);
      tokenPayload.sessionExpiresAt = Math.floor(Date.now() / 1000) + (21 * 24 * 60 * 60);

      dbStaff.lastLoginAt = new Date();
      dbStaff.lastLoginIp = clientIp;
      dbStaff.lastLoginLocation = clientLocation.formatted;
      dbStaff.lastUnlockedAt = new Date();
      dbStaff.lastActiveAt = new Date();
      await dbStaff.save();
    }

    if (latestReg && latestReg._id) {
      try {
        const { Registration: TargetReg } = resolveModelsForEvent(latestReg.programId);
        await TargetReg.updateOne(
          { _id: latestReg._id },
          {
            $set: {
              lastLoginAt: new Date(),
              lastLoginIp: clientIp,
              lastLoginLocation: clientLocation.formatted
            }
          }
        ).catch(() => {});
      } catch (_) {}
    }

    const session = createSessionToken(tokenPayload);

    const cookieOpts = {
      httpOnly: true,
      secure: env.APP_ENV === 'production',
      sameSite: 'lax',
      maxAge: session.expiresInSeconds * 1000
    };

    res.cookie('edkl_session', session.token, cookieOpts);
    if (role === 'SUPER_ADMIN') {
      res.cookie('edkl_krishna_token', session.token, cookieOpts);
    } else if (role === 'EVENT_ADMIN') {
      res.cookie('edkl_vidura_token', session.token, cookieOpts);
    } else if (role === 'STAFF') {
      res.cookie('edkl_karna_token', session.token, cookieOpts);
    }

    const alertTargetUrls = {
      SUPER_ADMIN: '/1177/krishna',
      EVENT_ADMIN: '/0703/vidura',
      STAFF: '/0703/karna',
      ATTENDEE: '/dashboard'
    };

    sendSecurityAlert({
      type: `${role}_PORTAL_LOGIN`,
      severity: role === 'SUPER_ADMIN' ? 'INFO' : (role === 'EVENT_ADMIN' ? 'HIGH' : 'INFO'),
      actorPhone: resolvedPhone,
      actorName: displayName,
      actorRole: role,
      ip: clientIp,
      location: clientLocation,
      userAgent: req.headers['user-agent'],
      targetUrl: alertTargetUrls[role] || '/dashboard',
      details: `${displayName} (${role}) authenticated via ${isEmail ? 'Email' : 'WhatsApp'} from ${clientLocation.formatted} (IP: ${clientIp}).`
    }).catch(() => {});

    return res.json({
      success: true,
      token: session.token,
      role,
      user: {
        identifier: normalizedIdentifier,
        phone: resolvedPhone,
        name: displayName,
        email: resolvedEmail,
        totalEvents: userRegs.length,
        role,
        userId: tokenPayload.userId,
        eventAccessMode: tokenPayload.eventAccessMode || 'ALL',
        assignedEvents: tokenPayload.assignedEvents || [],
        features: tokenPayload.features || {},
        effectiveFeatures: tokenPayload.features || {},
        activeTempFeatures: effectiveSnapshot?.activeTempFeatures || {},
        accessMode: dbStaff?.accessMode || 'PERMANENT',
        accessStartsAt: dbStaff?.accessStartsAt || null,
        accessExpiresAt: dbStaff?.accessExpiresAt || null,
        allowedLoginMethods: dbStaff?.allowedLoginMethods || {},
        unlockedUntil: tokenPayload.unlockedUntil,
        sessionExpiresAt: tokenPayload.sessionExpiresAt,
        ip: clientIp,
        location: clientLocation.formatted
      },
      expiresAt: session.expiresAt
    });
  } catch (err) {
    console.error('[verifyOtp Error]:', err);
    return res.status(500).json({ error: 'Server error verifying code.', details: err.message });
  }
};

/**
 * POST /api/auth/google
 * Google One-Tap & OAuth Sign-In
 */
export const googleLogin = async (req, res) => {
  try {
    const { credential } = req.body;
    if (!credential) {
      return res.status(400).json({ error: 'Google credential token is required.' });
    }

    const googleVerifyUrl = `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`;
    const googleRes = await fetch(googleVerifyUrl);
    const googleData = await googleRes.json();

    if (!googleRes.ok || !googleData.email || googleData.email_verified !== 'true') {
      return res.status(401).json({ error: 'Invalid or unverified Google account.' });
    }

    const email = googleData.email.toLowerCase().trim();
    const googleName = googleData.name || 'Google User';

    let dbStaff = await StaffUser.findOne({ email });
    const isSuper = isSuperAdminEmail(email) || (dbStaff && dbStaff.role === 'SUPER_ADMIN');
    if (!dbStaff && isSuper) {
      dbStaff = await ensureSuperAdminStaffUser();
    }

    if (dbStaff && !isSuper) {
      const win = evaluateAccessWindow(dbStaff);
      if (!win.allowed) {
        await recordAuditLog({
          req,
          user: { userId: String(dbStaff._id), name: dbStaff.name, phone: dbStaff.phone, email: dbStaff.email, role: dbStaff.role },
          category: 'AUTH',
          action: 'GOOGLE_LOGIN_BLOCKED',
          entityType: 'StaffUser',
          entityId: String(dbStaff._id),
          status: 'DENIED',
          summary: `Blocked Google Sign-In for ${dbStaff.name} (${win.reason})`
        });
        return res.status(403).json({ error: win.message, code: win.reason });
      }
      const methodCheck = checkLoginMethodAllowed(dbStaff, 'googleOAuth');
      if (!methodCheck.allowed) {
        return res.status(403).json({ error: methodCheck.error, code: 'LOGIN_METHOD_DISABLED' });
      }
    }

    let role = 'ATTENDEE';
    let targetUrl = '/dashboard';
    if (isSuper) {
      role = 'SUPER_ADMIN';
      targetUrl = '/1177/krishna';
    } else if (dbStaff?.role === 'EVENT_ADMIN') {
      role = 'EVENT_ADMIN';
      targetUrl = '/0703/vidura';
    } else if (dbStaff?.role === 'STAFF') {
      role = 'STAFF';
      targetUrl = '/0703/karna';
    }

    const userRegs = await findRegistrationsForUser({ email });
    const latestReg = userRegs[0] || null;

    const displayName = isSuper
      ? (dbStaff?.name || 'Super Administrator')
      : (dbStaff
          ? dbStaff.name
          : (latestReg
              ? `${latestReg.husbandName || ''} & ${latestReg.wifeName || ''} ${latestReg.surname || ''}`.trim()
              : googleName));

    const clientIp = getClientIp(req);
    const clientLocation = await getClientLocation(req);

    const tokenPayload = {
      role,
      identifier: email,
      phone: dbStaff?.phone || latestReg?.phoneNumber || '',
      email,
      name: displayName,
      inquiryId: latestReg?.inquiryId || ''
    };

    let effectiveSnapshot = null;
    if (dbStaff) {
      effectiveSnapshot = await resolveUserAccessSnapshot(dbStaff.toObject ? dbStaff.toObject() : dbStaff);
      const rawAssigned = Array.isArray(dbStaff.assignedEvents) ? dbStaff.assignedEvents : [];
      const eventAccessMode = dbStaff.eventAccessMode || (rawAssigned.length > 0 && !rawAssigned.includes('all') ? 'SELECTED' : 'ALL');

      tokenPayload.userId = String(dbStaff._id);
      tokenPayload.assignedEvents = rawAssigned;
      tokenPayload.eventAccessMode = eventAccessMode;
      tokenPayload.features = effectiveSnapshot.effectiveFeatures;
      tokenPayload.tokenVersion = dbStaff.tokenVersion || 1;
      tokenPayload.unlockedUntil = Math.floor(Date.now() / 1000) + (24 * 60 * 60);
      tokenPayload.sessionExpiresAt = Math.floor(Date.now() / 1000) + (21 * 24 * 60 * 60);

      dbStaff.lastLoginAt = new Date();
      dbStaff.lastLoginIp = clientIp;
      dbStaff.lastLoginLocation = clientLocation.formatted;
      dbStaff.lastUnlockedAt = new Date();
      dbStaff.lastActiveAt = new Date();
      await dbStaff.save();
    }

    if (latestReg && latestReg._id) {
      try {
        const { Registration: TargetReg } = resolveModelsForEvent(latestReg.programId);
        await TargetReg.updateOne(
          { _id: latestReg._id },
          {
            $set: {
              lastLoginAt: new Date(),
              lastLoginIp: clientIp,
              lastLoginLocation: clientLocation.formatted
            }
          }
        ).catch(() => {});
      } catch (_) {}
    }

    sendSecurityAlert({
      type: `${role}_GOOGLE_OAUTH_LOGIN`,
      severity: role === 'SUPER_ADMIN' ? 'INFO' : (role === 'EVENT_ADMIN' ? 'HIGH' : 'INFO'),
      actorPhone: dbStaff?.phone || latestReg?.phoneNumber || '',
      actorName: displayName,
      actorRole: role,
      ip: clientIp,
      location: clientLocation,
      userAgent: req.headers['user-agent'],
      targetUrl,
      details: `${displayName} (${role}) signed in via Google OAuth (${email}) from ${clientLocation.formatted} (IP: ${clientIp}).`
    }).catch(() => {});

    const session = createSessionToken(tokenPayload);

    const cookieOpts = {
      httpOnly: true,
      secure: env.APP_ENV === 'production',
      sameSite: 'lax',
      maxAge: session.expiresInSeconds * 1000
    };

    res.cookie('edkl_session', session.token, cookieOpts);
    if (role === 'SUPER_ADMIN') {
      res.cookie('edkl_krishna_token', session.token, cookieOpts);
    } else if (role === 'EVENT_ADMIN') {
      res.cookie('edkl_vidura_token', session.token, cookieOpts);
    } else if (role === 'STAFF') {
      res.cookie('edkl_karna_token', session.token, cookieOpts);
    }

    return res.json({
      success: true,
      token: session.token,
      role,
      user: {
        identifier: email,
        email,
        phone: tokenPayload.phone,
        name: displayName,
        picture: googleData.picture || null,
        totalEvents: userRegs.length,
        role,
        userId: tokenPayload.userId,
        eventAccessMode: tokenPayload.eventAccessMode || 'ALL',
        assignedEvents: tokenPayload.assignedEvents || [],
        features: tokenPayload.features || {},
        effectiveFeatures: tokenPayload.features || {},
        activeTempFeatures: effectiveSnapshot?.activeTempFeatures || {},
        accessMode: dbStaff?.accessMode || 'PERMANENT',
        accessStartsAt: dbStaff?.accessStartsAt || null,
        accessExpiresAt: dbStaff?.accessExpiresAt || null,
        allowedLoginMethods: dbStaff?.allowedLoginMethods || {},
        unlockedUntil: tokenPayload.unlockedUntil,
        sessionExpiresAt: tokenPayload.sessionExpiresAt,
        ip: clientIp,
        location: clientLocation.formatted
      },
      expiresAt: session.expiresAt
    });
  } catch (err) {
    console.error('[googleLogin Error]:', err);
    return res.status(500).json({ error: 'Server error processing Google sign-in.', details: err.message });
  }
};

/**
 * POST /api/auth/clerk
 * Authenticate via Clerk verified user session
 */
export const clerkLogin = async (req, res) => {
  try {
    const { email: rawEmail, phone: rawPhone, name: clerkName, clerkId } = req.body;
    const cleanEmail = rawEmail ? String(rawEmail).trim().toLowerCase() : '';
    const digits = rawPhone ? String(rawPhone).replace(/\D/g, '') : '';
    const cleanPhone = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : (digits.length >= 10 ? digits.slice(-10) : '');

    if (!cleanEmail && !cleanPhone) {
      return res.status(400).json({ error: 'Valid verified email or phone number is required from Clerk.' });
    }

    let dbStaff = await findStaffForAuth({ phone: cleanPhone, email: cleanEmail });

    const isSuper = (cleanEmail && isSuperAdminEmail(cleanEmail)) ||
                    (cleanPhone && isSuperAdminPhone(cleanPhone)) ||
                    (dbStaff && dbStaff.role === 'SUPER_ADMIN');

    if (!dbStaff && isSuper) {
      dbStaff = await ensureSuperAdminStaffUser();
    }

    if (dbStaff && !isSuper) {
      const win = evaluateAccessWindow(dbStaff);
      if (!win.allowed) {
        await recordAuditLog({
          req,
          user: { userId: String(dbStaff._id), name: dbStaff.name, phone: dbStaff.phone, email: dbStaff.email, role: dbStaff.role },
          category: 'AUTH',
          action: 'CLERK_LOGIN_BLOCKED',
          entityType: 'StaffUser',
          entityId: String(dbStaff._id),
          status: 'DENIED',
          summary: `Blocked Clerk Sign-In for ${dbStaff.name} (${win.reason})`
        });
        return res.status(403).json({ error: win.message, code: win.reason });
      }
      const methodCheck = checkLoginMethodAllowed(dbStaff, 'emailPassword');
      if (!methodCheck.allowed) {
        return res.status(403).json({ error: methodCheck.error, code: 'LOGIN_METHOD_DISABLED' });
      }
    }

    let role = 'ATTENDEE';
    let targetUrl = '/dashboard';
    if (isSuper) {
      role = 'SUPER_ADMIN';
      targetUrl = '/1177/krishna';
    } else if (dbStaff?.role === 'EVENT_ADMIN') {
      role = 'EVENT_ADMIN';
      targetUrl = '/0703/vidura';
    } else if (dbStaff?.role === 'STAFF') {
      role = 'STAFF';
      targetUrl = '/0703/karna';
    }

    const lookupQuery = cleanEmail ? { email: cleanEmail } : { phone: cleanPhone };
    const userRegs = await findRegistrationsForUser(lookupQuery);
    const latestReg = userRegs[0] || null;

    const displayName = isSuper
      ? (dbStaff?.name || 'Super Administrator')
      : (dbStaff
          ? dbStaff.name
          : (latestReg
              ? `${latestReg.husbandName || ''} & ${latestReg.wifeName || ''} ${latestReg.surname || ''}`.trim()
              : (clerkName || cleanEmail || `Attendee (+91 ${cleanPhone})`)));

    const clientIp = getClientIp(req);
    const clientLocation = await getClientLocation(req);

    const tokenPayload = {
      role,
      identifier: cleanEmail || cleanPhone,
      phone: cleanPhone || dbStaff?.phone || latestReg?.phoneNumber || '',
      email: cleanEmail || dbStaff?.email || latestReg?.email || '',
      name: displayName,
      inquiryId: latestReg?.inquiryId || '',
      clerkId: clerkId || ''
    };

    let effectiveSnapshot = null;
    if (dbStaff) {
      effectiveSnapshot = await resolveUserAccessSnapshot(dbStaff.toObject ? dbStaff.toObject() : dbStaff);
      const rawAssigned = Array.isArray(dbStaff.assignedEvents) ? dbStaff.assignedEvents : [];
      const eventAccessMode = dbStaff.eventAccessMode || (rawAssigned.length > 0 && !rawAssigned.includes('all') ? 'SELECTED' : 'ALL');

      tokenPayload.userId = String(dbStaff._id);
      tokenPayload.assignedEvents = rawAssigned;
      tokenPayload.eventAccessMode = eventAccessMode;
      tokenPayload.features = effectiveSnapshot.effectiveFeatures;
      tokenPayload.tokenVersion = dbStaff.tokenVersion || 1;
      tokenPayload.unlockedUntil = Math.floor(Date.now() / 1000) + (24 * 60 * 60);
      tokenPayload.sessionExpiresAt = Math.floor(Date.now() / 1000) + (21 * 24 * 60 * 60);

      dbStaff.lastLoginAt = new Date();
      dbStaff.lastLoginIp = clientIp;
      dbStaff.lastLoginLocation = clientLocation.formatted;
      dbStaff.lastUnlockedAt = new Date();
      dbStaff.lastActiveAt = new Date();
      await dbStaff.save();
    }

    if (latestReg && latestReg._id) {
      try {
        const { Registration: TargetReg } = resolveModelsForEvent(latestReg.programId);
        await TargetReg.updateOne(
          { _id: latestReg._id },
          {
            $set: {
              lastLoginAt: new Date(),
              lastLoginIp: clientIp,
              lastLoginLocation: clientLocation.formatted
            }
          }
        ).catch(() => {});
      } catch (_) {}
    }

    sendSecurityAlert({
      type: `${role}_CLERK_LOGIN`,
      severity: role === 'SUPER_ADMIN' ? 'INFO' : (role === 'EVENT_ADMIN' ? 'HIGH' : 'INFO'),
      actorPhone: tokenPayload.phone,
      actorName: displayName,
      actorRole: role,
      ip: clientIp,
      location: clientLocation,
      userAgent: req.headers['user-agent'],
      targetUrl,
      details: `${displayName} (${role}) signed in via Clerk (${cleanEmail || cleanPhone}) from ${clientLocation.formatted} (IP: ${clientIp}).`
    }).catch(() => {});

    const session = createSessionToken(tokenPayload);

    const cookieOpts = {
      httpOnly: true,
      secure: env.APP_ENV === 'production',
      sameSite: 'lax',
      maxAge: session.expiresInSeconds * 1000
    };

    res.cookie('edkl_session', session.token, cookieOpts);
    if (role === 'SUPER_ADMIN') {
      res.cookie('edkl_krishna_token', session.token, cookieOpts);
    } else if (role === 'EVENT_ADMIN') {
      res.cookie('edkl_vidura_token', session.token, cookieOpts);
    } else if (role === 'STAFF') {
      res.cookie('edkl_karna_token', session.token, cookieOpts);
    }

    return res.json({
      success: true,
      token: session.token,
      role,
      user: {
        identifier: tokenPayload.identifier,
        email: tokenPayload.email,
        phone: tokenPayload.phone,
        name: displayName,
        totalEvents: userRegs.length,
        role,
        userId: tokenPayload.userId,
        eventAccessMode: tokenPayload.eventAccessMode || 'ALL',
        assignedEvents: tokenPayload.assignedEvents || [],
        features: tokenPayload.features || {},
        effectiveFeatures: tokenPayload.features || {},
        activeTempFeatures: effectiveSnapshot?.activeTempFeatures || {},
        accessMode: dbStaff?.accessMode || 'PERMANENT',
        accessStartsAt: dbStaff?.accessStartsAt || null,
        accessExpiresAt: dbStaff?.accessExpiresAt || null,
        allowedLoginMethods: dbStaff?.allowedLoginMethods || {},
        unlockedUntil: tokenPayload.unlockedUntil,
        sessionExpiresAt: tokenPayload.sessionExpiresAt,
        ip: clientIp,
        location: clientLocation.formatted
      },
      expiresAt: session.expiresAt
    });
  } catch (err) {
    console.error('[clerkLogin Error]:', err);
    return res.status(500).json({ error: 'Server error processing Clerk authentication.', details: err.message });
  }
};

/**
 * POST /api/auth/email-password
 * Email & Password authentication connected with Clerk backend API (CLERK_SECRET_KEY)
 */
export const emailPasswordLogin = async (req, res) => {
  try {
    const { email: rawEmail, password } = req.body;
    const cleanEmail = String(rawEmail || '').trim().toLowerCase();

    if (!cleanEmail || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const dbStaffPrecheck = await StaffUser.findOne({ email: cleanEmail });
    if (dbStaffPrecheck && !isSuperAdminEmail(cleanEmail)) {
      const win = evaluateAccessWindow(dbStaffPrecheck);
      if (!win.allowed) {
        return res.status(403).json({ error: win.message, code: win.reason });
      }
      const methodCheck = checkLoginMethodAllowed(dbStaffPrecheck, 'emailPassword');
      if (!methodCheck.allowed) {
        return res.status(403).json({ error: methodCheck.error, code: 'LOGIN_METHOD_DISABLED' });
      }
    }

    if (env.CLERK_SECRET_KEY) {
      try {
        const clerkRes = await fetch(`https://api.clerk.com/v1/users?email_address=${encodeURIComponent(cleanEmail)}`, {
          headers: { Authorization: `Bearer ${env.CLERK_SECRET_KEY}` }
        });
        const clerkUsers = await clerkRes.json();

        if (Array.isArray(clerkUsers) && clerkUsers.length > 0) {
          const clerkUser = clerkUsers[0];

          if (!clerkUser.password_enabled) {
            return res.status(400).json({
              error: 'This account was created with Google Sign-In and has no password set in Clerk. Please click "Continue with Google" below.'
            });
          }

          const verifyRes = await fetch(`https://api.clerk.com/v1/users/${clerkUser.id}/verify_password`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${env.CLERK_SECRET_KEY}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ password })
          });
          const verifyData = await verifyRes.json();

          if (verifyRes.ok && verifyData.verified === true) {
            req.body = {
              email: cleanEmail,
              phone: clerkUser.phone_numbers?.[0]?.phone_number || '',
              name: `${clerkUser.first_name || ''} ${clerkUser.last_name || ''}`.trim(),
              clerkId: clerkUser.id
            };
            return clerkLogin(req, res);
          } else {
            return res.status(401).json({ error: 'Incorrect email or password. Please try again.' });
          }
        }
      } catch (clerkErr) {
        console.error('[Clerk Password Verify Error]:', clerkErr.message);
      }
    }

    const dbStaff = await StaffUser.findOne({ email: cleanEmail, status: 'ACTIVE' });
    const isSuper = isSuperAdminEmail(cleanEmail);

    if (!dbStaff && !isSuper) {
      return res.status(401).json({ error: 'No account found with this email. Please check your email or use Mobile OTP.' });
    }

    return res.status(401).json({ error: 'Incorrect password. Please check your credentials or reset your password in Clerk.' });
  } catch (err) {
    console.error('[emailPasswordLogin Error]:', err);
    return res.status(500).json({ error: 'Server error processing email login.', details: err.message });
  }
};

/**
 * GET /api/auth/me
 * Validate current active session & live sync dynamic features, temporary access timing, and event scope
 */
export const getMe = async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    const bearerToken = authHeader ? authHeader.replace(/^Bearer\s+/i, '').trim() : '';
    let cookieToken =
      req.cookies?.edkl_krishna_token ||
      req.cookies?.edkl_vidura_token ||
      req.cookies?.edkl_karna_token ||
      req.cookies?.edkl_session;
    if (!cookieToken && req.headers?.cookie) {
      const match = req.headers.cookie.match(/(?:^|;\s*)(?:edkl_krishna_token|edkl_vidura_token|edkl_karna_token|edkl_session)=([^;]*)/);
      if (match) cookieToken = decodeURIComponent(match[1]);
    }
    const token = bearerToken || cookieToken;

    if (!token) {
      return res.status(401).json({ authenticated: false, error: 'No active session.' });
    }

    const decoded = verifySessionToken(token);
    if (!decoded) {
      return res.status(401).json({ authenticated: false, error: 'Session expired or invalid.' });
    }

    const cleanPhone = String(decoded.phone || decoded.identifier || '').replace(/\D/g, '').slice(-10);
    const cleanEmail = String(decoded.email || (String(decoded.identifier || '').includes('@') ? decoded.identifier : '')).trim().toLowerCase();
    const isSuper = isSuperAdminPhone(cleanPhone) || isSuperAdminEmail(cleanEmail);

    let activeTempFeatures = {};
    let featureConfig = null;

    if (mongoose.connection.readyState === 1) {
      try {
        const dbStaff = await findStaffForAuth({
          userId: decoded.userId,
          phone: cleanPhone,
          email: cleanEmail
        });

        if (decoded.userId && !dbStaff && !isSuper) {
          return res.status(401).json({
            authenticated: false,
            code: 'ACCOUNT_REMOVED',
            error: 'Your account has been removed. Please sign in again.'
          });
        }

        if (dbStaff) {
          const dbIsSuper = isSuperAdminPhone(dbStaff.phone) || isSuperAdminEmail(dbStaff.email);
          if (!dbIsSuper && decoded.tokenVersion && (dbStaff.tokenVersion || 1) !== Number(decoded.tokenVersion)) {
            return res.status(401).json({
              authenticated: false,
              code: 'SESSION_REVOKED',
              error: 'Your session was revoked by Super Administrator.'
            });
          }

          if (!dbIsSuper) {
            const win = evaluateAccessWindow(dbStaff);
            if (!win.allowed) {
              return res.status(403).json({
                authenticated: false,
                code: win.reason,
                error: win.message
              });
            }
          }

          const snapshot = await resolveUserAccessSnapshot(dbStaff.toObject ? dbStaff.toObject() : dbStaff);
          const rawAssigned = Array.isArray(dbStaff.assignedEvents) ? dbStaff.assignedEvents : [];
          const eventAccessMode = dbStaff.eventAccessMode || (rawAssigned.length > 0 && !rawAssigned.includes('all') ? 'SELECTED' : 'ALL');

          decoded.userId = String(dbStaff._id);
          decoded.features = snapshot.effectiveFeatures;
          decoded.effectiveFeatures = snapshot.effectiveFeatures;
          activeTempFeatures = snapshot.activeTempFeatures;
          decoded.assignedEvents = rawAssigned;
          decoded.eventAccessMode = eventAccessMode;
          decoded.accessMode = dbStaff.accessMode || 'PERMANENT';
          decoded.accessStartsAt = dbStaff.accessStartsAt || null;
          decoded.accessExpiresAt = dbStaff.accessExpiresAt || null;
          decoded.allowedLoginMethods = dbStaff.allowedLoginMethods || {};
          if (dbStaff.name) decoded.name = dbStaff.name;
          if (dbStaff.phone) decoded.phone = dbStaff.phone;
          if (dbStaff.email) decoded.email = dbStaff.email;
          if (dbStaff.role) {
            decoded.role = dbIsSuper
              ? 'SUPER_ADMIN'
              : (dbStaff.role === 'SUPER_ADMIN' ? 'EVENT_ADMIN' : dbStaff.role);
          }
        }
      } catch (err) {
        console.error('[getMe Staff Sync Error]:', err);
      }
    }

    if (isSuper) {
      decoded.role = 'SUPER_ADMIN';
      const superStaff = await ensureSuperAdminStaffUser();
      if (superStaff) {
        const snapshot = await resolveUserAccessSnapshot(superStaff.toObject ? superStaff.toObject() : superStaff);
        decoded.userId = String(superStaff._id);
        decoded.features = snapshot.effectiveFeatures;
        decoded.effectiveFeatures = snapshot.effectiveFeatures;
        if (!decoded.name || decoded.name.startsWith('Attendee (') || decoded.name === 'Staff Member') {
          decoded.name = superStaff.name || 'Super Administrator';
        }
      }
    } else if (decoded.role === 'SUPER_ADMIN') {
      decoded.role = 'EVENT_ADMIN';
    }

    if (['STAFF', 'EVENT_ADMIN', 'SUPER_ADMIN'].includes(decoded.role)) {
      featureConfig = await getCombinedFeatureCatalog();
    }

    let userRegistrations = [];
    if (cleanPhone || cleanEmail) {
      userRegistrations = await findRegistrationsForUser({ phone: cleanPhone, email: cleanEmail });
    }
    const latestReg = userRegistrations[0] || null;

    if (latestReg && !decoded.inquiryId) {
      decoded.inquiryId = latestReg.inquiryId || '';
    }

    return res.json({
      authenticated: true,
      user: {
        ...decoded,
        activeTempFeatures,
        registrations: userRegistrations.map((r) => ({
          inquiryId: r.inquiryId,
          programId: r.programId,
          programName: r.programName || r.event || 'Ek Duje Ke Liye',
          programDate: r.programDate,
          status: r.status,
          paymentStatus: r.paymentStatus,
          husbandName: r.husbandName || r.husband?.name,
          wifeName: r.wifeName || r.wife?.name,
          createdAt: r.createdAt
        })),
        activePass: latestReg?.inquiryId ? {
          inquiryId: latestReg.inquiryId,
          programId: latestReg.programId,
          status: latestReg.status
        } : null,
        totalEvents: userRegistrations.length
      },
      ...(featureConfig ? {
        featureCatalog: featureConfig.catalog,
        globalFeatureFlags: featureConfig.globalFeatureFlags
      } : {})
    });
  } catch (err) {
    return res.status(401).json({ authenticated: false, error: 'Session validation error.' });
  }
};

/**
 * POST /api/auth/logout
 * Log out and clear session cookie
 */
export const logout = async (req, res) => {
  const cookieOpts = {
    httpOnly: true,
    secure: env.APP_ENV === 'production',
    sameSite: 'lax'
  };
  res.clearCookie('edkl_krishna_token', cookieOpts);
  res.clearCookie('edkl_vidura_token', cookieOpts);
  res.clearCookie('edkl_karna_token', cookieOpts);
  res.clearCookie('edkl_session', cookieOpts);
  return res.json({ success: true, message: 'Logged out successfully.' });
};
