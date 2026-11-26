export const DIRECT_API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === 'development'
    ? 'http://localhost:5001'
    : 'https://api.ekdujekeliye.in');

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_FORCE_DIRECT_API === 'true'
    ? DIRECT_API_BASE_URL
    : (typeof window !== 'undefined'
        ? '' // Same-origin in browser: eliminates CORS preflight latency & uses HTTP/2 multiplexing via Next.js rewrites
        : DIRECT_API_BASE_URL);
