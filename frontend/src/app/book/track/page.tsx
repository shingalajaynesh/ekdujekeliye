import { Metadata } from 'next';
import { BookTrackLookupPage } from '../../../features/book/BookTrackLookupPage';

export const metadata: Metadata = {
  title: 'પુસ્તક ઓર્ડર ટ્રેક કરો | Ek Duje Ke Liye Book Tracking',
  description: 'Track your Ek Duje Ke Liye book order payment confirmation and Nandan Courier Limited AWB status.'
};

export default function BookTrackIndexPage() {
  return <BookTrackLookupPage />;
}
