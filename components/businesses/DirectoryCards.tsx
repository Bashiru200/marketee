'use client'
import { useTranslator } from '@/lib/useLocale'

import Image from 'next/image'
import Link from 'next/link'
import { Store } from 'lucide-react'
import { useEffect, useState } from 'react'
import { getHoursStatus } from '@/lib/businessHours'
import SaveButton from '@/components/ui/SaveButton'

type Listing = {
  id: string
  name: string
  category: string | null
  subcategory: string | null
  city: string | null
  cover_image: string | null
  rating: number | null
  review_count: number | null
  price_range: string | null
  hours_open: string | null
  days_open: string[] | null
}

export function useLocalHours(enabled = true) {
  const [time, setTime] = useState(0)
  useEffect(() => {
    if (!enabled) return
    const initial = setTimeout(() => setTime(Date.now()), 0)
    const timer = setInterval(() => setTime(Date.now()), 60000)
    return () => { clearTimeout(initial); clearInterval(timer) }
  }, [enabled])
  return time
}

export function isOpen(b: Listing) {
  const { status } = getHoursStatus(b.hours_open, b.days_open)
  return status === 'open' || status === 'closing_soon'
}

export function DirectoryCard({ b, wide, ready, save }: { b: Listing; wide?: boolean; ready?: boolean; save?: boolean }) {
  const ui = useTranslator()

  const localTime = useLocalHours(wide)
  const hours = (ready || localTime) && getHoursStatus(b.hours_open, b.days_open)
  return <article className="relative bg-white dark:bg-[#101b17] transition-shadow hover:shadow-md">
    <Link href={`/businesses/${b.id}`} className={wide ? 'block' : 'flex min-h-[118px] h-full lg:min-h-[232px]'}>
      <div className={`relative flex items-center justify-center bg-[#d7eee6] text-[#085041] ${wide ? 'aspect-[28/15] lg:aspect-[3/2]' : 'w-[34%] shrink-0'}`}>
        {b.cover_image ? <Image src={b.cover_image} alt="" fill sizes={wide ? '405px' : '330px'} className="object-cover" /> : <Store size={32} />}
      </div>
      <div className="flex min-w-0 flex-col justify-center gap-1 px-4 py-3 lg:gap-2 lg:px-7 lg:py-5">
        <h3 className="line-clamp-2 text-[17px] lg:text-2xl leading-tight font-bold tracking-tight">{b.name}</h3>
        <p className="truncate text-[13px] lg:text-base capitalize text-[#50645a] dark:text-gray-300">{[b.subcategory || ui(b.category), b.city].filter(Boolean).join(' · ')}</p>
        <p className="text-sm lg:text-lg font-semibold">{b.review_count && b.rating ? `${Number(b.rating).toFixed(1)} · ${b.review_count}${wide || save ? ' '+ui(b.review_count===1?'review':'reviews') : ''}` : ui('No reviews yet')}{b.price_range && ' · ' + b.price_range}</p>
        {hours && hours.label && <p className={`${wide ? "hidden lg:block" : ""} text-[13px] lg:text-base font-medium text-[#007358] dark:text-emerald-300`}>{ui(hours.label.replace('Open · Closes', 'Open until'))}</p>}
        {save && <span className="hidden lg:block bg-[#099f79] text-white rounded-full w-fit px-7 py-2 font-semibold">{ui("View details")}</span>}
      </div>
    </Link>
    {save && <div className="absolute left-2 top-2 lg:left-auto lg:right-8 lg:top-auto lg:bottom-6"><SaveButton businessId={b.id} size="responsive" /></div>}
  </article>
}

export function OpenListings({ rows }: { rows: Listing[] }) {
  const ui = useTranslator()

  const time = useLocalHours()
  const open = time ? rows.filter(isOpen).slice(0, 6) : []
  if (!open.length) return null
  return <section className="mt-7">
    <h2 className="mb-4 text-xl font-bold">{ui("Open now")}</h2>
    <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
      {open.map(b => <DirectoryCard key={b.id} b={b} ready />)}
    </div>
  </section>
}
