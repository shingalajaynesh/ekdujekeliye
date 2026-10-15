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
import { env, isAuthorizedStaffPhone, isAuthorizedAdminPhone, isSuperAdminPhone } from '../../config/env.js';
import { ensureSuperAdminStaffUser } from '../staff/staffUser.service.js';
import { sendSecurityAlert } from '../../services/securityAlert.service.js';
import mongoose from 'mongoose';

/**
 * POST /api/auth/otp/send
 * Request 6-digit WhatsApp OTP
 */
export const sendOtp = async (req, res) => {
  try {
    const { phone, purpose = 'ATTENDEE_LOGIN' } = req.body;

    if (!phone) {
      return res.status(400).json({ error: 'Mobile number is required.' });
    }

    const digits = String(phone).replace(/\D/g, '');
    const cleanPhone = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;

    if (cleanPhone.length !== 10 || !/^[6-9]\d{9}$/.test(cleanPhone)) {
      return res.status(400).json({ error: 'Please enter a valid 10-digit Indian mobile number.' });
    }

    // Strict Authorization: Verify phone number eligibility for privileged roles
    if (purpose === 'SUPER_ADMIN_LOGIN') {
      if (!isSuperAdminPhone(cleanPhone)) {
        // High Warning Security Alert: Unauthorized attempt to request OTP for Super Admin
        sendSecurityAlert({
          type: 'UNAUTHORIZED_SUPER_ADMIN_ACCESS_ATTEMPT',
          severity: 'CRITICAL',
          actorPhone: cleanPhone,
          actorRole: 'INTRUDER',
          ip: req.ip || req.headers['x-forwarded-for'],
          userAgent: req.headers['user-agent'],
          targetUrl: req.originalUrl,
          details: `Unauthorized mobile number (+91 ${cleanPhone}) attempted to request OTP for Super Administrator Portal.`
        }).catch(() => {});

        const errorMsg = 'Access Denied: Super Administrator access is strictly reserved for +91 8320594829.';
        return res.status(403).json({
          error: errorMsg,
          message: errorMsg
        });
      }
    } else if (purpose === 'STAFF_LOGIN' || purpose === 'ADMIN_LOGIN') {
      const dbStaff = await StaffUser.findOne({ phone: cleanPhone, status: 'ACTIVE' });
      const isEnvStaff = isAuthorizedStaffPhone(cleanPhone);
      const isEnvAdmin = isAuthorizedAdminPhone(cleanPhone);
      if (!dbStaff && !isEnvStaff && !isEnvAdmin) {
        const errorMsg = 'This mobile number is not authorized or registered for Staff or Admin access. Please contact your Administrator to register your account.';
        return res.status(403).json({
          error: errorMsg,
          message: errorMsg
        });
      }
    }

    const normalizedIdentifier = `91${cleanPhone}`;

    // Rate-limit: Check if an active OTP was already generated in the last 45 seconds
    const recentOtp = await OtpVerification.findOne({
      identifier: normalizedIdentifier,
      purpose,
      createdAt: { $gte: new Date(Date.now() - 45 * 1000) }
    }).sort({ createdAt: -1 });

    if (recentOtp) {
      return res.status(429).json({
        error: 'Please wait 45 seconds before requesting another OTP.'
      });
    }

    // Invalidate prior pending OTPs for this phone & purpose
    await OtpVerification.deleteMany({
      identifier: normalizedIdentifier,
      purpose
    });

    const otp = generateOtp();
    const otpHash = hashOtp(otp);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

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
        error: dispatchResult.error || 'Failed to dispatch WhatsApp verification code. Please check that WhatsApp is active on this phone number.'
      });
    }

    const responsePayload = {
      success: true,
      message: `A 6-digit verification code was sent to WhatsApp (+${normalizedIdentifier.replace(/(\d{2})(\d{4})\d{4}(\d{2})/, '$1 $2****$3')}).`,
      expiresInSeconds: 600
    };

    return res.json(responsePayload);
  } catch (err) {
    console.error('[sendOtp Error]:', err);
    return res.status(500).json({ error: 'Server error sending verification code.', details: err.message });
  }
};

/**
 * POST /api/auth/otp/verify
 * Verify OTP and issue 21-day JWT Session Token
 */
