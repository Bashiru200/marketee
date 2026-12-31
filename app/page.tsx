import { requestTranslator } from '@/lib/requestLocale'
import { DirectoryCard, OpenListings } from '@/components/businesses/DirectoryCards'
import Link from 'next/link'
import Image from 'next/image'
import { MapPin, Search } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { rankBusinesses } from '@/lib/businessRanking'

import ListBusinessButton from '@/components/ui/ListBusinessButton'

export const dynamic = 'force-dynamic'

interface HomepageBusiness {
  id: string
  name: string
  category: string | null
  subcategory: string | null
  address: string | null
  city: string | null
  state: string | null
  cover_image: string | null
  rating: number | null
  review_count: number | null
  price_range: string | null
  tags: string[] | null
  lat: number | null
  lng: number | null
  verified: boolean | null
  premium: boolean | null
  featured: boolean | null
  hours_open: string | null
  days_open: string[] | null
  country: string | null
}

interface HomepageData {
  featuredBusinesses: HomepageBusiness[]
  counts: (number | null)[]
  featuredError: boolean
}

const CATEGORIES = [
  {
    id: 'restaurant',
    name: 'Restaurants',
    description: 'Meals, bakeries, cafes, and catering',
    image: '/images/categories/restaurants.jpeg',
  },
  {
    id: 'food',
    name: 'Groceries',
    description: 'Markets, spices, ingredients, and pantry staples',
    image: '/images/categories/food.jpeg',
  },
  {
    id: 'beauty',
    name: 'Beauty & Hair',
    description: 'Salons, braiders, barbers, and beauty services',
    image: '/images/categories/beauty.jpeg',
  },
  {
    id: 'fashion',
    name: 'Fashion',
    description: 'Tailors, fabric, jewelry, and clothing',
    image: '/images/categories/fashion.jpeg',
  },
  {
    id: 'herbs',
    name: 'Herbs & Wellness',
    description: 'Wellness shops, natural care, and herbs',
    image: '/images/categories/wellness.jpeg',
  },
  {
    id: 'services',
    name: 'Services',
    description: 'Local professionals and community services',
    image: '/images/categories/services.jpeg',
  },
]

