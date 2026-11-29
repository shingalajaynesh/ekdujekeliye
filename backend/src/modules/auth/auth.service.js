import crypto from 'crypto';
import { env, getMetaGraphApiUrl, normalizePhoneNumber, maskSecret } from '../../config/env.js';
import { OtpVerification } from '../../models/OtpVerification.js';
import { Registration } from '../../models/Registration.js';
import { StaffUser } from '../../models/StaffUser.js';
import { getOct25Database } from '../../db/megaEventDb.js';

const AUTH_SECRET = env.STAFF_SESSION_SECRET || 'edkl_secure_jwt_session_secret_2026';
const ATTENDEE_SESSION_EXPIRY_SECONDS = 21 * 24 * 60 * 60; // 21 Days
const STAFF_SESSION_EXPIRY_SECONDS = 48 * 60 * 60; // 48 Hours
const ADMIN_SESSION_EXPIRY_SECONDS = 24 * 60 * 60; // 24 Hours

/**
 * Generate cryptographically secure 6-digit OTP
 */
export function generateOtp() {
  return String(crypto.randomInt(100000, 999999));
}

/**
 * Hash OTP using HMAC SHA-256
 */
export function hashOtp(otp) {
  return crypto.createHmac('sha256', AUTH_SECRET).update(String(otp).trim()).digest('hex');
}

/**
 * Create Signed JWT Session Token
 */
export function createSessionToken({
  role = 'ATTENDEE',
  identifier,
  phone = '',
  email = '',
  name = '',
  inquiryId = '',
  userId = '',
  assignedEvents = [],
  eventAccessMode = 'ALL',
  features = {},
  tokenVersion = 1,
  unlockedUntil = null
}) {
  // 21 Days overall session lifetime for all authenticated users including staff
  const expSeconds = ATTENDEE_SESSION_EXPIRY_SECONDS;

  const nowSec = Math.floor(Date.now() / 1000);
  const payload = {
    role,
    identifier: identifier || phone,
    userId: userId || undefined,
    phone,
    email,
    name,
    inquiryId,
    assignedEvents,
    eventAccessMode,
    features,
    tokenVersion: Number(tokenVersion) || 1,
    unlockedUntil: unlockedUntil || (nowSec + (24 * 60 * 60)), // 24h fast unlock limit
    iat: nowSec,
    exp: nowSec + expSeconds,
    nonce: crypto.randomBytes(8).toString('hex')
  };

  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto.createHmac('sha256', AUTH_SECRET).update(encodedPayload).digest('base64url');

  return {
    token: `${encodedPayload}.${signature}`,
    expiresAt: new Date((nowSec + expSeconds) * 1000),
    expiresInSeconds: expSeconds,
    payload
  };
}

/**
 * Verify Signed JWT Session Token
 */
export function verifySessionToken(token) {
  if (!token) return null;
  const [encodedPayload, signature, ...extra] = String(token).split('.');
  if (!encodedPayload || !signature || extra.length > 0) return null;

  const expectedSignature = crypto.createHmac('sha256', AUTH_SECRET).update(encodedPayload).digest('base64url');
  const suppliedBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSignature);

  if (suppliedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(suppliedBuf, expectedBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
    const nowSec = Math.floor(Date.now() / 1000);
    if (!decoded.exp || decoded.exp <= nowSec) {
      return null;
    }

    // Global session revocation: Immediately kick out any Super Admin sessions issued before 15 Oct 2026
    const MIN_VALID_SUPER_ADMIN_IAT = 1792052400; // 2026-10-15T08:20:00Z
    if (decoded.role === 'SUPER_ADMIN' && (!decoded.iat || decoded.iat < MIN_VALID_SUPER_ADMIN_IAT)) {
      return null;
    }

    return decoded;
  } catch {
    return null;
  }
}

/**
 * Dispatch OTP via WhatsApp (Mock in development/test, Meta Cloud API in production)
 */
