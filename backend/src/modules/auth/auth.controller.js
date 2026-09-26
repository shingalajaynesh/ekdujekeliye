import {
  generateOtp,
  hashOtp,
  createSessionToken,
  verifySessionToken,
  sendWhatsappOtpMessage,
  findRegistrationsForUser
} from './auth.service.js';
import { OtpVerification } from '../../models/OtpVerification.js';
import { env, isAuthorizedStaffPhone, isAuthorizedAdminPhone } from '../../config/env.js';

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
    if (purpose === 'STAFF_LOGIN' && !isAuthorizedStaffPhone(cleanPhone)) {
      return res.status(403).json({
        error: 'This mobile number is not authorized for Event Staff access.'
      });
    }

    if (purpose === 'ADMIN_LOGIN' && !isAuthorizedAdminPhone(cleanPhone)) {
      return res.status(403).json({
        error: 'This mobile number is not authorized for Event Administrator access.'
      });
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

    const responsePayload = {
      success: true,
      message: `A 6-digit verification code was sent to WhatsApp (+${normalizedIdentifier.replace(/(\d{2})(\d{4})\d{4}(\d{2})/, '$1 $2****$3')}).`,
      expiresInSeconds: 600
    };

    if (dispatchResult.mockOtp) {
      responsePayload.mockOtp = dispatchResult.mockOtp;
    }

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

    const record = await OtpVerification.findOne({
      identifier: normalizedIdentifier,
      purpose,
      isVerified: false,
      expiresAt: { $gt: new Date() }
    }).sort({ createdAt: -1 });

    if (!record) {
      return res.status(400).json({ error: 'Verification code expired or not found. Please request a new code.' });
    }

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

    // Mark verified and clean up
    record.isVerified = true;
    await record.save();
    await OtpVerification.deleteMany({ identifier: normalizedIdentifier, purpose });

    // Determine user role and enforce authorization checks
    let role = 'ATTENDEE';
    if (purpose === 'STAFF_LOGIN') {
      if (!isAuthorizedStaffPhone(cleanPhone)) {
        return res.status(403).json({ error: 'This mobile number is not authorized for Event Staff access.' });
      }
      role = 'STAFF';
    }
    if (purpose === 'ADMIN_LOGIN') {
      if (!isAuthorizedAdminPhone(cleanPhone)) {
        return res.status(403).json({ error: 'This mobile number is not authorized for Event Administrator access.' });
      }
      role = 'EVENT_ADMIN';
    }

    // Lookup attendee records across primary and dedicated databases
    const userRegs = await findRegistrationsForUser({ phone: cleanPhone });
    const latestReg = userRegs[0] || null;

    const displayName = latestReg
      ? `${latestReg.husbandName || ''} & ${latestReg.wifeName || ''} ${latestReg.surname || ''}`.trim()
      : `Attendee (+91 ${cleanPhone.slice(0, 5)} ${cleanPhone.slice(5)})`;

    const session = createSessionToken({
      role,
      identifier: normalizedIdentifier,
      phone: cleanPhone,
      email: latestReg?.email || latestReg?.partner1?.email || '',
      name: displayName,
      inquiryId: latestReg?.inquiryId || ''
    });

    // Set secure HTTP-only session cookie
    res.cookie('edkl_session', session.token, {
      httpOnly: true,
      secure: env.APP_ENV === 'production',
      sameSite: 'lax',
      maxAge: session.expiresInSeconds * 1000
    });

    return res.json({
      success: true,
      token: session.token,
      role,
      user: {
        identifier: normalizedIdentifier,
        phone: cleanPhone,
        name: displayName,
        email: session.payload.email,
        totalEvents: userRegs.length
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

    return res.json({
      authenticated: true,
      user: decoded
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
