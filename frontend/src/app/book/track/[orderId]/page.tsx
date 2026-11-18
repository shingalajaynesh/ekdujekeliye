import { Metadata } from 'next';
import { BookOrderTrackingPage } from '../../../../features/book/BookOrderTrackingPage';

export const metadata: Metadata = {
  title: 'પુસ્તક ઓર્ડર ટ્રેકિંગ | Ek Duje Ke Liye Book Order Tracking',
  description: 'Track your Ek Duje Ke Liye book order status, packaging, and courier AWB live.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function TrackOrderPage() {
  return <BookOrderTrackingPage />;
}

