import type { Metadata, Viewport } from 'next';
import { Inter, Playfair_Display } from 'next/font/google';
import './globals.css';
import AppProviders from '@/providers/AppProviders';
import QueryProvider from '@/providers/query-provider';
import { site, siteUrl } from '@/libs/site';
import { themeScript } from '@/libs/theme';
import { BrandingProvider } from '@/providers/BrandingProvider';
import { brandOf } from '@/libs/branding';
import { getBranding } from '@/libs/branding.server';

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
  display: 'swap',
});

// One Playfair instance (normal + italic) serves both display headings and the logo.
const playfair = Playfair_Display({
  variable: '--font-display-serif',
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
  display: 'swap',
});

export async function generateMetadata(): Promise<Metadata> {
  const branding = await getBranding();
  const { name, logoUrl } = brandOf(branding);
  return {
    metadataBase: new URL(siteUrl),
    openGraph: { siteName: name, type: 'website', locale: 'en_BD' },
    twitter: { card: 'summary_large_image' },
    title: { default: name, template: `%s | ${name}` },
    description: branding?.description || site.description,
    icons: { icon: branding?.faviconUrl || logoUrl || '/icon.png' },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FBF9F6' },
    { media: '(prefers-color-scheme: dark)', color: '#121110' },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const branding = await getBranding();
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body suppressHydrationWarning className={`${inter.variable} ${playfair.variable} font-sans antialiased min-h-screen overflow-x-hidden print:min-h-0`}>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-100 focus:bg-ink focus:text-surface focus:px-4 focus:py-2 focus:rounded-full"
        >
          Skip to content
        </a>
        <QueryProvider>
          <BrandingProvider initial={branding}>
            <AppProviders>
              {children}
            </AppProviders>
          </BrandingProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
