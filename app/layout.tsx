import type { Metadata, Viewport } from 'next';
import { Space_Grotesk, Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { ToastContainer } from '@/components/ui/ToastContainer';
import { OfflineBanner } from '@/components/shared/OfflineBanner';
import { PwaInstallPrompt } from '@/components/pwa/PwaInstallPrompt';
import { FirebaseInit } from '@/components/shared/FirebaseInit';
import { CustomerOrderNotifier } from '@/components/shared/CustomerOrderNotifier';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-space',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
});

const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Snap Shopp — Get a Ready to Use Live Site in Just 67 Seconds',
  description:
    'Shop in a snap. Get a ready to use live site in just 67 seconds — installable PWA marketplace and storefront builder for local businesses, shops, salons, cafes, clinics, and services.',
  manifest: '/manifest.json',
  icons: {
    icon: '/icons/icon-192.png',
    apple: '/icons/icon-192.png',
  },
};

export const viewport: Viewport = {
  themeColor: '#C8F53C',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${spaceGrotesk.variable} ${inter.variable} ${jetbrains.variable}`}>
      <body className="bg-[#F5F3EE] text-[#0F0F0F] min-h-screen flex flex-col overflow-x-hidden antialiased selection:bg-[#C8F53C] selection:text-[#0F0F0F]">
        <OfflineBanner />
        <FirebaseInit />
        <CustomerOrderNotifier />
        <main className="flex-1 flex flex-col w-full">{children}</main>
        <PwaInstallPrompt />
        <ToastContainer />
      </body>
    </html>
  );
}
