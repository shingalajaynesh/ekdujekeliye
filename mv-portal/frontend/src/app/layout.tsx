import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans, Noto_Sans_Gujarati } from 'next/font/google';
import { Toaster } from 'react-hot-toast';
import './globals.css';

const sans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-mv-sans',
  display: 'swap'
});

const gujarati = Noto_Sans_Gujarati({
  subsets: ['gujarati'],
  variable: '--font-mv-gu',
  display: 'swap'
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#FAF9F6',
  colorScheme: 'light'
};

export const metadata: Metadata = {
  title: 'MV Operations Portal | Private Booking & Billing',
  description: 'Private internal booking, calendar, finance, and operations workspace.',
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true
    }
  }
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${gujarati.variable} light`}>
      <body className="min-h-screen bg-[#FAF9F6] text-slate-900 font-sans antialiased">
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3500,
            style: {
              borderRadius: '12px',
              background: '#1E293B',
              color: '#FFFFFF',
              fontSize: '13px',
              fontWeight: 600
            }
          }}
        />
        {children}
      </body>
    </html>
  );
}
