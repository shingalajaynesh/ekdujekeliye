import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Ek Duje Ke Liye',
    short_name: 'Ek Duje Ke Liye',
    description: 'Official Registration and Digital Pass Portal for Ek Duje Ke Liye by Mr. Manish Vaghasiya',
    start_url: '/',
    id: '/',
    scope: '/',
    display: 'standalone',
    display_override: ['standalone', 'window-controls-overlay', 'minimal-ui'],
    background_color: '#FAF9F6',
    theme_color: '#FAF9F6',
    orientation: 'portrait',
    categories: ['lifestyle', 'social', 'events'],
    icons: [
      {
        src: '/icons/icon-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-maskable-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icons/icon-maskable-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icons/apple-touch-icon.png',
        sizes: '180x180',
        type: 'image/png',
        purpose: 'any',
      },
    ],
    shortcuts: [
      {
        name: 'Digital Pass',
        short_name: 'My Pass',
        description: 'View your Ek Duje Ke Liye digital event pass',
        url: '/dashboard',
        icons: [{ src: '/icons/icon-192x192.png', sizes: '192x192' }],
      },
      {
        name: 'Upcoming Events',
        short_name: 'Events',
        description: 'Explore and register for upcoming couple events',
        url: '/#events',
        icons: [{ src: '/icons/icon-192x192.png', sizes: '192x192' }],
      },
      {
        name: 'Couple Gallery',
        short_name: 'Gallery',
        description: 'View couple gallery and memorable highlights',
        url: '/gallery',
        icons: [{ src: '/icons/icon-192x192.png', sizes: '192x192' }],
      },
    ],
  };
}