export default async function HomePage() {
  const ui = await requestTranslator()

  const data = await getHomepageData()

  const rated = data.featuredBusinesses.filter(b => Number(b.rating) >= 4 && b.review_count)
  const cards = (rated.length ? rated : data.featuredBusinesses).slice(0, 8)
  return (
    <div className="min-h-screen bg-[#f3f7f5] text-[#132820] dark:bg-[#07130f] dark:text-white">
      <section className="hidden lg:grid grid-cols-[57%_43%]">
        <div className="py-20 pr-10 pl-[max(5.55vw,calc(50vw-640px))]">
          <h1 className="text-[clamp(48px,4.75vw,68px)] leading-[1.04] tracking-tight font-extrabold">{ui("Find the local businesses worth walking into.")}</h1>
          <p className="mt-6 max-w-xl text-xl text-[#50645a] dark:text-gray-300">{ui("Discover African-owned shops, restaurants and services near you, with reviews from your community.")}</p>
          <form action="/search" className="mt-14 flex items-center bg-white dark:bg-[#101b17] rounded-full p-3 pl-8 xl:text-xl">
            <input type="search" aria-label={ui("Search businesses")} name="q" placeholder={ui("What are you looking for?")} className="w-[45%] min-w-0 py-3 border-r border-[#ccdcd4]"/>
            <input name="city" aria-label={ui("Location")} placeholder={ui("City or ZIP")} className="min-w-0 flex-1 px-5"/>
            <button className="rounded-full bg-[#099f79] px-8 xl:px-10 py-5 font-semibold text-white hover:bg-[#096451]">{ui("Search")}</button>
          </form>
          <p className="mt-8 text-[#50645a] dark:text-gray-300 text-lg">{ui("Popular")} {['Barbers','Groceries','Bakeries','Tailors'].map(term => <Link className="ml-4 hover:underline" href={`/search?q=${term}`} key={term}>{ui(term)}</Link>)}</p>
        </div>
        <div className="relative"><Image src="/images/slideshow/slideshow4.jpeg" alt={ui("Local shop interior")} fill priority sizes="43vw" className="object-cover"/></div>
      </section>
      <div className="mx-auto max-w-7xl w-[89%] py-7 lg:pt-14 lg:pb-20">
        <div className="lg:hidden">
        <h1 className="max-w-xl text-[31px] font-extrabold leading-[1.05] tracking-tight md:text-5xl">{ui("What are you looking for today?")}</h1>
        <form action="/search" className="mt-8 flex gap-3">
          <label className="flex min-w-0 flex-1 items-center rounded-full bg-white px-6 dark:bg-[#101b17]">
            <input aria-label={ui("Search businesses or services")} type="search" name="q" placeholder={ui("Search businesses or services")} className="h-14 min-w-0 flex-1 bg-transparent placeholder:text-[#50645a] dark:placeholder:text-gray-300" />
            <button aria-label={ui("Search")} className="p-2"><Search size={19} /></button>
          </label>
          <label className="hidden items-center gap-2 rounded-full bg-white px-5 sm:flex dark:bg-[#101b17]"><MapPin size={17}/><input aria-label={ui("Location")} name="city" placeholder={ui("City, state or ZIP")} className="bg-transparent"/></label>
        </form>
        <div className="my-5 flex gap-2.5 overflow-x-auto whitespace-nowrap text-sm font-medium">
          <Link href="/search" className="rounded-full bg-[#099f79] px-5 py-2.5 text-white">{ui("All")}</Link>
          {CATEGORIES.map(c => <Link key={c.id} href={`/search?category=${c.id}`} className="rounded-full bg-white px-5 py-2.5 hover:text-emerald-600 dark:bg-[#101b17]">{ui(c.name)}</Link>)}
        </div>
        </div>
        <section id="categories" className="hidden lg:block mb-20 scroll-mt-28">
          <h2 className="text-4xl font-bold tracking-tight mb-7">{ui("Browse by category")}</h2>
          <div className="grid grid-cols-6 gap-5">{CATEGORIES.map(c => <Link key={c.id} href={`/search?category=${c.id}`} className="flex items-center justify-center text-center px-2 h-[120px] font-bold xl:text-xl odd:bg-[#d6eee5] even:bg-white dark:odd:bg-[#154738] dark:even:bg-[#101b17] hover:underline">{ui(c.name)}</Link>)}</div>
        </section>
        <div className="mb-4 lg:mb-12 flex items-center justify-between">
          <h2 className="text-xl lg:text-4xl font-bold tracking-tight">{rated.length ? ui('Highly rated') : ui('Explore businesses')}</h2>
          <Link className="text-sm font-medium text-[#007358] dark:text-emerald-300" href={rated.length ? '/search?rating=4' : '/search'}>{ui("See all listings")}</Link>
        </div>
        <div className="-mr-5 grid snap-x auto-cols-[min(280px,84vw)] grid-flow-col gap-5 overflow-x-auto pr-5 md:auto-cols-[32%] lg:mr-0 lg:pr-0 lg:gap-8 lg:grid-flow-row lg:grid-cols-3">
          {cards.map((b,i) => <div key={b.id} className={i >= 3 ? "snap-start lg:hidden" : "snap-start"}><DirectoryCard b={b} wide /></div>)}
        </div>
        {!cards.length && <p>{data.featuredError ? ui('Could not load listings.') : ui('No listings yet.')} <Link href="/search">{ui("Search directory")}</Link></p>}
        <div className="lg:hidden"><OpenListings rows={data.featuredBusinesses} /></div>
      </div>
      {data.counts.every(n => n != null) && <section className="hidden lg:block bg-[#096451] text-white py-14">
        <div className="mx-auto max-w-7xl w-[89%] grid grid-cols-3 gap-8">
          {['verified businesses','community reviews','local listings'].map((label,i) => <div key={label} className="text-xl"><strong className="block text-6xl xl:text-7xl mb-3">{data.counts[i]?.toLocaleString('en-US')}</strong>{ui(label)}</div>)}
        </div>
      </section>}
      <section id="for-business" className="grid lg:grid-cols-[55.55%_1fr] bg-[#d6eee5] dark:bg-[#154738]">
        <div className="py-14 pl-[max(5.55vw,calc(50vw-640px))] pr-10">
          <h2 className="text-3xl lg:text-[44px] font-bold tracking-tight leading-tight">{ui("Own a business? Get listed in five minutes.")}</h2>
          <p className="my-7 text-lg">{ui("Claim your free profile, add photos and hours, and start collecting reviews today.")}</p>
          <ListBusinessButton className="inline-block rounded-full bg-[#096451] text-white px-7 py-4 font-semibold text-lg">{ui("Add your business")}</ListBusinessButton>
        </div>
        <div className="relative hidden lg:block"><Image src="/images/categories/restaurants.jpeg" fill sizes="45vw" className="object-cover" alt={ui("Restaurant meal")}/></div>
      </section>
    </div>
  )
}

async function getHomepageData(): Promise<HomepageData> {
  const supabase = await createClient()

  const [verified, reviews, businesses, featuredResult] = await Promise.all([
    supabase.from('businesses').select('id', { count: 'exact', head: true }).eq('status', 'active').eq('verified', true),
    supabase.from('reviews').select('id', { count: 'exact', head: true }),
    supabase.from('businesses').select('id', { count: 'exact', head: true }).eq('status', 'active'),
    supabase
    .from('businesses')
    .select(`
      id,
      name,
      category,
      subcategory,
      address,
      city,
      state,
      cover_image,
      rating,
      review_count,
      hours_open, days_open, price_range,
      tags,
      lat,
      lng,
      verified,
      premium,
      featured,
      country,
      plan,
      created_at,
      description,
      logo_url,
      images
    `)
    .eq('status', 'active')
    .order('featured', { ascending: false })
    .order('rating', { ascending: false, nullsFirst: false })
    .limit(60),
  ])

  if (featuredResult.error) {
    console.error(
      '[homepage] Featured businesses query failed:',
      featuredResult.error,
    )
  }

  return {
    counts: [verified.count, reviews.count, businesses.count],
    featuredBusinesses: rankBusinesses(
      (featuredResult.data as HomepageBusiness[] | null) ?? [],
    ),
    featuredError: Boolean(featuredResult.error),
  }
}
