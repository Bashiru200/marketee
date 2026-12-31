'use client'
import { useTranslator } from '@/lib/useLocale'
import { useState, useRef, useEffect } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import LanguageSwitcher from '@/components/ui/LanguageSwitcher'
import { usePathname, useRouter } from 'next/navigation'
import ListBusinessButton from '@/components/ui/ListBusinessButton'
import ThemeToggle       from '@/components/ui/ThemeToggle'
import {
  Search, Menu, X, MapPin, LayoutDashboard,
  User, Settings, LogOut, ChevronDown,
  Heart, Star, Building2, BookOpen, CircleHelp
} from 'lucide-react'
import { useAuth } from '@/lib/auth'

export default function Navbar() {
  const ui = useTranslator()

  const pathname = usePathname()
  const info = ["/about","/contact","/how-it-works","/faq"].includes(pathname) || /^\/(account|blog|terms|privacy|businesses|store|settings)(\/|$)/.test(pathname)
  const router = useRouter()
  const { user, profile, isOwner, isLoggedIn, isAdmin, signOut } = useAuth()
  const [mobileOpen,  setMobileOpen]  = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const profileRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  async function handleSignOut() {
    setProfileOpen(false)
    setMobileOpen(false)
    await signOut()
    router.push('/')
    router.refresh()
  }

  const initials = profile?.name
    ? profile.name.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()
    : user?.email?.[0].toUpperCase() ?? '?'

  const displayName = profile?.name?.split(' ')?.[0] ?? user?.email?.split('@')?.[0] ?? 'Account'

  const ownerMenu = [
    { icon: LayoutDashboard, label: 'Dashboard',         href: '/dashboard'              },
    { icon: Building2,       label: 'My business',       href: '/dashboard?tab=listing' },
    { icon: Star,            label: 'My reviews',        href: '/dashboard?tab=reviews' },
    { icon: Settings,        label: 'Account settings',  href: '/settings'              },
  ]

  const customerMenu = [
    { icon: User,     label: 'My profile',     href: '/settings'         },
    { icon: Heart,    label: 'Saved places',   href: '/saved'            },
    { icon: BookOpen, label: 'My reviews',     href: '/my-reviews'       },
    { icon: Settings, label: 'Settings',       href: '/settings'         },
  ]

  const menuItems = isOwner ? ownerMenu : customerMenu

  if (pathname === '/admin' || pathname === '/dashboard' || pathname === '/auth/login' || pathname === '/auth/signup') return <LanguageSwitcher className="fixed right-2 top-2 z-50 bg-white rounded-full p-1" />

  return (
    <header className="sticky top-0 z-50 border-b border-[#E7DDCA] bg-white backdrop-blur dark:border-[#20362d] dark:bg-[#081913]/95">
      <div className="max-w-7xl mx-auto px-4 2xl:px-0 h-16 lg:h-24 flex items-center justify-between">

        {/* Logo */}
        <Link href="/" className="flex items-center gap-2 flex-shrink-0 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#085041] focus:ring-offset-2 focus:ring-offset-[#FBF7EF] dark:focus:ring-offset-[#081913]">
          <Image
            src="/logo.png"
            alt="Markeetee"
            width={38}
            height={38}
            className="rounded-xl object-contain"
          />
          <span className="font-black text-xl lg:text-[28px] text-[#053528] dark:text-[#edf7f2]">Markeetee</span>
        </Link>

        <LanguageSwitcher className="ml-3" />
        {/* Desktop nav */}
        <nav className="hidden lg:flex items-center gap-3 lg:gap-4 xl:gap-7 font-medium xl:text-lg ml-auto mr-4">
          {info ? [['/search','Explore'],['/how-it-works','How it works'],['/about','About'],['/contact','Contact']].map(([url,title]) =>
            <Link key={url} href={url} aria-current={(pathname === url || (pathname === "/faq" && url === "/contact")) ? 'page' : undefined} className="aria-[current=page]:text-[#099f79] hover:text-[#099f79]">{ui(title)}</Link>
          ) : <>
          <Link href="/search" className="text-[#099f79]">{ui("Explore")}</Link>
          <Link href="/#categories" className="hidden lg:block">{ui("Categories")}</Link>
          <Link href="/account/reviews">{ui("Reviews")}</Link>
          <Link href="/#for-business">{ui("For business")}</Link>
          </>}
          {isOwner && (
            <Link href="/dashboard" className="text-sm font-semibold text-[#31594E] hover:text-[#085041] flex items-center gap-1.5 rounded-xl px-2 py-2 transition-colors dark:text-[#b8cec5] dark:hover:text-[#9FE1CB]">
              <LayoutDashboard size={14} /> {ui("Dashboard")}
            </Link>
          )}
          {isAdmin && (
            <Link href="/admin" className="text-sm font-medium px-3 py-1 rounded-lg transition-colors" style={{ background:'#085041', color:'white' }}>
              {ui("Admin")}
            </Link>
          )}

          {isLoggedIn ? (
            <div className="relative" ref={profileRef}>
              <button
                onClick={() => setProfileOpen(!profileOpen)}
                className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-xl hover:bg-gray-50 border border-transparent hover:border-gray-200 transition-all dark:hover:border-[#294239] dark:hover:bg-[#10231d]"
              >
                {profile?.avatar_url ? (
                  <img src={profile.avatar_url} alt={displayName}
                    className="w-8 h-8 rounded-full object-cover flex-shrink-0" />
                ) : (
                  <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold text-white flex-shrink-0"
                    style={{ background: '#085041' }}>
                    {initials}
                  </div>
                )}
                <span className="text-sm text-gray-700 font-medium max-w-[80px] truncate">{displayName}</span>
                <ChevronDown size={13} className={`text-gray-400 transition-transform duration-200 ${profileOpen ? 'rotate-180' : ''}`} />
              </button>

              {profileOpen && (
                <div className="absolute right-0 top-full mt-2 w-64 bg-white border border-gray-100 rounded-2xl shadow-xl overflow-hidden z-50">
                  {/* User info */}
                  <div className="px-4 py-4 border-b border-gray-100" style={{ background: '#f0faf6' }}>
                    <div className="flex items-center gap-3">
                      {profile?.avatar_url ? (
                        <img src={profile.avatar_url} alt={displayName}
                          className="w-10 h-10 rounded-full object-cover flex-shrink-0" />
                      ) : (
                        <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-white flex-shrink-0"
                          style={{ background: '#085041' }}>
                          {initials}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-gray-900 truncate">{profile?.name ?? displayName}</p>
                        <p className="text-xs text-gray-500 truncate">{user?.email}</p>
                        <span className="inline-block text-[10px] font-medium px-2 py-0.5 rounded-full mt-1 capitalize"
                          style={{ background: isOwner ? '#1D9E75' : '#E1F5EE', color: isOwner ? '#fff' : '#085041' }}>
                          {isOwner ? ui('Business owner') : ui('Customer')}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Menu items */}
                  <div className="py-2">
                    {menuItems.map(({ icon: Icon, label, href }) => (
                      <Link key={label} href={href}
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors">
                        <Icon size={15} className="text-gray-400 flex-shrink-0" />
                        {ui(label)}
                      </Link>
                    ))}
                    {!isOwner && (
                      <ListBusinessButton
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium hover:bg-gray-50 transition-colors text-left"
                        style={{ color: '#085041' }}
                      >
                        <span className="flex items-center gap-3">
                          <Building2 size={15} style={{ color: '#1D9E75' }} className="flex-shrink-0" />
                          {ui("List your business")}
                        </span>
                      </ListBusinessButton>
                    )}
                  </div>

                  {/* Sign out */}
                  <div className="border-t border-gray-100 py-2">
                    <button onClick={handleSignOut}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-500 hover:bg-red-50 transition-colors">
                      <LogOut size={15} className="flex-shrink-0" />
                      {ui("Sign out")}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link href="/auth/login">{ui("Log in")}</Link>
              <ListBusinessButton className="rounded-full bg-[#099f79] text-white font-semibold px-4 py-3">
                {ui("Add business")}
              </ListBusinessButton>
            </>
          )}
        </nav>

        {/* Theme toggle */}
        <ThemeToggle />

        {/* Mobile hamburger */}
        <button
          type="button"
          aria-label={mobileOpen ? ui('Close menu') : ui('Open menu')}
          aria-expanded={mobileOpen}
          className="lg:hidden rounded-lg p-2 text-[#31594E] hover:bg-white dark:text-[#b8cec5] dark:hover:bg-[#10231d]"
          onClick={() => setMobileOpen(!mobileOpen)}
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <div className="drawer lg:hidden fixed left-0 top-18 bottom-0 w-full max-w-[390px] overflow-auto bg-white shadow-xl pb-24 dark:border-[#20362d] dark:bg-[#081913]">
          {isLoggedIn && (
            <div className="px-4 py-4 border-b border-gray-100 flex items-center gap-3" style={{ background: '#f0faf6' }}>
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt={displayName} className="w-10 h-10 rounded-full object-cover flex-shrink-0" />
              ) : (
                <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-white flex-shrink-0"
                  style={{ background: '#085041' }}>
                  {initials}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-semibold text-gray-900 truncate">{profile?.name ?? displayName}</p>
                <p className="text-xs text-gray-500 truncate">{user?.email}</p><Link href="/account/profile" onClick={()=>setMobileOpen(false)}>{ui("View profile ›")}</Link>
                <span className="inline-block text-[10px] font-medium px-2 py-0.5 rounded-full mt-0.5 capitalize"
                  style={{ background: isOwner ? '#1D9E75' : '#E1F5EE', color: isOwner ? '#fff' : '#085041' }}>
                  {isOwner ? ui('Business owner') : ui('Customer')}
                </span>
              </div>
            </div>
          )}

          <div className="px-4 py-3 space-y-1">
            <Link aria-current={pathname==="/search"?"page":undefined} href="/search" onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2 py-2.5 text-sm font-medium text-[#31594E] border-b border-[#E7DDCA] dark:border-[#20362d] dark:text-[#b8cec5]">
              <Search size={14} className="text-[#085041]" /> {ui("Explore businesses")}
            </Link>
            <Link href="/map" onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2 py-2.5 text-sm font-medium text-[#31594E] border-b border-[#E7DDCA] dark:border-[#20362d] dark:text-[#b8cec5]">
              <MapPin size={14} className="text-[#085041]" /> {ui("Map")}
            </Link>
            <Link href="/how-it-works" onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2 py-2.5 text-sm font-medium text-[#31594E] border-b border-[#E7DDCA] dark:border-[#20362d] dark:text-[#b8cec5]">
              <CircleHelp size={14} className="text-[#085041]" /> {ui("How it works")}
            </Link>
            <Link href="/blog" onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2 py-2.5 text-sm text-[#5D716B] border-b border-[#E7DDCA] dark:border-[#20362d] dark:text-[#9fb5ac]">
              <BookOpen size={14} className="text-[#085041]" /> Blog
            </Link>
            <Link href="/contact" className="block px-3 py-2" onClick={() => setMobileOpen(false)}>Contact</Link>
            <Link href="/about" onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2 py-2.5 text-sm text-[#5D716B] border-b border-[#E7DDCA] dark:border-[#20362d] dark:text-[#9fb5ac]">
              {ui("About")}
            </Link>

            {isLoggedIn ? (
              <>
                {isOwner && (
                  <Link href="/dashboard" onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2 py-2.5 text-sm text-gray-700 border-b border-gray-50">
                    <LayoutDashboard size={14} className="text-gray-400" /> {ui("Dashboard")}
                  </Link>
                )}
                {menuItems.map(({ icon: Icon, label, href }) => (
                  <Link key={label} href={href} onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2 py-2.5 text-sm text-gray-700 border-b border-gray-50">
                    <Icon size={14} className="text-gray-400" /> {ui(label)}
                  </Link>
                ))}
                {!isOwner && (
                  <ListBusinessButton
                    className="w-full flex items-center gap-2 py-2.5 text-sm font-medium border-b border-gray-50 text-left"
                    style={{ color: '#085041' }}
                  >
                    <span className="flex items-center gap-2">
                      <Building2 size={14} style={{ color: '#1D9E75' }} />
                      {ui("List your business")}
                    </span>
                  </ListBusinessButton>
                )}
                <button onClick={handleSignOut}
                  className="w-full flex items-center gap-2 py-2.5 text-sm text-red-500 mt-1">
                  <LogOut size={14} /> {ui("Sign out")}
                </button>
              </>
            ) : (
              <>
                <Link href="/auth/login" onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 py-2.5 text-sm font-medium text-[#31594E] border-b border-[#E7DDCA] dark:border-[#20362d] dark:text-[#b8cec5]">
                  <User size={14} className="text-[#085041]" /> {ui("Log in")}
                </Link>
                <div className="flex gap-2 mt-3">
                  <Link href="/auth/signup" onClick={() => setMobileOpen(false)}
                    className="flex-1 text-center text-white py-2.5 rounded-xl text-sm font-semibold"
                    style={{ background: '#085041' }}>
                    {ui("Sign up free")}
                  </Link>
                  <ListBusinessButton
                    className="flex-1 text-center py-2.5 rounded-xl text-sm font-semibold border-2"
                    style={{ borderColor: '#085041', color: '#085041' }}>
                    {ui("List business")}
                  </ListBusinessButton>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  )
}
