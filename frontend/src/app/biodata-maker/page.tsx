import { Metadata } from 'next';
import { BiodataMakerPage } from '@/features/biodata-maker/components/BiodataMakerPage';

export const metadata: Metadata = {
  title: 'Free Marriage Biodata Maker & PDF Download | Ek Duje Ke Liye',
  description: 'Create traditional Gujarati and English marriage bio-data online for free. Choose royal themes, fill candidate and family details, and instantly download clean, high-resolution printable PDF.',
  keywords: [
    'Gujarati Marriage Biodata Maker',
    'Free Marriage Biodata PDF Download',
    'Lagna Biodata Format',
    'Matrimonial Biodata Maker',
    'Marriage Biodata Format Gujarati',
    'Shree Ganeshay Namah Biodata Format',
    'Ek Duje Ke Liye Biodata Maker'
  ],
  openGraph: {
    title: 'Free Marriage Biodata Maker & PDF Download | Ek Duje Ke Liye',
    description: 'Instant royal marriage biodata creation with Gujarati & English support. 100% free and confidential.',
    type: 'website',
    locale: 'gu_IN',
    url: 'https://ekdujekeliye.in/biodata-maker'
  },
  alternates: {
    canonical: '/biodata-maker'
  }
};

export default function BiodataMakerRoute() {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://ekdujekeliye.in';

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'Ek Duje Ke Liye Marriage Biodata Maker',
    description: 'Free online tool to generate royal traditional Gujarati and English marriage bio-data with instant printable A4 PDF download.',
    url: `${baseUrl}/biodata-maker`,
    applicationCategory: 'UtilityApplication',
    operatingSystem: 'All',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'INR'
    },
    author: {
      '@type': 'Organization',
      name: 'Ek Duje Ke Liye'
    }
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <BiodataMakerPage />
    </>
  );
}