export async function sendWhatsappOtpMessage(rawPhone, otp) {
  const digits = String(rawPhone).replace(/\D/g, '');
  const cleanPhone = digits.length === 10 ? `91${digits}` : digits;
  const maskedPhone = cleanPhone.replace(/(\d{4})\d{4}(\d{2})/, '$1****$2');

  // Allow live dispatch if in production OR if recipient is in WHATSAPP_TEST_RECIPIENTS or is an active StaffUser (excluding automated test runners)
  const isTestRunner = typeof process !== 'undefined' && Array.isArray(process.argv) && process.argv.some(arg => typeof arg === 'string' && (arg.includes('tests/') || arg.includes('tests\\')));

  let isStaffMember = false;
  if (!isTestRunner) {
    try {
      const raw10 = digits.slice(-10);
      isStaffMember = Boolean(await StaffUser.exists({ phone: raw10, status: 'ACTIVE' }));
    } catch (_) {}
  }

  const isTestAllowlisted = !isTestRunner && (
    (env.WHATSAPP_TEST_RECIPIENTS && env.WHATSAPP_TEST_RECIPIENTS.includes(cleanPhone)) ||
    isStaffMember
  );
  const shouldMock = (env.WHATSAPP_MODE === 'mock' || env.APP_ENV !== 'production') && !isTestAllowlisted;

  // 1. Development / Mock Mode (only for non-whitelisted test numbers)
  if (shouldMock || !env.WHATSAPP_ACCESS_TOKEN || !env.WHATSAPP_PHONE_NUMBER_ID) {
    console.log(`\n==================================================`);
    console.log(`[WhatsApp Auth OTP MOCK]`);
    console.log(`Recipient: +${cleanPhone} (${maskedPhone})`);
    console.log(`6-Digit OTP Code: >>> ${otp} <<<`);
    console.log(`Validity: 10 Minutes`);
    console.log(`==================================================\n`);

    return {
      success: true,
      mode: 'MOCK',
      message: 'OTP sent in development mode.',
      mockOtp: otp // Returned in dev/test mode for automated verification
    };
  }

  // 2. Production: Dispatch Authentication Template via Meta Graph API
  try {
    const metaUrl = getMetaGraphApiUrl(`${env.WHATSAPP_PHONE_NUMBER_ID}/messages`);

    const sendTemplateWithLang = async (langCode) => {
      const payload = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: cleanPhone,
        type: 'template',
        template: {
          name: 'edkl_auth_otp',
          language: { code: langCode },
          components: [
            {
              type: 'body',
              parameters: [
                { type: 'text', text: otp }
              ]
            },
            {
              type: 'button',
              sub_type: 'url',
              index: '0',
              parameters: [
                { type: 'text', text: otp }
              ]
            }
          ]
        }
      };

      const res = await fetch(metaUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      return { ok: res.ok, status: res.status, data };
    };

    // Primary: en_US
    let result = await sendTemplateWithLang('en_US');

    // Fallback: If language mismatch (Meta error 132001 or 132000), try 'en'
    if (!result.ok && (result.data?.error?.code === 132001 || result.data?.error?.code === 132000)) {
      result = await sendTemplateWithLang('en');
    }

    if (!result.ok || result.data?.error) {
      console.error('[sendWhatsappOtpMessage Error]:', result.data?.error);
      return {
        success: false,
        error: result.data?.error?.message || 'Failed to dispatch WhatsApp OTP.'
      };
    }

    return {
      success: true,
      mode: 'LIVE',
      messageId: result.data.messages?.[0]?.id
    };
  } catch (err) {
    console.error('[sendWhatsappOtpMessage Exception]:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Lookup user registrations across primary and dedicated databases
 */
export async function findRegistrationsForUser({ phone = '', email = '' }) {
  const cleanPhone = phone ? phone.replace(/\D/g, '').slice(-10) : '';
  const cleanEmail = email ? email.trim().toLowerCase() : '';
  const escapedEmail = cleanEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  if (!cleanPhone && !cleanEmail) return [];

  const phoneCandidates = cleanPhone ? [
    cleanPhone,
    `91${cleanPhone}`,
    `+91${cleanPhone}`
  ] : [];

  const orFilter = [];
  if (cleanPhone) {
    orFilter.push(
      { phoneNumber: { $in: phoneCandidates } },
      { 'husband.phone': { $in: phoneCandidates } },
      { 'wife.phone': { $in: phoneCandidates } },
      { 'husband.normalizedPhone': { $in: phoneCandidates } },
      { 'wife.normalizedPhone': { $in: phoneCandidates } },
      { 'partner1.phone': { $in: phoneCandidates } },
      { 'partner2.phone': { $in: phoneCandidates } }
    );
  }
  if (cleanEmail) {
    orFilter.push(
      { email: cleanEmail },
      { 'husband.email': cleanEmail },
      { 'wife.email': cleanEmail },
      { email: { $regex: new RegExp(`^${escapedEmail}$`, 'i') } },
      { 'husband.email': { $regex: new RegExp(`^${escapedEmail}$`, 'i') } },
      { 'wife.email': { $regex: new RegExp(`^${escapedEmail}$`, 'i') } },
      { 'husband.normalizedEmail': { $regex: new RegExp(`^${escapedEmail}$`, 'i') } },
      { 'wife.normalizedEmail': { $regex: new RegExp(`^${escapedEmail}$`, 'i') } },
      { 'partner1.email': { $regex: new RegExp(`^${escapedEmail}$`, 'i') } },
      { 'partner2.email': { $regex: new RegExp(`^${escapedEmail}$`, 'i') } }
    );
  }

  const query = { $or: orFilter, isDeleted: { $ne: true } };

  const [primaryRegs, oct25Regs] = await Promise.all([
    Registration.find(query).sort({ createdAt: -1 }).select('-paymentScreenshot').lean(),
    getOct25Database().Registration.find(query).sort({ createdAt: -1 }).select('-paymentScreenshot').lean().catch(() => [])
  ]);

  const combined = [...primaryRegs, ...oct25Regs];
  const seen = new Set();
  return combined.filter(r => {
    const id = r.inquiryId || String(r._id);
    if (!id || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}
