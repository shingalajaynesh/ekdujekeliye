import { Metadata } from 'next';
import { BlogCatalog } from '@/features/blog/components/BlogCatalog';

export const metadata: Metadata = {
  title: 'Editorial & Relationship Journal | Ek Duje Ke Liye',
  description: 'Authoritative perspectives and practical frameworks on couples finance, emotional communication, traditional Gujarati weddings, and marital life led by Mr. Manish Vaghasiya.',
  keywords: [
    'Couples Finance India',
    'Joint Bank Accounts India',
    'Relationship Advice',
    'Marriage Communication',
    'Gujarati Wedding Planning',
    'NRI Marriage Registration',
    'Manish Vaghasiya'
  ],
  openGraph: {
    title: 'Editorial & Relationship Journal | Ek Duje Ke Liye',
    description: 'Expert frameworks on couples finance, marital communication, and wedding wisdom led by Mr. Manish Vaghasiya.',
    type: 'website',
    locale: 'gu_IN'
  },
  alternates: {
    canonical: '/blog'
  }
};

export default function BlogPage() {
  return <BlogCatalog />;
}
