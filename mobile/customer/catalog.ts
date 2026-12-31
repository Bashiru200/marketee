import { database } from './client'
import timezoneAt from 'tz-lookup'

export type Point = { latitude: number; longitude: number }
export type Place = { label: string; city?: string; state?: string; point?: Point }
export const nationwide: Place = { label: 'United States' }

export const categories = [
  { id: 'restaurant', label: 'Restaurants', image: require('./assets/restaurants.jpg') },
  { id: 'food', label: 'Groceries', image: require('./assets/food.jpg') },
  { id: 'beauty', label: 'Hair & Beauty', image: require('./assets/beauty.jpg') },
  { id: 'fashion', label: 'Fashion', image: require('./assets/fashion.jpg') },
  { id: 'herbs', label: 'Wellness', image: require('./assets/wellness.jpg') },
  { id: 'services', label: 'Services', image: require('./assets/services.jpg') },
  { id: 'music', label: 'Music & Arts', image: require('./assets/music.jpg') },
  { id: 'crafts', label: 'Crafts & Decor', image: require('./assets/crafts.jpg') },
  { id: 'nightlife', label: 'Bars & Nightlife', image: require('./assets/restaurants.jpg') },
] as const

export const categoryLabel = (id: string | null) => categories.find(item => item.id === id)?.label ?? id ?? 'Local business'
export const columns = 'id,name,category,description,address,city,state,cover_image,hours_open,days_open,rating,review_count,lat,lng,status'
export const detailColumns = `${columns},phone,website,email,images` as const

export type Business = {
  id: string
  name: string
  category: string | null
  description: string | null
  address: string | null
  city: string | null
  state: string | null
  cover_image: string | null
  hours_open: string | null
  days_open: string[] | null
  rating: number | null
  review_count: number | null
  status?: string | null
  lat: number | null
  lng: number | null
  phone?: string | null
  website?: string | null
  email?: string | null
  images?: string[] | null
}

export const cityLabel = (business: Business) => [business.city, business.state].filter(Boolean).join(', ')
export const pointFor = ({ lat, lng }: Business): Point | undefined =>
  lat != null && lng != null && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng)) &&
  Math.abs(lat) <= 90 && Math.abs(lng) <= 180
    ? { latitude: Number(lat), longitude: Number(lng) }
    : undefined

export function milesFrom(origin: Point | undefined, business: Business) {
  const point = pointFor(business)
  if (!origin || !point) return undefined
  const radians = Math.PI / 180
  const a = Math.sin((point.latitude - origin.latitude) * radians / 2) ** 2
    + Math.cos(origin.latitude * radians) * Math.cos(point.latitude * radians)
    * Math.sin((point.longitude - origin.longitude) * radians / 2) ** 2
  return 3958.76 * 2 * Math.asin(Math.sqrt(Math.min(1, a)))
}

export const week = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const dayKey = (day: string) => day.trim().slice(0, 3).toLowerCase()
export const isScheduled = (business: Business, day: string) => business.days_open?.some(value => dayKey(value) === dayKey(day))

function timeValue(input: string) {
  const match = /^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?$/i.exec(input.trim())
  if (!match) return undefined
  const hours = Number(match[1])
  const minutes = Number(match[2] ?? 0)
  const period = match[3]?.toUpperCase()
  if (minutes > 59 || (period ? hours < 1 || hours > 12 : hours > 23 || !match[2])) return undefined
  return (period ? hours % 12 + (period === 'PM' ? 12 : 0) : hours) * 60 + minutes
}

const zones = new Map<string, Intl.DateTimeFormat>()

