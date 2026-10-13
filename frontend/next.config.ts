import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    const prodApiBase = (process.env.NEXT_PUBLIC_API_URL || 'https://api.ekdujekeliye.in').replace(/\/+$/, '');
    return [
      {
        source: '/api/:path*',
        destination: process.env.NODE_ENV === 'development'
          ? 'http://127.0.0.1:5001/api/:path*'
          : `${prodApiBase}/api/:path*`,
      },
      {
        source: '/uploads/:path*',
        destination: process.env.NODE_ENV === 'development'
          ? 'http://127.0.0.1:5001/uploads/:path*'
          : `${prodApiBase}/uploads/:path*`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/sw.js',
        headers: [
          {
            key: 'Content-Type',
            value: 'application/javascript; charset=utf-8',
          },
          {
            key: 'Cache-Control',
            value: 'no-cache, no-store, must-revalidate',
          },
          {
            key: 'Service-Worker-Allowed',
            value: '/',
          },
        ],
      },
      {
        source: '/manifest.webmanifest',
        headers: [
          {
            key: 'Content-Type',
            value: 'application/manifest+json; charset=utf-8',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
