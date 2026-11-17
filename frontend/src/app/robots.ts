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
        '/api/',
        '/payment/',
        '/pass/'
      ]
    },
    sitemap: `${baseUrl}/sitemap.xml`
  };
}