export function openingStatus(business: Business, now = new Date()): 'Open now' | 'Closed' | 'Hours not set' | 'See hours' {
  if (!business.hours_open) return 'Hours not set'
  const point = pointFor(business)
  if (!point || !business.days_open?.length) return 'See hours'
  const [start, end] = business.hours_open.split(/\s*(?:[–—-]|\bto\b|\buntil\b)\s*/i)
  const open = timeValue(start)
  const close = end ? timeValue(end) : undefined
  if (open == null || close == null || open === close) return 'See hours'

  try {
    const timeZone = timezoneAt(point.latitude, point.longitude)
    let formatter = zones.get(timeZone)
    if (!formatter) {
      formatter = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      zones.set(timeZone, formatter)
    }
    const parts = Object.fromEntries(formatter.formatToParts(now).map(part => [part.type, part.value]))
    const minutes = Number(parts.hour) * 60 + Number(parts.minute)
    const today = week.indexOf(parts.weekday)
    if (today < 0 || !Number.isFinite(minutes)) return 'See hours'
    const openToday = isScheduled(business, week[today])
    const overnight = close < open
    const openYesterday = isScheduled(business, week[(today + 6) % 7])
    const active = (openToday && minutes >= open && (overnight || minutes < close))
      || (overnight && openYesterday && minutes < close)
    return active ? 'Open now' : 'Closed'
  } catch {
    return 'See hours'
  }
}

export type Filters = { query: string; category: string; nearby: boolean; open: boolean; rated: boolean }
export const emptyFilters: Filters = { query: '', category: '', nearby: false, open: false, rated: false }
const radius = 50
const algoliaApp = process.env.EXPO_PUBLIC_ALGOLIA_APP_ID
const algoliaKey = process.env.EXPO_PUBLIC_ALGOLIA_SEARCH_KEY

async function indexedIds(query: string, signal: AbortSignal): Promise<string[] | undefined> {
  if (!algoliaApp || !algoliaKey || !/^[a-z0-9]+$/i.test(algoliaApp)) return
  if (signal.aborted) return
  const controller = new AbortController()
  const cancel = () => controller.abort()
  signal.addEventListener('abort', cancel)
  const timeout = setTimeout(cancel, 2500)
  try {
    const response = await fetch(`https://${algoliaApp}-dsn.algolia.net/1/indexes/businesses/query`, {
      method: 'POST', signal: controller.signal,
      headers: { 'Content-Type': 'application/json', 'X-Algolia-Application-Id': algoliaApp, 'X-Algolia-API-Key': algoliaKey },
      body: JSON.stringify({ query, hitsPerPage: 200, attributesToRetrieve: ['objectID'] }),
    })
    if (!response.ok) return
    const result = await response.json() as { hits: { objectID: string }[] }
    return result.hits.map(hit => hit.objectID)
  } finally {
    clearTimeout(timeout)
    signal.removeEventListener('abort', cancel)
  }
}

export async function findBusinesses(filters: Filters, place: Place, signal: AbortSignal) {
  const text = filters.query.replace(/[%*_\\,()"']/g, ' ').trim()
  const ids = text ? await indexedIds(text, signal).catch(() => undefined) : undefined
  if (ids?.length === 0) return []
  const origin = place.point
  const matches: Business[] = []
  const pageSize = 200

  for (let offset = 0; ; offset += pageSize) {
    let query = database().from('businesses').select(columns).eq('status', 'active').order('id').range(offset, offset + pageSize - 1)
    if (ids) query = query.in('id', ids)
    else if (text) query = query.or(`name.ilike.%${text}%,description.ilike.%${text}%,category.ilike.%${text}%`)
    if (place.city) query = query.ilike('city', place.city.replace(/[%*_\\]/g, ''))
    if (place.state) query = query.ilike('state', place.state.replace(/[%*_\\]/g, ''))
    if (filters.category) query = query.eq('category', filters.category)
    if (filters.rated) query = query.gte('rating', 4).gt('review_count', 0)

    const { data, error } = await query.abortSignal(signal)
    if (error) throw error
    matches.push(...data as Business[])
    if (data.length < pageSize) break
  }

  const narrowed = matches.filter(business => {
    if (filters.open && openingStatus(business) !== 'Open now') return false
    return !filters.nearby || (milesFrom(origin, business) ?? Infinity) <= radius
  })
  const rank = new Map(ids?.map((id, index) => [id, index]))
  return narrowed.sort((a, b) => {
    if (filters.rated) return (b.rating ?? 0) - (a.rating ?? 0) || (b.review_count ?? 0) - (a.review_count ?? 0)
    if (origin) return (milesFrom(origin, a) ?? Infinity) - (milesFrom(origin, b) ?? Infinity) || a.name.localeCompare(b.name)
    if (ids) return (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0)
    return a.name.localeCompare(b.name)
  })
}
