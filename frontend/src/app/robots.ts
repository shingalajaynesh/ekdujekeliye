import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://ekdujekeliye.in';

  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/admin/',
        '/super-admin/',
        '/staff/',
        '/0703/',
        '/1177/',
        '/1908/',
        '/2005/',
        '/api/',
        '/payment/',
        '/pass/',
        '/event-card/',
        '/event-card',
        '/links',
        '/bio',
        '/login',
        '/dashboard/',
        '/dashboard',
        '/sign-in/',
        '/sign-up/',
        '/photo/',
        '/upload-photo/',
        '/feedback/',
        '/book/pay/',
        '/book/track/',
        '/book/feedback',
        '/track/',
        '/organizer-agreement/',
        '/fastigo',
        '/fastticket',
        '/tickevent',
        '/tiers',
        '/guest2999',
        '/freeguest',
        '/free-pass',
        '/vip-entry',
        '/vip',
        '/vvip',
        '/vidura',
        '/karna',
        '/krishna',
        '/garuda',
        '/team100'
      ]
    },
    sitemap: `${baseUrl}/sitemap.xml`
  };
}
