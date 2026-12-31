'use client'
import { useTranslator } from '@/lib/useLocale'

import { BusinessSkeleton } from '@/components/ui/Skeletons'
import { useEffect, useState, useCallback, useRef } from 'react'
import { notFound, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import {
  MapPin,
  Phone,
  Mail,
  Globe,
  Star,
  MessageCircle,
  X,
  ChevronLeft,
  ChevronRight,
  Grid2x2,
} from 'lucide-react'

import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth'
import ReviewCard from '@/components/reviews/ReviewCard'
import ReviewForm from '@/components/reviews/ReviewForm'
import SaveButton from '@/components/ui/SaveButton'
import ProductModal from '@/components/ui/ProductModal'
import GoogleMapsHours from '@/components/ui/GoogleMapsHours'
import LeadEnquiryForm from '@/components/ui/LeadEnquiryForm'
import BusinessOffers from './BusinessOffers'
import type { BusinessOffer } from '@/lib/businessOffers'
import ClaimBusinessModal from '@/components/ui/ClaimBusinessModal'
import { TrackedLink, ViewTracker } from '@/components/ui/TrackedAction'
import { useEventTracking } from '@/lib/hooks/useEventTracking'
import { canAccess } from '@/lib/planGate'

// ── Airbnb-style full-screen gallery ─────────────────────────────────────
function Gallery({ photos, startIdx, onClose }: { photos: string[]; startIdx: number; onClose: () => void }) {
  const ui = useTranslator()

  const [idx, setIdx] = useState(startIdx)
  const touchStartX = useRef<number | null>(null)
  const touchStartY = useRef<number | null>(null)

  // Keyboard nav
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'ArrowLeft') setIdx((i) => (i - 1 + photos.length) % photos.length)
      if (e.key === 'ArrowRight') setIdx((i) => (i + 1) % photos.length)
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [photos.length, onClose])

  // Prevent body scroll while open
  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = ''
    }
  }, [])

  function prev() {
    setIdx((i) => (i - 1 + photos.length) % photos.length)
  }
  function next() {
    setIdx((i) => (i + 1) % photos.length)
  }

  // Touch / swipe
  function onTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0].clientX
    touchStartY.current = e.touches[0].clientY
  }
  function onTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null || touchStartY.current === null) return
    const dx = e.changedTouches[0].clientX - touchStartX.current
    const dy = e.changedTouches[0].clientY - touchStartY.current
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 40) {
      if (dx < 0) next()
      else prev()
    }
    touchStartX.current = null
    touchStartY.current = null
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col"
      style={{ background: '#000' }}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {/* Top bar */}
      <div className="flex items-center justify-between px-4 py-3 flex-shrink-0">
        <button
          onClick={onClose}
          className="w-9 h-9 rounded-full flex items-center justify-center"
          style={{ background: 'rgba(255,255,255,0.15)' }}
        >
          <X size={18} className="text-white" />
        </button>
        <span className="text-white text-sm font-medium">
          {idx + 1} / {photos.length}
        </span>
        <div className="w-9" /> {/* spacer */}
      </div>

      {/* Main image */}
      <div className="flex-1 relative flex items-center justify-center px-2">
        <div className="relative w-full h-full max-h-[75vh]">
          <Image
            src={photos[idx]}
            alt={`Photo ${idx + 1}`}
            fill
            sizes="100vw"
            className="object-contain"
            priority
          />
        </div>

        {/* Prev / Next — hidden on mobile, visible on desktop */}
        {photos.length > 1 && (
          <>
            <button
              onClick={prev}
              className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full items-center justify-center"
              style={{ background: 'rgba(255,255,255,0.2)' }}
            >
              <ChevronLeft size={20} className="text-white" />
            </button>
            <button
              onClick={next}
              className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full items-center justify-center"
              style={{ background: 'rgba(255,255,255,0.2)' }}
            >
              <ChevronRight size={20} className="text-white" />
            </button>
          </>
        )}
      </div>

      {/* Thumbnail strip */}
      {photos.length > 1 && (
        <div className="flex-shrink-0 px-4 pb-4 pt-3">
          <div className="flex gap-2 overflow-x-auto justify-center">
            {photos.map((url, i) => (
              <button
                key={i}
                onClick={() => setIdx(i)}
                className="flex-shrink-0 rounded-lg overflow-hidden transition-all duration-150"
                style={{
                  width: 52,
                  height: 52,
                  opacity: i === idx ? 1 : 0.45,
                  outline: i === idx ? '2px solid #1D9E75' : 'none',
                  outlineOffset: '2px',
                }}
              >
                <img src={url} alt="" className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
          {/* Swipe hint — mobile only */}
          <p className="text-center text-xs mt-2 sm:hidden" style={{ color: 'rgba(255,255,255,0.4)' }}>
            {ui("Swipe to browse")}
          </p>
        </div>
      )}
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────
export default function BusinessDetailClient({
  id,
  storefront = false,
  initialBusiness = null,
  initialReviews = [],
  initialProducts = [],
  offers = [],
}: {
  id: string
  storefront?: boolean
  initialBusiness?: any | null
  initialReviews?: any[]
  initialProducts?: any[]
  offers?: BusinessOffer[]
}) {
  const ui = useTranslator()

  const supabase = createClient()
  const searchParams = useSearchParams()
  const { user } = useAuth()

  const [biz, setBiz] = useState<any>(initialBusiness)
  const [reviews, setReviews] = useState<any[]>(initialReviews)
  const [dateError, setDateError] = useState(false)
  const [appointment, setAppointment] = useState('')
  const [order, setOrder] = useState('popular')
  const [saleOnly, setSaleOnly] = useState(false)
  const [products, setProducts] = useState<any[]>(initialProducts)
  const [loading, setLoading] = useState(!initialBusiness)
  const [selectedProduct, setSelectedProduct] = useState<any>(null)
  const [galleryIdx, setGalleryIdx] = useState<number | null>(null)
  const [showClaim, setShowClaim] = useState(searchParams.get('claim') === '1')
  const [copied, setCopied] = useState(false)
  const { track } = useEventTracking(id, { city: biz?.city, category: biz?.category })

  const loadAll = useCallback(async () => {
    const [bizRes, reviewRes, productRes] = await Promise.all([
      supabase.from('businesses').select('*').eq('id', id).single(),
      supabase
        .from('reviews')
        .select(
          'id,rating,title,body,created_at,helpful,verified,user_id,owner_reply,reply_at,images,profiles(name,avatar_url)',
        )
        .eq('business_id', id)
        .order('created_at', { ascending: false }),
      supabase
        .from('products')
        .select(
          'id,name,price,description,image_url,images,available,sale_price,sale_active,sale_label,like_count,rating_avg,rating_count',
        )
        .eq('business_id', id)
        .order('created_at', { ascending: false }),
    ])
    if (!bizRes.data) notFound()
    setBiz(bizRes.data)
    setReviews(reviewRes.data || [])
    setProducts(productRes.data || [])
    setLoading(false)
  }, [id, supabase])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  // ── Check ownership ───────────────────────────────────────────────────
  const isThisOwner = !!(user && biz && user.id === biz.owner_id)
  const isUnclaimed = !biz?.owner_id

  // ── Owner reply to a review ───────────────────────────────────────────
  async function handleReply(reviewId: string, text: string) {
    const { error } = await supabase
      .from('reviews')
      .update({
        owner_reply: text,
        reply_at: new Date().toISOString(),
      })
      .eq('id', reviewId)
    if (!error) {
      setReviews((rs) =>
        rs.map((r) => (r.id === reviewId ? { ...r, owner_reply: text, reply_at: new Date().toISOString() } : r)),
      )
    }
  }

  const [basket, put] = useState<Record<string, number>>({})
  const [showOrder, show] = useState(false)
  if (loading) return <BusinessSkeleton store={storefront} />

  if (!biz) return null

  if (searchParams.get('review') === '1')
    return (
      <main className="paper workshop py-10">
        <Link href="?">{ui("‹ Back to")} {biz.name}</Link>
        <h1 className="my-8">{ui("Write a review")}</h1>
        <div className="grid gap-10 items-start lg:grid-cols-[860fr_380fr]">
          <section className="bg-white p-7">
            <div className="flex items-center gap-6 pb-6 mb-6 border-b border-[#cbdad4]">
              {biz.cover_image && <img src={biz.cover_image} alt="" className="size-20 sm:size-30 object-cover" />}
              <div>
                <h2>{biz.name}</h2>
                {ui(biz.category)} · {biz.city}
              </div>
            </div>
            <ReviewForm
              businessId={id}
              hasReviewed={!!user && reviews.some((r) => r.user_id === user.id)}
              onSubmitted={loadAll}
            />
          </section>
          <aside className="bg-[#d6eee5] p-7 space-y-6 min-h-80">
            <h2>{ui("Review guidelines")}</h2>
            <p>{ui("Share what you experienced and be specific.")}</p>
            <p>{ui("Keep it respectful and leave out personal details.")}</p>
            <p>{ui("Only review businesses you’ve used.")}</p>
          </aside>
        </div>
      </main>
    )
  const items = products.filter((p) => p.available !== false && basket[p.id] > 0)
  const summary = items.map((p) => basket[p.id] + ' × ' + p.name).join(', ')
  const totalPrice = items.reduce(
    (sum, p) => sum + basket[p.id] * (p.sale_active && p.sale_price ? p.sale_price : p.price),
    0,
  )
  const fullAddress = [biz.address, biz.city, biz.state].filter(Boolean).join(', ')
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress)}`
  const websiteUrl = biz.website?.startsWith('http') ? biz.website : biz.website ? `https://${biz.website}` : null
  const allPhotos = [biz.cover_image, ...(biz.images || [])].filter(Boolean) as string[]

  function handleShare() {
    navigator.clipboard.writeText(window.location.href)
    void track('share')
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <>
      <ViewTracker businessId={biz.id} city={biz.city} category={biz.category} />
      <div className="paper business" data-store={storefront}>
        {!storefront && (
          <nav className="hidden md:block py-4 text-sm">
            <Link href="/search">{ui("Explore")}</Link> ›{' '}
            <Link href={'/search?city=' + encodeURIComponent(biz.city || '')}>{biz.city}</Link> › {ui(biz.category)} ›{' '}
            {biz.name}
          </nav>
        )}
        <div className="gallery relative overflow-hidden">
          {allPhotos.length === 0 ? (
            <div className="w-full h-full bg-gray-200 flex items-center justify-center text-gray-400">
              {ui("No photos yet")}
            </div>
          ) : allPhotos.length === 1 ? (
            // Single photo — full width
            <div className="relative w-full h-full cursor-zoom-in" onClick={() => setGalleryIdx(0)}>
              <Image src={allPhotos[0]} alt={biz.name} fill sizes="100vw" className="object-cover" priority />
            </div>
          ) : (
            // Cover and up to two supporting photos
            <div className="grid h-full gap-4 md:grid-cols-[58fr_42fr]">
              {/* Left — hero */}
              <div className="relative cursor-zoom-in overflow-hidden" onClick={() => setGalleryIdx(0)}>
                <Image
                  src={allPhotos[0]}
                  alt={biz.name}
                  fill
                  sizes="50vw"
                  className="object-cover hover:scale-105 transition-transform duration-500"
                  priority
                />
              </div>

              <div
                className="hidden md:grid gap-4"
                style={{ gridTemplateRows: allPhotos.length === 2 ? '1fr' : '1fr 1fr' }}
              >
                {allPhotos.slice(1, 3).map((photo, i) => (
                  <button
                    key={i}
                    className="relative cursor-zoom-in overflow-hidden"
                    onClick={() => setGalleryIdx(i + 1)}
                  >
                    <Image
                      src={photo}
                      alt={biz.name + ' photo ' + (i + 2)}
                      fill
                      sizes="35vw"
                      className="object-cover hover:scale-105 transition-transform duration-500"
                    />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* "Show all photos" button — bottom right */}
          {allPhotos.length > 1 && (
            <button
              onClick={() => setGalleryIdx(0)}
              className="absolute bottom-4 right-4 z-10 flex items-center gap-2 bg-white/90 backdrop-blur-sm px-4 py-2 rounded-xl text-sm font-semibold hover:bg-white transition-colors shadow-sm"
            >
              <Grid2x2 size={14} />
              <span className="md:hidden">1 / {allPhotos.length}</span>
              <span className="hidden md:inline">{ui("Show all photos")} ({allPhotos.length})</span>
            </button>
          )}
        </div>
        <div className="identity">
          <div>
            {storefront && (
              <span className="monogram">
                {biz.logo_url ? (
                  <img src={biz.logo_url} alt="" className="size-full object-cover" />
                ) : (
                  biz.name.slice(0, 2)
                )}
              </span>
            )}
            <h1 className="text-[27px] lg:text-4xl font-bold tracking-tight">
              {biz.name}
              {canAccess(biz.plan, 'verified_badge') && biz.verified && (
                <span className="ml-3 text-sm text-emerald-600">{ui("✓ Verified")}</span>
              )}
            </h1>
            <p className="capitalize opacity-75">
              {[biz.subcategory || ui(biz.category), biz.city, biz.country].filter(Boolean).join(' · ')}
            </p>
            <p className="font-semibold">
              {biz.rating || '—'} · {reviews.length} {ui("reviews")}{biz.price_range && ' · ' + biz.price_range}
            </p>
          </div>

          {/* ── ACTION BAR ── */}
          <div className="actions flex gap-2 mt-5 overflow-x-auto pb-1 [&>a]:rounded-full [&>a]:justify-center [&>a]:grow [&>a]:px-3 [&>a]:py-3 [&>a]:bg-[#f3f7f5]! [&>a]:text-[#132820]! [&>a]:border-0 [&>a>svg]:hidden">
            <TrackedLink
              businessId={biz.id}
              type="directions"
              href={mapsUrl}
              city={biz.city}
              category={biz.category}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 flex-shrink-0 text-white text-sm font-semibold px-5 py-2.5 rounded-xl"
              style={{ background: '#1D9E75' }}
            >
              <MapPin size={15} /> {ui("Directions")}
            </TrackedLink>
            {biz.phone && (
              <TrackedLink
                businessId={biz.id}
                type="call"
                href={`tel:${biz.phone}`}
                city={biz.city}
                category={biz.category}
                className="flex items-center gap-2 flex-shrink-0 border border-gray-200 text-gray-700 text-sm font-semibold px-5 py-2.5 rounded-xl hover:bg-gray-50 transition-colors"
              >
                <Phone size={15} /> {ui("Call")}
              </TrackedLink>
            )}
            {storefront && biz.phone && (
              <a className="md:hidden" href={'https://wa.me/' + biz.phone.replace(/\D/g, '')}>
                {ui("WhatsApp")}
              </a>
            )}
            <SaveButton businessId={biz.id} city={biz.city} category={biz.category} size="label" />
            <button onClick={handleShare}>{copied ? ui('Copied!') : ui('Share')}</button>
          </div>
        </div>
        <nav className="tabs">
          {storefront && <a href="#products">{ui("Products")}</a>}
          <a href="#about">{ui("About")}</a>
          {!storefront && products.length > 0 && <a href="#products">Services</a>}
          {biz.hours_open && <a href="#hours">{ui("Hours")}</a>}
          <a href="#reviews">{ui("Reviews")}</a>
          {storefront && allPhotos.length > 0 && <button onClick={() => setGalleryIdx(0)}>Photos</button>}
        </nav>
        <div className="details">
          <div id="about">
            {/* ── ABOUT ── */}
            <div className="py-5 mt-5 border-t border-[#cbdad4]">
              <h2 className="font-bold text-lg mb-3 dark:text-white">{ui("About")}</h2>
              <p className="text-[#50645a] dark:text-gray-300 leading-relaxed">
                {biz.description || ui('No description available.')}
              </p>
              {biz.tags && biz.tags.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-4">
                  {biz.tags.map((t: string) => (
                    <span
                      key={t}
                      className="text-xs px-3 py-1 rounded-full font-medium"
                      style={{ background: '#E1F5EE', color: '#085041' }}
                    >
                      {t}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {biz.phone && (
              <TrackedLink
                businessId={biz.id}
                type="whatsapp"
                href={`https://wa.me/${biz.phone.replace(/\D/g, '')}?text=${encodeURIComponent(`Hi! I found ${biz.name} on Markeetee. I'd like to enquire.`)}`}
                city={biz.city}
                category={biz.category}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 justify-center text-white text-sm font-semibold px-5 py-2.5 rounded-full"
                style={{ background: '#099f79' }}
              >
                <MessageCircle size={15} /> {ui("WhatsApp")}
              </TrackedLink>
            )}
            {/* ── CLAIM BANNER (unclaimed listings only) ── */}
            {isUnclaimed && (
              <div
                className="mt-4 rounded-2xl border border-amber-200 p-4 flex items-center justify-between gap-3 flex-wrap"
                style={{ background: '#FFFBEB' }}
              >
                <div className="flex items-start gap-3">
                  <span className="text-2xl flex-shrink-0">🏪</span>
                  <div>
                    <p className="font-bold text-sm text-amber-900">{ui("Is this your business?")}</p>
                    <p className="text-xs text-amber-700 mt-0.5 leading-relaxed">
                      {ui("Claim this listing to manage your photos, hours, products, and respond to reviews.")}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowClaim(true)}
                  className="flex-shrink-0 text-sm font-bold text-white px-5 py-2.5 rounded-xl hover:opacity-90 transition-opacity"
                  style={{ background: '#1D9E75' }}
                >
                  {ui("Claim this business →")}
                </button>
              </div>
            )}

            <BusinessOffers offers={offers} />
          </div>
          <div id="products" className="mt-6">
            <h2 className="font-bold text-lg mb-4 text-gray-900">
              {storefront ? ui('Products') : ui('Services and prices')}
            </h2>
            {products.length > 0 && (
              <div className="chips">
                <button aria-pressed={!saleOnly} onClick={() => setSaleOnly(false)}>
                  {ui("All")}
                </button>
                {products.some((p) => p.sale_active) && (
                  <button aria-pressed={saleOnly} onClick={() => setSaleOnly(true)}>
                    {ui("On sale")}
                  </button>
                )}
                <select
                  className="ml-auto"
                  aria-label={ui("Sort products")}
                  value={order}
                  onChange={(e) => setOrder(e.target.value)}
                >
                  <option value="popular">{ui("Popular")}</option>
                  <option value="price">{ui("Lowest price")}</option>
                </select>
              </div>
            )}
            {products.length === 0 ? (
              <div className="text-center py-8 rounded-2xl border border-dashed border-gray-200">
                <p className="text-2xl mb-2">📦</p>
                <p className="text-sm text-gray-400">{ui("No products listed yet")}</p>
              </div>
            ) : (
              <>
                {' '}
                {storefront && items.length > 0 && (
                  <div className="fixed inset-x-0 bottom-0 z-40 p-5 bg-white shadow-xl md:hidden">
                    {showOrder && (
                      <div className="max-h-[55vh] overflow-auto pb-5">
                        {items.map((p) => (
                          <p key={p.id}>
                            {basket[p.id]} × {p.name}{' '}
                            <button className="p-3" onClick={() => put({ ...basket, [p.id]: basket[p.id] - 1 })}>
                              {ui("Remove one")}
                            </button>
                          </p>
                        ))}
                        {biz.phone && (
                          <a
                            href={
                              'https://wa.me/' +
                              biz.phone.replace(/\D/g, '') +
                              '?text=' +
                              encodeURIComponent('Can I order ' + summary + '?')
                            }
                          >
                            {ui("Ask on WhatsApp")}
                          </a>
                        )}
                      </div>
                    )}
                    <button
                      className="bg-[#09664f] text-white w-full rounded-full p-4"
                      onClick={() => show(!showOrder)}
                    >
                      {items.reduce((n, p) => n + basket[p.id], 0)} {ui("items · $")}{totalPrice.toFixed(2)}　
                      {showOrder ? ui('Close') : ui('View order ›')}
                    </button>
                  </div>
                )}
                <div className="catalog grid sm:grid-cols-2 md:grid-cols-3 gap-7">
                  {products
                    .filter((p) => !saleOnly || p.sale_active)
                    .sort((a, b) =>
                      order === 'popular'
                        ? (b.like_count || 0) - (a.like_count || 0)
                        : (a.sale_active ? a.sale_price : a.price) - (b.sale_active ? b.sale_price : b.price),
                    )
                    .map((p) => {
                      const photoCount = [p.image_url, ...(p.images ?? [])].filter(Boolean).length
                      return (
                        <div key={p.id} className="relative min-w-0 bg-white">
                          <button
                            type="button"
                            onClick={() => setSelectedProduct(p)}
                            className="cursor-pointer group rounded-2xl border border-gray-100 hover:border-green-300 hover:shadow-md transition-all duration-200 text-left w-full bg-white"
                          >
                            <div className="relative h-44 bg-gray-100 overflow-hidden rounded-t-2xl pointer-events-none">
                              {p.image_url ? (
                                <Image
                                  src={p.image_url}
                                  alt={p.name}
                                  fill
                                  sizes="200px"
                                  className="object-cover group-hover:scale-105 transition-transform duration-300 pointer-events-none"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-3xl pointer-events-none">
                                  📦
                                </div>
                              )}
                              {/* Sale badge */}
                              {p.sale_active && p.sale_label && (
                                <div className="absolute top-2 left-2 pointer-events-none">
                                  <span
                                    className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                                    style={{ background: '#FEF3C7', color: '#92400E' }}
                                  >
                                    🏷️ {p.sale_label}
                                  </span>
                                </div>
                              )}
                              {/* Photo count */}
                              {photoCount > 1 && (
                                <div className="absolute bottom-2 right-2 bg-black/60 text-white text-[10px] font-medium px-1.5 py-0.5 rounded-full pointer-events-none">
                                  +{photoCount - 1} photos
                                </div>
                              )}
                            </div>
                            <div className="p-3">
                              <p className="text-sm font-semibold text-gray-900 truncate">{p.name}</p>
                              {p.description && (
                                <p className="text-xs text-gray-400 mt-0.5 line-clamp-1">{p.description}</p>
                              )}
                              <div className="flex items-center justify-between mt-2">
                                <div>
                                  {p.sale_active && p.sale_price ? (
                                    <>
                                      <span className="text-xs text-gray-400 line-through mr-1">${p.price}</span>
                                      <span className="text-sm font-bold" style={{ color: '#1D9E75' }}>
                                        ${p.sale_price}
                                      </span>
                                    </>
                                  ) : (
                                    <span className="text-sm font-bold" style={{ color: '#1D9E75' }}>
                                      ${p.price}
                                    </span>
                                  )}
                                </div>
                                <span className="text-[10px] text-gray-400 group-hover:text-green-600 transition-colors">
                                  {ui("View →")}
                                </span>
                              </div>
                            </div>
                          </button>
                          {storefront && p.available !== false && (
                            <button
                              aria-label={'Add ' + p.name}
                              className="md:hidden absolute bottom-2 right-2 size-10 rounded-xl bg-[#099f79] text-white"
                              onClick={() => put({ ...basket, [p.id]: (basket[p.id] || 0) + 1 })}
                            >
                              +
                            </button>
                          )}
                        </div>
                      )
                    })}
                </div>
              </>
            )}
          </div>

          {/* ── HOURS — Google Maps style ── */}
          {biz.hours_open && (
            <div id="hours" className="bg-white p-6">
              <h2 className="mb-4">{ui("Opening hours")}</h2>
              <GoogleMapsHours hoursOpen={biz.hours_open} daysOpen={biz.days_open} />
            </div>
          )}

          <div id="reviews" className="mt-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-lg text-gray-900">{ui("Reviews")}</h2>
              {biz.rating > 0 && (
                <div className="flex items-center gap-1">
                  <Star size={14} className="text-amber-400 fill-current" />
                  <span className="font-bold text-gray-900">{biz.rating.toFixed(1)}</span>
                  <span className="text-xs text-gray-400">({reviews.length})</span>
                </div>
              )}
            </div>
            {reviews.length > 0 && (
              <div className="flex items-center gap-8 mb-6">
                <strong className="text-5xl lg:text-7xl">{Number(biz.rating).toFixed(1)}</strong>
                <div className="grow">
                  {[5, 4, 3, 2, 1].map((n) => (
                    <div className="flex items-center text-sm gap-3" key={n}>
                      {n}
                      <progress
                        aria-label={n + ' stars'}
                        className="w-full h-3 accent-emerald-600"
                        value={reviews.filter((r) => r.rating === n).length}
                        max={reviews.length}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="space-y-4 mb-6">
              {reviews.length === 0 ? (
                <p className="text-gray-400 text-sm text-center py-4">{ui("No reviews yet — be the first!")}</p>
              ) : (
                reviews.map((r) => (
                  <div key={r.id} className="border-t border-[#cbdad4] py-5">
                    <ReviewCard review={r} businessName={biz.name} isOwner={isThisOwner} onReply={handleReply} />
                  </div>
                ))
              )}
            </div>
            <Link href="?review=1" className="inline-block bg-[#099f79] text-white rounded-full px-8 py-4">
              {ui("Write a review")}
            </Link>
          </div>

          <aside className="contact">
            {!storefront &&
              biz.phone &&
              /beauty|barber|salon|service|health|hair|fitness/i.test(
                [biz.category, biz.subcategory].join(' '),
              ) && (
                <section className="bg-white p-6 mb-6">
                  <h2>{ui("Request an appointment")}</h2>
                  <label className="block mt-4">
                    {ui("Preferred date and time")}
                    <input
                      type="datetime-local"
                      className="block w-full min-w-0 border rounded-xl p-3 my-3"
                      value={appointment}
                      onChange={(e) => {
                        setDateError(false)
                        setAppointment(e.target.value)
                      }}
                    />
                  </label>
                  <button
                    disabled={!appointment}
                    className="bg-[#099f79] rounded-full w-full py-4 text-white disabled:opacity-50"
                    onClick={() => {
                      if (new Date(appointment).getTime() <= Date.now()) {
                        setDateError(true)
                        return
                      }
                      window.open(
                        'https://wa.me/' +
                          biz.phone.replace(/\D/g, '') +
                          '?text=' +
                          encodeURIComponent(
                            'Hi ' +
                              biz.name +
                              ', could I book an appointment on ' +
                              appointment.replace('T', ' at ') +
                              '?',
                          ),
                        '_blank',
                        'noopener,noreferrer',
                      )
                    }}
                  >
                    {ui("Request on WhatsApp")}
                  </button>
                  {dateError && <p role="alert">{ui("Choose a future time.")}</p>}
                  <p className="text-sm text-center mt-3">{ui("The business will need to confirm availability.")}</p>
                </section>
              )}
            {/* ── LEAD ENQUIRY FORM (Pro Store only) ── */}
            {canAccess(biz.plan, 'lead_enquiry_form') && (
              <div className="mt-6">
                <LeadEnquiryForm businessId={id} businessName={biz.name} />
              </div>
            )}

            {/* ── CONTACT ── */}
            <div className="mt-6 bg-white p-6 rounded-2xl border border-gray-100">
              <h2 className="font-bold text-lg mb-4 text-gray-900">{ui("Location")}</h2>
              <a
                className="inline-block bg-[#099f79] rounded-full px-6 py-3 text-white mb-5"
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {ui("Directions")}
              </a>
              {biz.osm_source_id && (
                <p className="mb-4 text-xs text-gray-500">
                  {ui("Listing data ©")}{' '}
                  <a href="https://www.openstreetmap.org/copyright" className="underline">
                    {ui("OpenStreetMap contributors")}
                  </a>
                  {' · '}
                  <a href={`https://www.openstreetmap.org/${biz.osm_source_id}`} className="underline">
                    {ui("View source")}
                  </a>
                </p>
              )}
              <div className="space-y-3 text-sm">
                {biz.phone && (
                  <TrackedLink
                    businessId={biz.id}
                    type="call"
                    href={`tel:${biz.phone}`}
                    city={biz.city}
                    category={biz.category}
                    className="flex items-center gap-3 text-gray-600 hover:text-green-700 transition-colors"
                  >
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                      style={{ background: '#E1F5EE' }}
                    >
                      <Phone size={14} style={{ color: '#1D9E75' }} />
                    </div>
                    {biz.phone}
                  </TrackedLink>
                )}
                {biz.email && (
                  <a
                    href={`mailto:${biz.email}`}
                    className="flex items-center gap-3 text-gray-600 hover:text-green-700 transition-colors"
                  >
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                      style={{ background: '#E1F5EE' }}
                    >
                      <Mail size={14} style={{ color: '#1D9E75' }} />
                    </div>
                    {biz.email}
                  </a>
                )}
                {websiteUrl && (
                  <TrackedLink
                    businessId={biz.id}
                    type="website"
                    href={websiteUrl}
                    city={biz.city}
                    category={biz.category}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 hover:text-green-700 transition-colors"
                    style={{ color: '#1D9E75' }}
                  >
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                      style={{ background: '#E1F5EE' }}
                    >
                      <Globe size={14} style={{ color: '#1D9E75' }} />
                    </div>
                    {biz.website.replace(/^https?:\/\//, '')}
                  </TrackedLink>
                )}
                {fullAddress && (
                  <TrackedLink
                    businessId={biz.id}
                    type="directions"
                    href={mapsUrl}
                    city={biz.city}
                    category={biz.category}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-start gap-3 text-gray-600 hover:text-green-700 transition-colors"
                  >
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5"
                      style={{ background: '#E1F5EE' }}
                    >
                      <MapPin size={14} style={{ color: '#1D9E75' }} />
                    </div>
                    <span className="underline decoration-dashed underline-offset-2">{fullAddress}</span>
                  </TrackedLink>
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* ── PRODUCT MODAL ── */}
      {selectedProduct && (
        <ProductModal
          product={selectedProduct}
          businessName={biz.name}
          businessPhone={biz.phone}
          onClose={() => setSelectedProduct(null)}
        />
      )}

      {/* ── CLAIM MODAL ── */}
      {showClaim && (
        <ClaimBusinessModal
          businessId={id}
          businessName={biz.name}
          businessPhone={biz.phone}
          businessEmail={biz.email}
          onClose={() => setShowClaim(false)}
        />
      )}

      {/* ── FULL SCREEN GALLERY ── */}
      {galleryIdx !== null && allPhotos.length > 0 && (
        <Gallery photos={allPhotos} startIdx={galleryIdx} onClose={() => setGalleryIdx(null)} />
      )}
    </>
  )
}
