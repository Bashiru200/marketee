'use client'
import { useTranslator } from '@/lib/useLocale'

import { usePathname } from 'next/navigation'
import Link  from 'next/link'
import NewsletterFooter from './NewsletterFooter'

export default function Footer() {
  const ui = useTranslator()

  const pathname = usePathname()
  if (pathname==='/blog') return <NewsletterFooter journal />
  const year = new Date().getFullYear()

  const links = {
    Discover: [
      { label: 'Explore businesses', href: '/search'       },
      { label: 'Map view',           href: '/map'          },
      { label: 'How it works',       href: '/how-it-works' },
    ],
    'Business owners': [
      { label: 'List your business', href: '/auth/signup' },
      { label: 'Owner dashboard',    href: '/dashboard'   },
      { label: 'Pricing',            href: '/how-it-works'},
    ],
    Company: [
      { label: 'About us', href: '/about'   },
      { label: 'Contact',  href: '/contact' },
      { label: 'FAQ',      href: '/faq'     },
    ],
  }

  if (['/about','/contact','/how-it-works','/faq'].includes(pathname) || /^\/(account|blog|terms|privacy|businesses|store|settings)(\/|$)/.test(pathname)) {
    return <footer className="bg-[#122820] text-white px-5 pt-8 pb-5">
      <div className="max-w-7xl mx-auto">
        <div className="lg:grid lg:grid-cols-[2.8fr_1fr_1fr_1fr]">
          <div><strong className="text-xl lg:text-2xl">Markeetee</strong><p className="mt-2 text-white/75 text-sm lg:text-base">{ui("Local businesses, honestly reviewed.")}</p></div>
          {Object.entries(links).map(([group,items]) => <div className="hidden lg:grid gap-2" key={group}>
            <strong className="text-sm uppercase tracking-wider">{ui(group)}</strong>
            {items.map(item => <Link key={item.href} className="text-white/75 hover:underline" href={item.href}>{ui(item.label)}</Link>)}
          </div>)}
          <div className="lg:hidden mt-6 text-sm flex gap-5"><Link href="/about">{ui("About")}</Link><Link href="/contact">Contact</Link><Link href="/how-it-works">{ui("How it works")}</Link></div>
          <div className="lg:hidden mt-4 text-sm flex gap-5 text-white/75"><Link href="/businesses/new">{ui("Add a listing")}</Link><Link href="/privacy">{ui("Privacy")}</Link><Link href="/terms">{ui("Terms")}</Link></div>
        </div>
        <div className="border-t border-white/15 mt-5 pt-3 text-xs text-white/65">© {year} Markeetee</div>
      </div>
    </footer>
  }

  return <NewsletterFooter />
}
