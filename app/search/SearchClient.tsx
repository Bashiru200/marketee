'use client'
import { useTranslator } from '@/lib/useLocale'
import { Cards, Rows } from '@/components/ui/Skeletons'
import { cuisines } from '@/lib/cuisines'
import { businessKeywordFilters } from '@/lib/businessKeywords'
import { AFRICAN_FLAGS } from '@/lib/africanFlags'
import { useState, useEffect, useRef, useCallback } from 'react'
import { DirectoryCard, isOpen, useLocalHours } from '@/components/businesses/DirectoryCards'
import { useSearchParams } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import {
  Search, X, MapPin, Star, BadgeCheck,
  SlidersHorizontal, Loader2, ChevronDown,

} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { rankBusinesses } from '@/lib/businessRanking'


// ── Types ─────────────────────────────────────────────────────────────────
interface Business {
  id: string; name: string; category: string | null; subcategory: string | null
  description: string | null; city: string | null; state: string | null
  hours_open: string | null; days_open: string[] | null
  cover_image: string | null; rating: number; review_count: number
  price_range: string | null; tags: string[] | null; country: string | null
  verified: boolean; premium: boolean; featured: boolean
  plan?: string | null; created_at?: string | null; logo_url?: string | null; images?: string[] | null
}

interface Category { id: string; name: string; icon: string; count: number }

interface Product {
  id:           string
  name:         string
  price:        number
  description:  string | null
  image_url:    string | null
  available:    boolean
  business_id:  string
  like_count?:   number
  rating_avg?:   number
  rating_count?: number
  businesses: {
    id:          string
    name:        string
    city:        string | null
    state:       string | null
    cover_image: string | null
    verified:    boolean
    phone:       string | null
    category:    string | null
  } | null
}

import ProductModal from '@/components/ui/ProductModal'
import { Heart } from 'lucide-react'

type SearchTab = 'businesses' | 'products'



interface Props {
  initialBusinesses: Business[]
  totalCount:        number
  pageSize:          number
  categories:        Category[]
  initialTab?:       SearchTab
}

// ── Constants ─────────────────────────────────────────────────────────────


const SORT_OPTIONS = [
  { value:'featured', label:'Featured first' },
  { value:'rating',   label:'Highest rated'  },
  { value:'newest',   label:'Newest first'   },
  { value:'reviews',  label:'Most reviewed'  },
]