export const verifyOtp = async (req, res) => {
  try {
    const { phone, otp, purpose = 'ATTENDEE_LOGIN' } = req.body;

    if (!phone || !otp) {
      return res.status(400).json({ error: 'Mobile number and 6-digit OTP code are required.' });
    }

    const cleanOtp = String(otp).trim();
    if (cleanOtp.length !== 6 || !/^\d{6}$/.test(cleanOtp)) {
      return res.status(400).json({ error: 'Verification code must be 6 digits.' });
    }

    const digits = String(phone).replace(/\D/g, '');
    const cleanPhone = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
    const normalizedIdentifier = `91${cleanPhone}`;

    let record = await OtpVerification.findOne({
      identifier: normalizedIdentifier,
      purpose,
      isVerified: false,
      expiresAt: { $gt: new Date() }
    }).sort({ createdAt: -1 });

    // Fallback: search for any unverified, unexpired OTP for this identifier if purpose didn't match strictly
    if (!record) {
      record = await OtpVerification.findOne({
        identifier: normalizedIdentifier,
        isVerified: false,
        expiresAt: { $gt: new Date() }
      }).sort({ createdAt: -1 });
    }

    // Idempotent grace window: If this code was already verified within the last 45 seconds (e.g. parallel requests or rapid re-clicks), treat as verified!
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

      // Mark verified and keep document updated for 45s idempotent duplicate protection
      record.isVerified = true;
      record.updatedAt = new Date();
      await record.save();
      await OtpVerification.deleteMany({
        identifier: normalizedIdentifier,
        _id: { $ne: record._id }
      });
    }

    // Determine user role and enforce authorization checks (Check MongoDB StaffUser + static fallback)
    let dbStaff = await StaffUser.findOne({ phone: cleanPhone, status: 'ACTIVE' });
    if (!dbStaff && isSuperAdminPhone(cleanPhone)) {
      dbStaff = await ensureSuperAdminStaffUser();
    }
    const isEnvStaff = isAuthorizedStaffPhone(cleanPhone);
    const isEnvAdmin = isAuthorizedAdminPhone(cleanPhone);

    const effectivePurpose = record.purpose || purpose;
    let role = 'ATTENDEE';
    if (isSuperAdminPhone(cleanPhone)) {
      role = 'SUPER_ADMIN';
    } else if (effectivePurpose === 'SUPER_ADMIN_LOGIN' || purpose === 'SUPER_ADMIN_LOGIN') {
      if (!isSuperAdminPhone(cleanPhone)) {
        return res.status(403).json({
          error: 'Access Denied: Only the authorized Super Administrator (+91 8320594829) can log in as Super Admin.'
        });
      }
      role = 'SUPER_ADMIN';
    } else if (effectivePurpose === 'STAFF_LOGIN' || effectivePurpose === 'ADMIN_LOGIN' || purpose === 'STAFF_LOGIN' || purpose === 'ADMIN_LOGIN') {
      if (!dbStaff && !isEnvStaff && !isEnvAdmin) {
        return res.status(403).json({ error: 'This mobile number is not authorized for Staff or Admin access.' });
      }
      if (effectivePurpose === 'STAFF_LOGIN' || purpose === 'STAFF_LOGIN') {
        role = dbStaff ? dbStaff.role : 'STAFF';
      } else if (dbStaff) {
        role = (dbStaff.role === 'SUPER_ADMIN' && !isSuperAdminPhone(cleanPhone)) ? 'EVENT_ADMIN' : dbStaff.role;
      } else if (isSuperAdminPhone(cleanPhone)) {
        role = 'SUPER_ADMIN';
      } else {
        role = 'EVENT_ADMIN';
      }
    }

    // Lookup attendee records across primary and dedicated databases
    const userRegs = await findRegistrationsForUser({ phone: cleanPhone });
    const latestReg = userRegs[0] || null;

    let displayName = isSuperAdminPhone(cleanPhone)
      ? (dbStaff?.name || 'Super Administrator')
      : (dbStaff
          ? dbStaff.name
          : (latestReg
              ? `${latestReg.husbandName || ''} & ${latestReg.wifeName || ''} ${latestReg.surname || ''}`.trim()
              : (purpose === 'STAFF_LOGIN' ? 'Event Staff' : purpose === 'ADMIN_LOGIN' ? 'Event Administrator' : `Attendee (+91 ${cleanPhone.slice(0, 5)} ${cleanPhone.slice(5)})`)));

    const tokenPayload = {
      role,
      identifier: normalizedIdentifier,
      phone: cleanPhone,
      email: dbStaff?.email || latestReg?.email || latestReg?.partner1?.email || '',
      name: displayName,
      inquiryId: latestReg?.inquiryId || ''
    };

    if (dbStaff) {
      tokenPayload.userId = String(dbStaff._id);
      tokenPayload.assignedEvents = dbStaff.assignedEvents || [];
      tokenPayload.features = dbStaff.features || {};
      tokenPayload.unlockedUntil = Math.floor(Date.now() / 1000) + (24 * 60 * 60);
      tokenPayload.sessionExpiresAt = Math.floor(Date.now() / 1000) + (21 * 24 * 60 * 60);

      dbStaff.lastLoginAt = new Date();
      dbStaff.lastUnlockedAt = new Date();
      await dbStaff.save();
    }

    const session = createSessionToken(tokenPayload);

    // Set secure HTTP-only session cookie
    res.cookie('edkl_session', session.token, {
      httpOnly: true,
      secure: env.APP_ENV === 'production',
      sameSite: 'lax',
      maxAge: session.expiresInSeconds * 1000
    });

    // Security Telemetry & High Warning Trigger: Dispatch WhatsApp alert to 8320594829 and record AuditLog
    if (role === 'SUPER_ADMIN') {
      sendSecurityAlert({
        type: 'SUPER_ADMIN_PORTAL_LOGIN',
        severity: 'INFO',
        actorPhone: cleanPhone,
        actorName: displayName,
        actorRole: 'SUPER_ADMIN',
        ip: req.ip || req.headers['x-forwarded-for'],
        userAgent: req.headers['user-agent'],
        targetUrl: '/1177/krishna',
        details: 'Super Administrator authenticated via WhatsApp OTP.'
      }).catch(() => {});
    } else if (role === 'EVENT_ADMIN') {
      sendSecurityAlert({
        type: 'EVENT_ADMIN_PORTAL_LOGIN',
        severity: 'HIGH',
        actorPhone: cleanPhone,
        actorName: displayName,
        actorRole: 'EVENT_ADMIN',
        ip: req.ip || req.headers['x-forwarded-for'],
        userAgent: req.headers['user-agent'],
        targetUrl: '/0703/vidura',
        details: `Event Administrator logged in from IP ${req.ip || req.headers['x-forwarded-for'] || 'unknown'}.`
      }).catch(() => {});
    } else if (role === 'STAFF') {
      sendSecurityAlert({
        type: 'STAFF_PORTAL_LOGIN',
        severity: 'INFO',
        actorPhone: cleanPhone,
        actorName: displayName,
        actorRole: 'STAFF',
        ip: req.ip || req.headers['x-forwarded-for'],
        userAgent: req.headers['user-agent'],
        targetUrl: '/0703/karna',
        details: `Staff member logged in for gate operations.`
      }).catch(() => {});
    }

    return res.json({
      success: true,
      token: session.token,
      role,
      user: {
        identifier: normalizedIdentifier,
        phone: cleanPhone,
        name: displayName,
        email: session.payload.email,
        totalEvents: userRegs.length,
        role,
        userId: tokenPayload.userId,
        assignedEvents: tokenPayload.assignedEvents || [],
        features: tokenPayload.features || {},
        unlockedUntil: tokenPayload.unlockedUntil,
        sessionExpiresAt: tokenPayload.sessionExpiresAt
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
 * Google One-Tap & OAuth Sign-In (Free Forever)
 */
export const googleLogin = async (req, res) => {
  try {
    const { credential } = req.body;
    if (!credential) {
      return res.status(400).json({ error: 'Google credential token is required.' });
    }

    // Verify Google ID Token via Google's tokeninfo API (Lightweight, zero extra npm dependencies)
    const googleVerifyUrl = `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`;
    const googleRes = await fetch(googleVerifyUrl);
    const googleData = await googleRes.json();

    if (!googleRes.ok || !googleData.email || googleData.email_verified !== 'true') {
      return res.status(401).json({ error: 'Invalid or unverified Google account.' });
    }

    const email = googleData.email.toLowerCase().trim();
    const googleName = googleData.name || 'Google User';

    // Lookup matching registration in databases
    const userRegs = await findRegistrationsForUser({ email });
    const latestReg = userRegs[0] || null;

    const displayName = latestReg
      ? `${latestReg.husbandName || ''} & ${latestReg.wifeName || ''} ${latestReg.surname || ''}`.trim()
      : googleName;

    const session = createSessionToken({
      role: 'ATTENDEE',
      identifier: email,
      phone: latestReg?.phoneNumber || '',
      email,
      name: displayName,
      inquiryId: latestReg?.inquiryId || ''
    });

    res.cookie('edkl_session', session.token, {
      httpOnly: true,
      secure: env.APP_ENV === 'production',
      sameSite: 'lax',
      maxAge: session.expiresInSeconds * 1000
    });

    return res.json({
      success: true,
      token: session.token,
      role: 'ATTENDEE',
      user: {
        identifier: email,
        email,
        phone: latestReg?.phoneNumber || '',
        name: displayName,
        picture: googleData.picture || null,
        totalEvents: userRegs.length
      },
      expiresAt: session.expiresAt
    });
  } catch (err) {
    console.error('[googleLogin Error]:', err);
    return res.status(500).json({ error: 'Server error processing Google sign-in.', details: err.message });
  }
};

/**
 * GET /api/auth/me
 * Validate current active session
 */
export const getMe = async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    const bearerToken = authHeader ? authHeader.replace(/^Bearer\s+/i, '').trim() : '';
    let cookieToken = req.cookies?.edkl_session;
    if (!cookieToken && req.headers?.cookie) {
      const match = req.headers.cookie.match(/(?:^|;\s*)edkl_session=([^;]*)/);
      if (match) cookieToken = decodeURIComponent(match[1]);
    }
    const token = bearerToken || cookieToken;

    if (!token) {
      return res.status(401).json({ authenticated: false, error: 'No active session.' });
    }

    // Admin / Staff direct master password token support
    if (token === env.SUPER_ADMIN_PASSWORD || token === env.ADMIN_PASSWORD) {
      return res.json({
        authenticated: true,
        user: {
          role: token === env.SUPER_ADMIN_PASSWORD ? 'SUPER_ADMIN' : 'EVENT_ADMIN',
          identifier: 'admin',
          name: 'Administrator'
        }
      });
    }

    if (env.STAFF_PASSWORD && token === env.STAFF_PASSWORD) {
      return res.json({
        authenticated: true,
        user: {
          role: 'STAFF',
          identifier: 'staff',
          name: 'Event Staff'
        }
      });
    }

    const decoded = verifySessionToken(token);
    if (!decoded) {
      return res.status(401).json({ authenticated: false, error: 'Session expired or invalid.' });
    }

    const cleanPhone = String(decoded.phone || decoded.identifier || '').replace(/\D/g, '').slice(-10);

    // Sync latest features, assigned events, and role from StaffUser in database
    if (cleanPhone && mongoose.connection.readyState === 1) {
      try {
        const dbStaff = await StaffUser.findOne({ phone: cleanPhone, status: 'ACTIVE' }).lean();
        if (dbStaff) {
          decoded.userId = String(dbStaff._id);
          decoded.features = dbStaff.features || {};
          decoded.assignedEvents = dbStaff.assignedEvents || [];
          if (dbStaff.name) decoded.name = dbStaff.name;
          if (dbStaff.role) {
            decoded.role = isSuperAdminPhone(cleanPhone)
              ? 'SUPER_ADMIN'
              : (dbStaff.role === 'SUPER_ADMIN' ? 'EVENT_ADMIN' : dbStaff.role);
          }
        }
      } catch (err) {
        console.error('[getMe Staff Sync Error]:', err);
      }
    }

    // Strict Super Admin phone guard: authoritative phones can hold SUPER_ADMIN session
    if (isSuperAdminPhone(cleanPhone)) {
      decoded.role = 'SUPER_ADMIN';
      const superStaff = await ensureSuperAdminStaffUser();
      if (superStaff) {
        decoded.userId = String(superStaff._id);
        if (!decoded.name || decoded.name.startsWith('Attendee (') || decoded.name === 'Staff Member') {
          decoded.name = superStaff.name || 'Super Administrator';
        }
      }
    } else if (decoded.role === 'SUPER_ADMIN') {
      decoded.role = 'EVENT_ADMIN';
    }

    // Query registrations across both primary DB and old DB (getOct25Database)
    const cleanEmail = decoded.email || (String(decoded.identifier || '').includes('@') ? decoded.identifier : '');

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
        registrations: userRegistrations.map(r => ({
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
      }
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
  res.clearCookie('edkl_session', {
    httpOnly: true,
    secure: env.APP_ENV === 'production',
    sameSite: 'lax'
  });
  return res.json({ success: true, message: 'Logged out successfully.' });
};
