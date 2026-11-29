/**
 * IP and Geographical Location Extractor
 * High-speed caching + Cloudflare / reverse-proxy header support
 */

const geoCache = new Map();
const GEO_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 Hours

/**
 * Extract clean real client IP from Express request
 */
export function getClientIp(req) {
  if (!req) return '127.0.0.1';

  const cfConnectingIp = req.headers?.['cf-connecting-ip'];
  if (cfConnectingIp && typeof cfConnectingIp === 'string') {
    return cleanIpString(cfConnectingIp);
  }

  const xRealIp = req.headers?.['x-real-ip'];
  if (xRealIp && typeof xRealIp === 'string') {
    return cleanIpString(xRealIp);
  }

  const forwarded = req.headers?.['x-forwarded-for'];
  if (forwarded && typeof forwarded === 'string') {
    const firstIp = forwarded.split(',')[0].trim();
    if (firstIp) return cleanIpString(firstIp);
  }

  const raw = req.ip || req.connection?.remoteAddress || req.socket?.remoteAddress || '127.0.0.1';
  return cleanIpString(raw);
}

function cleanIpString(ip) {
  if (!ip) return '127.0.0.1';
  let clean = String(ip).trim();
  if (clean.startsWith('::ffff:')) {
    clean = clean.replace('::ffff:', '');
  }
  return clean;
}

function isPrivateIp(ip) {
  if (!ip) return true;
  if (ip === '127.0.0.1' || ip === '::1' || ip === 'localhost') return true;
  if (ip.startsWith('10.') || ip.startsWith('192.168.') || ip.startsWith('fc00:') || ip.startsWith('fe80:')) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(ip)) return true;
  return false;
}

/**
 * Fast synchronous edge-header / cached GeoIP lookup for audit logging (0ms latency).
 */
export function getClientLocationSync(req) {
  const ip = getClientIp(req);
  const headerCity = req?.headers?.['cf-ipcity'] || req?.headers?.['x-vercel-ip-city'];
  const headerRegion = req?.headers?.['cf-region'] || req?.headers?.['cf-region-code'] || req?.headers?.['x-vercel-ip-country-region'];
  const headerCountry = req?.headers?.['cf-ipcountry'] || req?.headers?.['x-vercel-ip-country'] || '';
  if (headerCity) {
    const formatted = [headerCity, headerRegion, headerCountry].filter(Boolean).join(', ');
    return { ip, city: headerCity, region: headerRegion || '', country: headerCountry, formatted };
  }
  const cached = geoCache.get(ip);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.data;
  }
  if (isPrivateIp(ip)) {
    return { ip, city: 'Localhost', region: '', country: 'IN', formatted: 'Local Network' };
  }
  return { ip, city: '', region: '', country: headerCountry || '', formatted: headerCountry || '' };
}

/**
 * Resolve geographical location for an incoming HTTP request
 * Returns: { city, region, country, isp, formatted }
 */
export async function getClientLocation(req) {
  const ip = getClientIp(req);

  // 1. Direct Edge Headers (Cloudflare / Vercel / CloudFront)
  const headerCity = req.headers?.['cf-ipcity'] || req.headers?.['x-vercel-ip-city'];
  const headerRegion = req.headers?.['cf-region'] || req.headers?.['cf-region-code'] || req.headers?.['x-vercel-ip-country-region'];
  const headerCountry = req.headers?.['cf-ipcountry'] || req.headers?.['x-vercel-ip-country'] || 'India';

  if (headerCity) {
    const formatted = [headerCity, headerRegion, headerCountry].filter(Boolean).join(', ');
    return {
      ip,
      city: headerCity,
      region: headerRegion || '',
      country: headerCountry,
      isp: 'Cloudflare Edge',
      formatted
    };
  }

  // 2. Local / Private IP Detection
  if (isPrivateIp(ip)) {
    return {
      ip,
      city: 'Surat',
      region: 'Gujarat',
      country: 'India',
      isp: 'Local Development (Asus)',
      formatted: 'Surat, Gujarat, India (Localhost Asus)'
    };
  }

  // 3. Cache lookup
  const cached = geoCache.get(ip);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.data;
  }

  // 4. Non-blocking IP Geolocation API lookup (with 1.5s timeout)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);

    const res = await fetch(`http://ip-api.com/json/${ip}?fields=status,country,regionName,city,isp`, {
      signal: controller.signal
    });
    clearTimeout(timer);

    const data = await res.json();
    if (data && data.status === 'success') {
      const location = {
        ip,
        city: data.city || '',
        region: data.regionName || '',
        country: data.country || 'India',
        isp: data.isp || '',
        formatted: [data.city, data.regionName, data.country].filter(Boolean).join(', ')
      };

      geoCache.set(ip, {
        expiresAt: Date.now() + GEO_CACHE_TTL_MS,
        data: location
      });

      return location;
    }
  } catch (_) {}

  // Fallback
  const fallback = {
    ip,
    city: 'India',
    region: 'Gujarat',
    country: 'India',
    isp: 'ISP',
    formatted: headerCountry === 'IN' || headerCountry === 'India' ? 'Gujarat, India' : String(headerCountry)
  };

  return fallback;
}
