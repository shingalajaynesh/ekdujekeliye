import { Metadata } from 'next';
import { BookOrderTrackingPage } from '../../../../features/book/BookOrderTrackingPage';

export const metadata: Metadata = {
  title: 'પુસ્તક પેમેન્ટ & ઓર્ડર ટ્રેકિંગ | Ek Duje Ke Liye Book Payment',
  description: 'Complete payment and track your Ek Duje Ke Liye book order status live.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function BookPayRoutePage() {
  return <BookOrderTrackingPage />;
}

