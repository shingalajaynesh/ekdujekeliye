import { apiClient } from '../services/apiClient';

/**
 * Utility functions for Fast Biometric (Face ID / Fingerprint / Passkeys) and Quick PIN Authentication
 */

function bufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

function randomBuffer(length = 32): ArrayBuffer {
  const arr = new Uint8Array(length);
  if (typeof window !== 'undefined' && window.crypto) {
    window.crypto.getRandomValues(arr);
  }
  return arr.buffer as ArrayBuffer;
}

/**
 * Checks if the user's device/browser supports WebAuthn / Passkeys (Face ID / Touch ID / Fingerprint)
 */
export function isBiometricsSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.PublicKeyCredential &&
    typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function'
  );
}

/**
 * Register device Face ID / Fingerprint for the currently authenticated staff account
 */
export async function registerDeviceBiometrics(phone: string): Promise<{ success: boolean; message: string }> {
  if (typeof window === 'undefined' || !window.PublicKeyCredential) {
    throw new Error('Biometric authentication is not supported on this browser or device.');
  }

  const cleanPhone = phone ? String(phone).replace(/\D/g, '').slice(-10) : 'staff';
  const challenge = randomBuffer(32);
  const userIdBuffer = new TextEncoder().encode(cleanPhone).buffer as ArrayBuffer;

  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: {
        name: 'Ek Duje Ke Liye Operations',
        id: window.location.hostname
      },
      user: {
        id: userIdBuffer,
        name: cleanPhone,
        displayName: `Staff (+91 ${cleanPhone})`
      },
      pubKeyCredParams: [
        { alg: -7, type: 'public-key' },  // ES256
        { alg: -257, type: 'public-key' } // RS256
      ],
      authenticatorSelection: {
        userVerification: 'preferred',
        residentKey: 'preferred'
      },
      timeout: 60000
    }
  })) as PublicKeyCredential | null;

  if (!credential) {
    throw new Error('Biometric registration was cancelled.');
  }

  const rawIdBase64 = bufferToBase64(credential.rawId);
  const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  let deviceLabel = 'Mobile Biometrics';
  if (/iPhone|iPad/i.test(userAgent)) deviceLabel = 'Apple Face ID / Touch ID';
  else if (/Android/i.test(userAgent)) deviceLabel = 'Android Fingerprint / Face';
  else if (/Macintosh/i.test(userAgent)) deviceLabel = 'Mac Touch ID';
  else if (/Windows/i.test(userAgent)) deviceLabel = 'Windows Hello';

  const res = await apiClient<{ success: boolean; message: string }>('/api/staff/passkey/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      phone: cleanPhone,
      credentialId: credential.id,
      publicKey: rawIdBase64,
      deviceLabel
    })
  });

  return res;
}

/**
 * Fast 1-second biometric unlock via Face ID or Fingerprint
 */
export async function unlockWithBiometrics(phone: string): Promise<{
  success: boolean;
  token: string;
  user: any;
  message: string;
}> {
  if (typeof window === 'undefined' || !window.PublicKeyCredential) {
    throw new Error('Biometric authentication is not supported on this browser or device.');
  }

  const cleanPhone = String(phone).replace(/\D/g, '').slice(-10);
  if (!cleanPhone) {
    throw new Error('Phone number is required for biometric lookup.');
  }

  const challenge = randomBuffer(32);
  const assertion = (await navigator.credentials.get({
    publicKey: {
      challenge,
      userVerification: 'preferred',
      timeout: 60000
    }
  })) as PublicKeyCredential | null;

  if (!assertion) {
    throw new Error('Biometric verification cancelled.');
  }

  const res = await apiClient<{ success: boolean; token: string; user: any; message: string }>(
    '/api/staff/passkey/unlock',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: cleanPhone,
        credentialId: assertion.id
      })
    }
  );

  return res;
}

/**
 * Unlock using 4 to 6 digit quick PIN
 */
export async function unlockWithPin(phone: string, pin: string): Promise<{
  success: boolean;
  token: string;
  user: any;
  message: string;
}> {
  const cleanPhone = String(phone).replace(/\D/g, '').slice(-10);
  const res = await apiClient<{ success: boolean; token: string; user: any; message: string }>(
    '/api/staff/quick-pin/unlock',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: cleanPhone,
        pin: String(pin).trim()
      })
    }
  );

  return res;
}

/**
 * Set or update 4 to 6 digit quick PIN for current logged in user
 */
export async function setupQuickPin(pin: string, phone?: string): Promise<{ success: boolean; message: string }> {
  const cleanPhone = phone ? String(phone).replace(/\D/g, '').slice(-10) : '';
  return apiClient<{ success: boolean; message: string }>('/api/staff/quick-pin/set', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin: String(pin).trim(), phone: cleanPhone })
  });
}
