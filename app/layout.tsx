import { requestLocale } from '@/lib/requestLocale'
import { LocaleProvider } from '@/components/ui/LocaleProvider'
import type { Metadata, Viewport } from 'next'
import './globals.css'
import Navbar from '@/components/layout/Navbar'
import FooterWrapper from '@/components/layout/FooterWrapper'
import { AuthProvider } from '@/lib/auth'
import AnnouncementBanner from '@/components/ui/AnnouncementBanner'
import MobileBottomNav from '@/components/ui/MobileBottomNav'
import LocationPrompt from '@/components/ui/LocationPrompt'
import CookieBanner from '@/components/ui/CookieBanner'

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://markeetee.com'

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
}

export async function generateMetadata(): Promise<Metadata> {
  const french = (await requestLocale()) === 'fr'
  const title = french
    ? 'Markeetee — Les entreprises africaines de la diaspora'
    : 'Markeetee — African Businesses for the Diaspora'
  const description = french
    ? 'Découvrez les épiceries, restaurants, boutiques et salons de beauté des entrepreneurs africains aux États-Unis.'
    : 'Discover African-owned grocery stores, restaurants, fashion, beauty salons, and more across the USA. Built for the African diaspora.'
  return {
    title: {
      default: title,
      template: '%s — Markeetee',
    },
    description,
    icons: {
      icon: '/favicon.ico',
    },
    metadataBase: new URL(APP_URL),
    openGraph: {
      siteName: 'Markeetee',
      type: 'website',
      locale: french ? 'fr_FR' : 'en_US',
      title,
      description,
      images: [
        { url: '/og-default.png', width: 1200, height: 630, alt: 'Markeetee' },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: ['/og-default.png'],
    },
    keywords: [
      'African businesses',
      'African diaspora',
      'Nigerian businesses USA',
      'African food near me',
      'African restaurant',
      'African grocery store',
      'African fashion',
      'African beauty salon',
      'African market',
    ],
    verification: { google: 'NsCTcJ4xHXlpeQhPs_NFSKQalYuOersx_oLfYLDAo8M' },
  }
}

// Inline script runs synchronously before first paint —
// reads localStorage and applies dark class before React hydrates.
// suppressHydrationWarning prevents mismatch warning on <html>.
const darkModeScript = `
(function(){
  try {
    var mode = localStorage.getItem('markeetee-theme-v2');
    localStorage.removeItem('markeetee-theme');
    localStorage.removeItem('markeetee-dark-mode');
    if (mode === 'dark') document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  } catch(e) {}
})();
`

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const locale = await requestLocale()
  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: darkModeScript }} />
      </head>
      <body className="bg-[#FAFAF9] text-[#1C1C1C]">
        <LocaleProvider initial={locale}>
          <AuthProvider>
            <Navbar />
            <AnnouncementBanner />
            <main className="bg-[#FAFAF9]">{children}</main>
            <FooterWrapper />
            <MobileBottomNav />
            <LocationPrompt />
            <CookieBanner />
          </AuthProvider>
        </LocaleProvider>
      </body>
    </html>
  )
}
