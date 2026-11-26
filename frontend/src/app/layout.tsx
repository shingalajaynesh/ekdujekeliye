import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Playfair_Display } from "next/font/google";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: "#FAF9F6",
  colorScheme: "light"
};

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-site-sans",
  subsets: ["latin"],
  display: "swap"
});

const playfairDisplay = Playfair_Display({
  variable: "--font-serif-royal",
  subsets: ["latin"],
  display: "swap"
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://ekdujekeliye.in'),
  title: "Ek Duje Ke Liye | A Special Program for Couples",
  description: "Official registration and digital pass portal for Ek Duje Ke Liye — a special interactive program created for couples led by Mr. Manish Vaghasiya.",
  applicationName: "Ek Duje Ke Liye",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Ek Duje Ke Liye",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
      { url: "/logo.png", sizes: "1024x1024", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  keywords: ["Ek Duje Ke Liye", "Couple Seminar", "Couple Program", "Relationship Event", "Couple Experience", "Mr. Manish Vaghasiya"],
  openGraph: {
    title: "Ek Duje Ke Liye | A Special Program for Couples",
    description: "A special interactive experience created for couples led by Mr. Manish Vaghasiya.",
    type: "website",
    locale: "gu_IN",
  },
  other: {
    "color-scheme": "light",
    "mobile-web-app-capable": "yes",
    "apple-mobile-web-app-capable": "yes",
    "apple-mobile-web-app-status-bar-style": "default",
    "apple-mobile-web-app-title": "Ek Duje Ke Liye",
  }
};

import { ToastProvider } from "@/components/ui/ToastProvider";
import { PwaManager } from "@/components/pwa/PwaManager";
import { ManishVoiceProvider } from "@/context/ManishVoiceContext";
import { MetaPixel } from "@/components/analytics/MetaPixel";
import { GoogleTagManager } from "@/components/analytics/GoogleTagManager";
import { GoogleAnalytics } from "@/components/analytics/GoogleAnalytics";
import { GoogleAdSense } from "@/components/analytics/GoogleAdSense";
import { MicrosoftClarity } from "@/components/analytics/MicrosoftClarity";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="gu"
      data-scroll-behavior="smooth"
      style={{ colorScheme: 'light' }}
      className={`${plusJakartaSans.variable} ${playfairDisplay.variable} h-full antialiased light`}
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://pagead2.googlesyndication.com" />
        <link rel="preconnect" href="https://pagead2.googlesyndication.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://checkout.razorpay.com" />
        <link rel="preconnect" href="https://checkout.razorpay.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://api.razorpay.com" />
        <link rel="preconnect" href="https://api.razorpay.com" crossOrigin="anonymous" />
      </head>
      <body className="min-h-full flex flex-col font-sans bg-[#FAF9F6] text-stone-900 selection:bg-rose-500/20 selection:text-rose-900" style={{ colorScheme: 'light' }}>
        <GoogleAdSense />
        <GoogleTagManager />
        <GoogleAnalytics />
        <MetaPixel />
        <MicrosoftClarity />
        <ToastProvider />
        <PwaManager />
        <ManishVoiceProvider>
          {children}
        </ManishVoiceProvider>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