// ── Product card ──────────────────────────────────────────────────────────
function ProductCard({ p, onOpen }: { p: Product; onOpen: (p: Product) => void }) {
  const ui = useTranslator()

  const waMsg = p.businesses?.phone
    ? encodeURIComponent(`Hi ${p.businesses.name}! I'm interested in "${p.name}" ($${p.price?.toFixed(2)}) — is it available?`)
    : null
  const waUrl = p.businesses?.phone && waMsg
    ? `https://wa.me/${p.businesses.phone.replace(/\D/g, '')}?text=${waMsg}`
    : null

  return (
    <button type="button"
      className="bg-white dark:bg-gray-800 rounded-2xl border border-[#E7DDCA] dark:border-gray-700 overflow-hidden hover:border-green-200 hover:shadow-md hover:shadow-[#085041]/10 transition-all flex flex-col cursor-pointer text-left w-full"
      onClick={() => onOpen(p)}>
      {/* Product image */}
      <div className="relative h-44 overflow-hidden bg-[#F8F2E8] dark:bg-gray-700 pointer-events-none">
        {p.image_url ? (
          <Image src={p.image_url} alt={p.name} fill
            sizes="(max-width:640px) 100vw,(max-width:1024px) 50vw,33vw"
            className="object-cover pointer-events-none" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-4xl pointer-events-none">📦</div>
        )}
        {!p.available && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none"
            style={{ background:'rgba(0,0,0,0.45)' }}>
            <span className="text-xs font-semibold text-white bg-gray-800 px-3 py-1 rounded-full">
              {ui("Out of stock")}
            </span>
          </div>
        )}
        {/* Likes + rating overlay */}
        {((p.like_count ?? 0) > 0 || (p.rating_count ?? 0) > 0) && (
          <div className="absolute bottom-2 left-2 flex gap-1.5 pointer-events-none">
            {(p.rating_count ?? 0) > 0 && (
              <div className="flex items-center gap-1 bg-white dark:bg-gray-800/95 backdrop-blur-sm px-2 py-1 rounded-full">
                <Star size={10} fill="#F59E0B" style={{ color: '#F59E0B' }} />
                <span className="text-[10px] font-semibold text-gray-700 dark:text-gray-300">{p.rating_avg?.toFixed(1)}</span>
              </div>
            )}
            {(p.like_count ?? 0) > 0 && (
              <div className="flex items-center gap-1 bg-white dark:bg-gray-800/95 backdrop-blur-sm px-2 py-1 rounded-full">
                <Heart size={10} fill="#D4537E" style={{ color: '#D4537E' }} />
                <span className="text-[10px] font-semibold text-gray-700 dark:text-gray-300">{p.like_count}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Info */}
      <div className="p-4 flex flex-col flex-1">
        <p className="font-semibold text-gray-900 dark:text-gray-100 line-clamp-1">{p.name}</p>
        {p.description && (
          <p className="text-xs text-gray-500 dark:text-gray-400 dark:text-gray-500 mt-0.5 line-clamp-2 leading-relaxed">{p.description}</p>
        )}
        <p className="text-lg font-bold mt-2" style={{ color:'#1D9E75' }}>
          ${p.price?.toFixed(2)}
        </p>

        {/* Business info */}
        {p.businesses && (
          <Link href={`/businesses/${p.businesses.id}`}
            onClick={e => e.stopPropagation()}
            className="flex items-center gap-2 mt-2 pt-2 border-t border-[#E7DDCA] dark:border-gray-700 hover:opacity-80 transition-opacity">
            {p.businesses.cover_image ? (
              <div className="relative w-6 h-6 rounded-full overflow-hidden flex-shrink-0">
                <Image src={p.businesses.cover_image} alt={p.businesses.name}
                  fill sizes="24px" className="object-cover" />
              </div>
            ) : (
              <div className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0"
                style={{ background:'#085041' }}>
                {p.businesses.name[0]}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <p className="text-xs font-medium text-gray-700 dark:text-gray-300 truncate">{p.businesses.name}</p>
                {p.businesses.verified && (
                  <BadgeCheck size={10} style={{ color:'#1D9E75', flexShrink:0 }} />
                )}
              </div>
              {(p.businesses.city || p.businesses.state) && (
                <p className="text-[10px] text-gray-400 dark:text-gray-500">
                  {[p.businesses.city, p.businesses.state].filter(Boolean).join(', ')}
                </p>
              )}
            </div>
          </Link>
        )}

        {/* CTA */}
        <div className="mt-3 flex gap-2">
          {waUrl ? (
            <a href={waUrl} target="_blank" rel="noopener noreferrer"
              onClick={e => e.stopPropagation()}
              className="flex-1 flex items-center justify-center gap-1.5 text-xs font-semibold text-white py-2 rounded-lg hover:opacity-90 transition-opacity"
              style={{ background:'#25D366' }}>
              {ui("💬 Enquire")}
            </a>
          ) : (
            <Link href={`/businesses/${p.business_id}`}
              onClick={e => e.stopPropagation()}
              className="flex-1 flex items-center justify-center text-xs font-semibold text-white py-2 rounded-lg hover:opacity-90 transition-opacity"
              style={{ background:'#1D9E75' }}>
              {ui("View store")}
            </Link>
          )}
        </div>
      </div>
    </button>
  )
}

// ── Main component ────────────────────────────────────────────────────────
export default function SearchClient({
  initialBusinesses, totalCount, pageSize, categories, initialTab = 'businesses',
}: Props) {
  const ui = useTranslator()

  const supabase     = createClient()
  const searchParams = useSearchParams()

  // State
  const [businesses, setBusinesses] = useState<Business[]>(initialBusinesses)
  const [loading,    setLoading]    = useState(false)
  const [loadingMore,setLoadingMore]= useState(false)
  const [total,      setTotal]      = useState(totalCount)
  const [page,       setPage]       = useState(0) // 0 = first page already loaded
  const [hasMore,    setHasMore]    = useState(totalCount > pageSize)

  // Tab
  const [activeTab,  setActiveTab]  = useState<SearchTab>(
    (searchParams.get('tab') as SearchTab) ?? initialTab
  )

  // Product state
  const [products,      setProducts]      = useState<Product[]>([])
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [productTotal,  setProductTotal]  = useState(0)
  const [productPage,   setProductPage]   = useState(0)
  const [productHasMore,setProductHasMore]= useState(false)
  const [productLoading,setProductLoading]= useState(false)
  const [productLoadingMore, setProductLoadingMore] = useState(false)
  const [maxPrice,   setMaxPrice]   = useState(0)
  const [inStockOnly,setInStockOnly]= useState(false)

  // Filters
  const [query,    setQuery]    = useState(searchParams.get('q')        ?? '')
  const [city,     setCity]     = useState(searchParams.get('city')     ?? '')
  const [cat,      setCat]      = useState(searchParams.get('category') ?? '')
  const [country,  setCountry]  = useState('')
  const [sort,     setSort]     = useState(searchParams.get('sort') || 'featured')
  const [minRating,setMinRating]= useState(searchParams.get('rating') === '4' ? 4 : 0)
  const time = useLocalHours()
  const [openOnly, setOpenOnly] = useState(false)
  const visible = openOnly ? businesses.filter(isOpen) : businesses
  const [price,    setPrice]    = useState('')
  const [verified, setVerified] = useState(false)
  const [showFilters,setShowFilters] = useState(false)

  // Infinite scroll sentinel
  const sentinelRef = useRef<HTMLDivElement>(null)
  const skippedInitialBusinessFetch = useRef(false)

  // ── Fetch page from Supabase ──────────────────────────────────────────
  const fetchPage = useCallback(async (pageNum: number, replace = false) => {
    if (pageNum === 0 && replace === false) return // already have initial data

    const isFirst = pageNum === 0
    if (isFirst) setLoading(true)
    else         setLoadingMore(true)

    let q = supabase
      .from('businesses')
      .select(`
        id, name, category, subcategory, description,
        address, city, state, zip, country,
        hours_open, days_open, cover_image, rating, review_count,
        price_range, tags, lat, lng,
        verified, premium, featured, plan, created_at, logo_url, images
      `, { count: 'exact' })

    // Filters
    for (const filter of businessKeywordFilters(query)) q = q.or(filter)
    if (city.trim())    q = q.or(`city.ilike.%${city.trim()}%,state.ilike.%${city.trim()}%,zip.eq.${city.trim()}`)
    if (cat)            q = q.eq('category',     cat)
    if (country)        q = q.eq('country',      country)
    if (verified)       q = q.eq('verified',     true)
    if (price)          q = q.eq('price_range',  price)
    if (minRating > 0)  q = q.gte('rating',      minRating)

    // Sort
    if (sort === 'featured') {
      q = q
        .order('discovery_score', { ascending:false, nullsFirst:false })
        .order('verified', { ascending:false, nullsFirst:false })
        .order('created_at', { ascending:false })
    }
    if (sort === 'rating')   q = q.order('rating',   { ascending:false })
    if (sort === 'newest')   q = q.order('created_at',{ ascending:false })
    if (sort === 'reviews')  q = q.order('review_count',{ ascending:false })

    // Pagination
    const rangeSize = sort === 'featured' ? pageSize * 3 : pageSize
    q = q.range(pageNum * rangeSize, (pageNum + 1) * rangeSize - 1)

    const { data, count: cnt } = await q

    const results = sort === 'featured'
      ? rankBusinesses((data ?? []) as Business[], { query, city, category: cat, country }).slice(0, pageSize)
      : (data ?? []) as Business[]

    if (replace) {
      setPage(pageNum)
      setBusinesses(results)
    } else {
      setBusinesses(prev => [...prev, ...results])
    }

    const newTotal = cnt ?? 0
    setTotal(newTotal)
    setHasMore((pageNum + 1) * pageSize < newTotal)
    setLoading(false)
    setLoadingMore(false)
  }, [query, city, cat, country, verified, price, minRating, sort, pageSize, supabase])

  // ── Fetch products ───────────────────────────────────────────────────────
  const fetchProducts = useCallback(async (pageNum: number, replace = false) => {
    const isFirst = pageNum === 0
    if (isFirst) setProductLoading(true)
    else         setProductLoadingMore(true)

    let q = supabase
      .from('products')
      .select(`
        id, name, price, description, image_url, available, business_id,
        like_count, rating_avg, rating_count,
        businesses(id, name, city, state, cover_image, verified, phone, category)
      `, { count:'exact' })
      .eq('available', true)

    if (query.trim())    q = q.ilike('name', `%${query.trim()}%`)
    if (inStockOnly)     q = q.eq('available', true)
    if (maxPrice > 0)    q = q.lte('price', maxPrice)
    if (cat)             q = q.eq('businesses.category', cat)

    q = q.order('name', { ascending: true })
         .range(pageNum * pageSize, (pageNum + 1) * pageSize - 1)

    const { data, count: cnt } = await q

    const results = (data ?? []) as Product[]

    if (replace) {
      setProductPage(pageNum)
      setProducts(results)
    } else {
      setProducts(prev => [...prev, ...results])
    }

    setProductTotal(cnt ?? 0)
    setProductHasMore((pageNum + 1) * pageSize < (cnt ?? 0))
    setProductLoading(false)
    setProductLoadingMore(false)
  }, [query, inStockOnly, maxPrice, cat, pageSize, supabase])

  // ── Re-fetch when filters change ──────────────────────────────────────
  useEffect(() => {
    if (!skippedInitialBusinessFetch.current) {
      skippedInitialBusinessFetch.current = true
      return
    }

    let cancelled = false
    queueMicrotask(() => {
      if (!cancelled) void fetchPage(0, true)
    })
    return () => { cancelled = true }
  }, [fetchPage])

  // Re-fetch products when filters change
  useEffect(() => {
    if (activeTab !== 'products') return
    let cancelled = false
    queueMicrotask(() => {
      if (!cancelled) void fetchProducts(0, true)
    })
    return () => { cancelled = true }
  }, [fetchProducts, activeTab])

  // ── Infinite scroll observer ──────────────────────────────────────────
  useEffect(() => {
    const el = sentinelRef.current
    if (!el) return

    const observer = new IntersectionObserver(
      entries => {
        if (entries[0].isIntersecting && hasMore && !loadingMore && !loading) {
          const nextPage = page + 1
          setPage(nextPage)
          fetchPage(nextPage, false)
        }
      },
      { threshold: 0.1 }
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [hasMore, loadingMore, loading, page, fetchPage])

  // Product infinite scroll sentinel
  const productSentinelRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = productSentinelRef.current
    if (!el) return
    const observer = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && productHasMore && !productLoadingMore && !productLoading) {
        const nextPage = productPage + 1
        setProductPage(nextPage)
        fetchProducts(nextPage, false)
      }
    }, { threshold: 0.1 })
    observer.observe(el)
    return () => observer.disconnect()
  }, [productHasMore, productLoadingMore, productLoading, productPage, fetchProducts])

  // ── Active filter count ───────────────────────────────────────────────
  const activeFilters = [openOnly, cat, country, price, verified, minRating > 0].filter(Boolean).length

  function clearAll() {
    setQuery(''); setCity(''); setCat(''); setCountry('')
    setOpenOnly(false); setPrice(''); setVerified(false); setMinRating(0)
  }

  const COUNTRIES = ['Nigeria','Ghana','Kenya','Senegal','South Africa','Ethiopia','Cameroon']

  return (
    <div className="min-h-screen bg-[#f3f7f5] text-[#132820] dark:text-white pb-12 dark:bg-[#07130f]">
      <section className="bg-[#096451] py-7 hidden lg:block">
        <div className="mx-auto w-[89%] max-w-7xl flex justify-between items-center gap-8">
          <form className="bg-white text-[#132820] flex items-center rounded-full w-[65%] pl-9 pr-2 py-2 text-lg" onSubmit={e => {
            e.preventDefault()
            if (activeTab === 'businesses') void fetchPage(0, true)
            else void fetchProducts(0, true)
          }}>
            <input aria-label={ui("Search")} value={query} onChange={e => setQuery(e.target.value)} placeholder={ui("Search businesses or products")} className="min-w-0 w-[36%] border-r border-[#ccdcd4] py-2 pr-3"/>
            <input aria-label={ui("Location")} value={city} onChange={e => setCity(e.target.value)} placeholder={ui("City, state or ZIP")} className="min-w-0 flex-1 px-6"/>
            <button className="rounded-full bg-[#099f79] py-3.5 px-10 font-semibold text-white">{ui("Search")}</button>
          </form>
          <p className="text-white text-lg">{activeTab === 'products' ? productTotal + ' ' + ui(productTotal===1?'product':'products') : openOnly ? visible.length + ' ' + ui('open in loaded results') : total + ' ' + ui(total===1?'business':'businesses')}</p>
        </div>
      </section>
      <div className="mx-auto max-w-7xl w-[89%] pt-5 lg:pt-9">


      {/* Tab switcher */}
      <div className="flex lg:hidden gap-1 bg-white dark:bg-[#101b17] border border-[#E7DDCA] dark:border-[#20362d] rounded-2xl p-1 mb-5 w-fit shadow-sm dark:shadow-black/20">
        {([
          ['businesses', '🏪', 'Businesses'],
          ['products',   '📦', 'Products'  ],
        ] as const).map(([tab, icon, label]) => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium transition-colors"
            style={activeTab === tab
              ? { background:'#1D9E75', color:'white' }
              : { color:'var(--search-tab-muted, #6B7280)' }
            }>
            <span>{icon}</span> {ui(label)}
          </button>
        ))}
      </div>

      {/* Search bar */}
      <div className="grid grid-cols-[1fr_auto] lg:hidden gap-2 mb-4">
        <div className="col-span-2 flex items-center gap-2 flex-1 bg-white dark:bg-[#101b17] border border-transparent dark:border-[#20362d] rounded-full px-4 py-3 shadow-sm dark:shadow-black/15">
          <Search size={16} className="text-gray-400 dark:text-gray-500 flex-shrink-0" />
          <input
            list="business-keywords"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder={ui("Search by name, keyword, or product")}
            className="flex-1 text-sm outline-none bg-transparent text-gray-800 placeholder-gray-400"
          />
          <datalist id="business-keywords">
            {[...cuisines.map(name => name + ' restaurant'), 'Jollof', 'Injera', 'Fufu', 'Hair braiding', 'Grocery', 'Catering'].map(term =>
              <option key={term} value={term} />
            )}
          </datalist>
          {query && <button onClick={() => setQuery('')}><X size={14} className="text-gray-400 dark:text-gray-500" /></button>}
        </div>
        <div className="flex items-center gap-2 bg-white dark:bg-[#101b17] border border-transparent dark:border-[#20362d] rounded-full px-4 py-3 shadow-sm dark:shadow-black/15 sm:w-52">
          <MapPin size={14} style={{ color:'#1D9E75' }} className="flex-shrink-0" />
          <input
            value={city}
            onChange={e => setCity(e.target.value)}
            placeholder={ui("Enter city, state or zip")}
            className="flex-1 text-sm outline-none bg-transparent text-gray-700 dark:text-gray-300 placeholder-gray-400"
          />
          {city && <button onClick={() => setCity('')}><X size={13} className="text-gray-400 dark:text-gray-500" /></button>}
        </div>
        <button
          onClick={() => setShowFilters(!showFilters)}
          className="flex items-center gap-2 px-4 py-3 rounded-xl border border-transparent bg-white dark:bg-[#101b17] text-sm font-medium transition-colors hover:border-green-300 shadow-sm dark:border-[#20362d] dark:text-[#b8cec5] dark:shadow-black/15 dark:hover:border-[#9FE1CB]/45"
          style={activeFilters > 0 ? { borderColor:'#1D9E75', color:'#1D9E75', background:'#f0faf6' } : { color:'#374151' }}
        >
          <SlidersHorizontal size={15} />
          {ui("Filters")}
          {activeFilters > 0 && (
            <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white"
              style={{ background:'#1D9E75' }}>
              {activeFilters}
            </span>
          )}
          <ChevronDown size={13} className={`transition-transform ${showFilters ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {activeTab === 'products' && <button className="hidden lg:block mb-6 font-semibold" onClick={() => setActiveTab('businesses')}>{ui("← Business results")}</button>}
      {/* Products tab content */}
      {activeTab === 'products' && (
        <div>
          {/* Product filters */}
          <div className="flex flex-col sm:flex-row gap-3 mb-5">
            <div className="flex items-center gap-2 bg-white dark:bg-[#101b17] border border-transparent dark:border-[#20362d] rounded-xl px-3 py-2">
              <span className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide whitespace-nowrap">{ui("Max price")}</span>
              <input type="number" min={0} max={500} step={5}
                value={maxPrice || ''}
                onChange={e => setMaxPrice(Number(e.target.value))}
                placeholder={ui("Enter max price")}
                className="w-20 text-sm outline-none bg-transparent text-gray-700 dark:text-gray-300 placeholder-gray-400" />
              {maxPrice > 0 && (
                <button onClick={() => setMaxPrice(0)} className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:text-gray-400 dark:text-gray-500">
                  <X size={12} />
                </button>
              )}
            </div>
            <label className="flex items-center gap-2 bg-white dark:bg-[#101b17] border border-transparent dark:border-[#20362d] rounded-xl px-4 py-2 cursor-pointer hover:border-green-300 transition-colors dark:hover:border-[#9FE1CB]/45">
              <input type="checkbox" checked={inStockOnly} onChange={e => setInStockOnly(e.target.checked)}
                className="rounded accent-green-600" />
              <span className="text-sm text-gray-700 dark:text-gray-300">{ui("In stock only")}</span>
            </label>
          </div>

          {/* Results count */}
          <p className="text-sm text-gray-500 dark:text-gray-400 dark:text-gray-500 mb-5">
            {productLoading ? ui('Searching…') : (
              <><span className="font-semibold text-gray-900 dark:text-gray-100">{productTotal}</span> {ui("product")}{productTotal !== 1 ? 's' : ''}
              {query ? ` for "${query}"` : ''}</>
            )}
          </p>

          {/* Product grid */}
          {productLoading ? (
            <Cards/>
          ) : products.length === 0 ? (
            <div className="text-center py-24">
              <div className="text-5xl mb-4">📦</div>
              <h3 className="font-semibold text-gray-900 dark:text-gray-100 mb-2">{ui("No products found")}</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 dark:text-gray-500">{ui("Try a different search term or remove filters")}</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {products.map(p => <ProductCard key={p.id} p={p} onOpen={setSelectedProduct} />)}
              </div>
              <div ref={productSentinelRef} className="h-10 flex items-center justify-center mt-8">
                {productLoadingMore && (
                  <div className="flex items-center gap-2 text-sm text-gray-400 dark:text-gray-500">
                    <Loader2 size={16} className="animate-spin" style={{ color:'#1D9E75' }} />
                    {ui("Loading more products…")}
                  </div>
                )}
                {!productHasMore && products.length > 0 && (
                  <p className="text-xs text-gray-400 dark:text-gray-500">{ui("Showing all")} {productTotal} {ui("product")}{productTotal !== 1 ? 's' : ''}</p>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* Businesses tab content */}
      {activeTab === 'businesses' && (
      <>
      <div className="lg:grid lg:grid-cols-[25%_75%]">
      <aside className="directory-sidebar hidden lg:block px-6 py-7 mr-6 self-start">
        <h2 className="text-[26px] font-bold">{ui("Filters")}</h2>
        {[
          { label: 'Category', items: categories.map(c => [c.id,c.name]), current: cat, change: setCat },
          { label: 'Price', items: ['$','$$','$$$'].map(p => [p,p]), current: price, change: setPrice },
          { label: 'Rating', items: [['4.5','4.5 and up'],['4','4.0 and up']], current: String(minRating), change: (v:string) => setMinRating(Number(v)) }
        ].map(group => <fieldset key={group.label} className="mt-7 space-y-3">
          <legend className="text-sm tracking-widest uppercase font-semibold mb-3 opacity-70">{ui(group.label)}</legend>
          {group.items.map(([value,label]) => <label key={value} className="flex items-center gap-4 text-lg cursor-pointer">
            <input type="checkbox" className="appearance-none size-6 rounded-md bg-white checked:bg-[#099f79] shrink-0" checked={group.current === value} onChange={() => group.change(group.current === value ? '' : value)} />
            {ui(label)}
          </label>)}
        </fieldset>)}
        <div className="mt-9 grid gap-4 font-semibold">
          <button aria-pressed={openOnly} onClick={() => setOpenOnly(!openOnly)} className="bg-white text-[#132820] rounded-full py-4 aria-pressed:bg-[#099f79] aria-pressed:text-white">{ui("Open now only")}</button>
          <button onClick={() => setShowFilters(!showFilters)}>{ui("More filters")}</button>
          {!!activeFilters && <button onClick={clearAll}>{ui("Clear filters")}</button>}
          <button onClick={() => setActiveTab('products')}>{ui("Search products")}</button>
          <Link className="text-center" href="/map">{ui("Map view")}</Link>
        </div>
      </aside>
      <div className="min-w-0">
      <div className="lg:hidden flex overflow-auto whitespace-nowrap gap-2 mb-3 text-sm">
        <button aria-pressed={openOnly} onClick={() => setOpenOnly(!openOnly)} className="bg-white dark:bg-[#101b17] rounded-full py-2 px-4 aria-pressed:bg-[#099f79] aria-pressed:text-white">{ui("Open now")}</button>
        <button onClick={() => setShowFilters(!showFilters)} className="bg-white dark:bg-[#101b17] rounded-full px-4">{ui("Price")} {price}</button>
        <button aria-pressed={minRating === 4} onClick={() => setMinRating(minRating === 4 ? 0 : 4)} className="bg-white dark:bg-[#101b17] rounded-full px-4 aria-pressed:bg-[#099f79] aria-pressed:text-white">{ui("Rating 4+")}</button>
        <Link href="/map" className="bg-white dark:bg-[#101b17] rounded-full px-4 py-2">{ui("Map")}</Link>
      </div>
      {/* Filter panel */}
      {showFilters && (
        <div className="max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-50 max-sm:overflow-auto max-sm:max-h-[90dvh] bg-white dark:bg-[#101b17] rounded-2xl border border-[#E7DDCA] dark:border-[#20362d] p-5 mb-6 shadow-sm dark:shadow-black/20">
<div className="flex justify-between mb-6 sm:hidden"><strong>{ui("Filters")}</strong><button onClick={clearAll}>{ui("Reset")}</button></div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">

            {/* Category */}
            <div>
              <label className="block text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-2">{ui("Category")}</label>
              <div className="flex flex-wrap gap-1.5">
                {categories.map(c => (
                  <button key={c.id} onClick={() => setCat(cat === c.id ? '' : c.id)}
                    className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg border transition-colors"
                    style={cat === c.id
                      ? { background:'#1D9E75', borderColor:'#1D9E75', color:'white' }
                      : { borderColor:'#E5E7EB', color:'#374151' }
                    }>
                    {c.icon} {ui(c.name)}
                  </button>
                ))}
              </div>
            </div>

            {/* Country */}
            <div>
              <label className="block text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-2">{ui("Country of origin")}</label>
              <select value={country} onChange={e => setCountry(e.target.value)}
                className="w-full border border-gray-200 dark:border-[#20362d] dark:bg-[#0c1713] dark:text-gray-100 rounded-xl px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:border-transparent">
                <option value="">{ui("All countries")}</option>
                {COUNTRIES.map(c => (
                  <option key={c} value={c}>{AFRICAN_FLAGS[c] ?? '🌍'} {c}</option>
                ))}
              </select>
            </div>

            {/* Price range */}
            <div>
              <label className="block text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-2">
                {ui("Price range")} {price && <span className="font-bold ml-1" style={{ color:'#1D9E75' }}>{price}</span>}
              </label>
              <input
                type="range" min={0} max={3}
                value={['','$','$$','$$$'].indexOf(price) === -1 ? 0 : ['','$','$$','$$$'].indexOf(price)}
                onChange={e => setPrice(['','$','$$','$$$'][Number(e.target.value)])}
                className="w-full h-1.5 rounded-full appearance-none cursor-pointer"
                style={{ accentColor:'#1D9E75' }}
              />
              <div className="flex justify-between text-[10px] text-gray-400 dark:text-gray-500 mt-1">
                <span>{ui("Any")}</span><span>$</span><span>$$</span><span>$$$</span>
              </div>
            </div>

            {/* Min rating + verified */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-2">
                  {ui("Min rating")} {minRating > 0 && <span className="font-bold ml-1" style={{ color:'#1D9E75' }}>{minRating}★+</span>}
                </label>
                <div className="flex gap-1">
                  {[0,3,4,5].map(r => (
                    <button key={r} onClick={() => setMinRating(minRating === r ? 0 : r)}
                      className="flex-1 py-1.5 rounded-lg text-xs border transition-colors"
                      style={minRating === r && r > 0
                        ? { background:'#1D9E75', borderColor:'#1D9E75', color:'white' }
                        : { borderColor:'#E5E7EB', color:'#374151' }
                      }>
                      {r === 0 ? ui('Any') : `${r}★`}
                    </button>
                  ))}
                </div>
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={verified} onChange={e => setVerified(e.target.checked)}
                  className="rounded accent-green-600" />
                <span className="text-sm text-gray-700 dark:text-gray-300 flex items-center gap-1">
                  <BadgeCheck size={13} style={{ color:'#1D9E75' }} /> {ui("Verified only")}
                </span>
              </label>
            </div>
          </div>

          {activeFilters > 0 && (
            <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-100 dark:border-gray-700">
              <span className="text-xs text-gray-400 dark:text-gray-500">{activeFilters} {ui("filter")}{activeFilters !== 1 ? 's' : ''} {ui("active")}</span>
              <button onClick={clearAll} className="text-xs font-medium hover:underline" style={{ color:'#1D9E75' }}>
                {ui("Clear all")}
              </button>
            </div>
          )}
<button className="sm:hidden bg-[#099f79] text-white py-4 w-full rounded-full mt-6" onClick={()=>setShowFilters(false)}>{ui("Show")} {openOnly?visible.length:total} {ui("results")}</button>
        </div>
      )}

      {/* Sort + results count */}
      <div className="flex items-center justify-between mb-5">
        <span className="hidden lg:block opacity-75 text-lg">{ui("Sorted by")} {ui(SORT_OPTIONS.find(o => o.value === sort)?.label)?.toLowerCase()}</span>
        <p className="lg:hidden text-sm text-gray-500 dark:text-gray-400 dark:text-gray-500">
          {loading ? ui('Searching…') : (
            <>
              <span className="font-semibold text-gray-900 dark:text-gray-100">{openOnly ? visible.length : total}</span>
              {' '}{ui(total===1?'business':'businesses')}
              {cat     ? ` in ${categories.find(c => c.id === cat)?.name ?? cat}` : ''}
              {city    ? ` near ${city}`   : ''}
              {query   ? ` for "${query}"` : ''}
            </>
          )}
        </p>
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-400 dark:text-gray-500 hidden sm:inline">{ui("Sort:")}</span>
          <select value={sort} onChange={e => setSort(e.target.value)}
            aria-label={ui("Sort results")} className="lg:text-lg lg:bg-transparent lg:border-none text-sm border border-gray-200 dark:border-[#20362d] dark:bg-[#101b17] dark:text-gray-100 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:border-transparent cursor-pointer">
            {SORT_OPTIONS.map(o => <option key={o.value} value={o.value}>{ui(o.label)}</option>)}
          </select>
        </div>
      </div>

      {/* Results grid */}
      {loading ? (
        <Rows/>
      ) : businesses.length === 0 ? (
        <div className="state-panel text-center">
          {query&&<p className="rounded-full bg-[#f3f7f5] py-4 mb-8">{query}</p>}
          <h3 className="font-semibold text-gray-900 dark:text-gray-100 mb-2">{ui("No results found")}</h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 dark:text-gray-500 mb-6">
            {ui("Try a different search term, city, or remove some filters")}
          </p>
          {(activeFilters>0||query||city)&&(
            <button onClick={clearAll}
              className="font-semibold text-white px-8 py-4 rounded-full"
              style={{ background:'#1D9E75' }}>
              {ui("Clear all filters")}
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid gap-3.5 lg:gap-6">
            {visible.map(b => <DirectoryCard key={b.id} b={b} ready={!!time} save />)}
            {!visible.length && <p>{ui("No open businesses among the listings loaded so far.")}</p>}
          </div>

          {/* Infinite scroll sentinel */}
          <div ref={sentinelRef} className="h-10 flex items-center justify-center mt-8">
            {loadingMore && (
              <div className="flex items-center gap-2 text-sm text-gray-400 dark:text-gray-500">
                <Loader2 size={16} className="animate-spin" style={{ color:'#1D9E75' }} />
                {ui("Loading more businesses…")}
              </div>
            )}
            {!hasMore && businesses.length > 0 && (
              <p className="text-xs text-gray-400 dark:text-gray-500">
                {ui("Showing all")} {total} {ui(total===1?'business':'businesses')}
              </p>
            )}
          </div>
        </>
      )}
      </div></div>
      </>
      )}

      {/* Product detail modal — opens on product card click */}
      {selectedProduct && (
        <ProductModal
          product={selectedProduct}
          businessName={selectedProduct.businesses?.name ?? 'this business'}
          businessPhone={selectedProduct.businesses?.phone ?? null}
          onClose={() => setSelectedProduct(null)}
        />
      )}
      </div>
    </div>
  )
}
