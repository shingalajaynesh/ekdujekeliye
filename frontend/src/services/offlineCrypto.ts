/**
 * Client-Side Ed25519 Cryptographic QR Verification for Offline PWA Scanner
 */

export function canonicalStringify(obj: any): string {
  if (obj === null || typeof obj !== 'object') {
    return JSON.stringify(obj);
  }
  if (Array.isArray(obj)) {
    return `[${obj.map(item => canonicalStringify(item)).join(',')}]`;
  }
  const sortedKeys = Object.keys(obj).sort();
  const pairs = sortedKeys.map(key => `${JSON.stringify(key)}:${canonicalStringify(obj[key])}`);
  return `{${pairs.join(',')}}`;
}

function base64UrlToUint8Array(base64Url: string): Uint8Array {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function base64ToUint8Array(base64: string): Uint8Array {
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export interface VerifiedPayload {
  v: number;
  eventId: string;
  passId: string;
  version: number;
  issuedAt: number;
  keyId: string;
}

export interface OfflineVerifyResult {
  valid: boolean;
  payload?: VerifiedPayload;
  error?: string;
  message?: string;
}

export async function computeSha256Hex(value: string): Promise<string | null> {
  if (!value || typeof window === 'undefined' || !window.crypto?.subtle) return null;
  try {
    const bytes = new TextEncoder().encode(value.trim());
    const digest = await window.crypto.subtle.digest('SHA-256', bytes.slice().buffer);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    return null;
  }
}

export async function canUseOfflineEd25519(publicKeySpkiBase64: string): Promise<boolean> {
  if (!publicKeySpkiBase64 || typeof window === 'undefined' || !window.crypto?.subtle) return false;

  try {
    const spkiBytes = base64ToUint8Array(publicKeySpkiBase64);
    await window.crypto.subtle.importKey(
      'spki',
      spkiBytes.slice().buffer,
      { name: 'Ed25519' },
      false,
      ['verify']
    );
    return true;
  } catch {
    return false;
  }
}

export async function canUseOfflineCrypto(
  publicKeySpkiBase64: string,
  hasRosterHashes = false
): Promise<{ ready: boolean; method: 'ED25519' | 'SHA256_ROSTER' | 'UNSUPPORTED' }> {
  if (await canUseOfflineEd25519(publicKeySpkiBase64)) {
    return { ready: true, method: 'ED25519' };
  }
  if (hasRosterHashes && typeof window !== 'undefined' && Boolean(window.crypto?.subtle)) {
    return { ready: true, method: 'SHA256_ROSTER' };
  }
  return { ready: false, method: 'UNSUPPORTED' };
}

/**
 * Verify Ed25519 Signed QR Token Offline using cached Public Key and/or server-authenticated roster token digests
 */
export async function verifyQrTokenOffline(
  qrToken: string,
  publicKeySpkiBase64: string,
  roster?: Record<string, { tokenHash?: string | null }>
): Promise<OfflineVerifyResult> {
  const cleanToken = String(qrToken || '').trim();
  if (!cleanToken || !cleanToken.includes('.')) {
    return { valid: false, error: 'INVALID_QR', message: 'Malformed QR code format.' };
  }

  if (!publicKeySpkiBase64 && !roster) {
    return { valid: false, error: 'UNKNOWN_KEY', message: 'Offline public key is missing or not configured for this event.' };
  }

  const parts = cleanToken.split('.');
  if (parts.length !== 2) {
    return { valid: false, error: 'INVALID_QR', message: 'Invalid token structure.' };
  }

  const [encodedPayload, encodedSignature] = parts;

  try {
    const payloadBytes = base64UrlToUint8Array(encodedPayload);
    const signatureBytes = base64UrlToUint8Array(encodedSignature);
    const payloadJson = new TextDecoder().decode(payloadBytes);
    const payload: VerifiedPayload = JSON.parse(payloadJson);

    // Reconstruct canonical data string for deterministic cryptographic comparison
    const canonicalJson = canonicalStringify(payload);
    const canonicalBytes = new TextEncoder().encode(canonicalJson);

    let ed25519Unavailable = !window.crypto || !window.crypto.subtle || !publicKeySpkiBase64;
    if (window.crypto && window.crypto.subtle && publicKeySpkiBase64) {
      try {
        const spkiBytes = base64ToUint8Array(publicKeySpkiBase64);
        const cryptoKey = await window.crypto.subtle.importKey(
          'spki',
          spkiBytes.slice().buffer,
          { name: 'Ed25519' },
          false,
          ['verify']
        );

        const isValid = await window.crypto.subtle.verify(
          'Ed25519',
          cryptoKey,
          signatureBytes.slice().buffer,
          canonicalBytes.slice().buffer
        );

        if (isValid) {
          return { valid: true, payload };
        }
      } catch {
        ed25519Unavailable = true;
      }
    }

    // Fallback: Server-authenticated SHA-256 token digest check for passes issued across ephemeral key rotations
    const expectedHash = payload?.passId ? roster?.[payload.passId]?.tokenHash : null;
    if (expectedHash) {
      const actualHash = await computeSha256Hex(cleanToken);
      if (actualHash && actualHash === expectedHash) {
        return { valid: true, payload };
      }
      if (actualHash && actualHash !== expectedHash) {
        return { valid: false, error: 'INVALID_SIGNATURE', message: 'Signature verification failed. Potential counterfeit pass.' };
      }
    }

    if (ed25519Unavailable) {
      return {
        valid: false,
        error: 'CRYPTO_UNAVAILABLE',
        message: 'Offline secure QR verification is not supported on this browser/device. Connect to the internet or use a supported device.'
      };
    }

    return { valid: false, error: 'INVALID_SIGNATURE', message: 'Signature verification failed. Potential counterfeit pass.' };
  } catch (err: any) {
    return { valid: false, error: 'INVALID_QR', message: err.message || 'Error decoding QR payload.' };
  }
}
