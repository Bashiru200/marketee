import { readFile } from 'node:fs/promises'
import { parseArgs } from 'node:util'
import { setTimeout as delay } from 'node:timers/promises'
import { createClient } from '@supabase/supabase-js'

type City = { city: string; state: string; relation: number }
type Element = {
  type: 'node' | 'way' | 'relation'
  id: number
  tags?: Record<string, string>
  lat?: number
  lon?: number
  center?: { lat: number; lon: number }
}

const cuisines = 'african|west_african|east_african|north_african|south_african|central_african|ethiopian|eritrean|somali|nigerian|ghanaian|senegalese|liberian|sierra_leonean|cameroonian|congolese|kenyan|ugandan|tanzanian|moroccan|algerian|tunisian|egyptian|sudanese|ivorian|guinean|gambian|angolan|zimbabwean'
const market = '(african|ethiopian|eritrean|somali|nigerian|ghanaian|senegalese|kenyan|moroccan)[ -]+(market|grocery|groceries|food store|supermarket)'
const cuisinePattern = new RegExp(`^(?:${cuisines})$`, 'i')
const marketPattern = new RegExp(`\\b(?:${market})\\b`, 'i')

function parseCities(input: unknown): City[] {
  if (!Array.isArray(input) || input.length === 0 || !input.every(item =>
    item && typeof item.city === 'string' && item.city.trim().length >= 2 && item.city.length <= 80 &&
    /^[A-Z]{2}$/.test(item.state) && Number.isSafeInteger(item.relation) && item.relation > 0
  )) throw new Error('The city file must contain city, two-letter US state, and positive OSM relation ID for each city.')
  const cities = input.map(({ city, state, relation }) => ({ city: city.trim(), state, relation }))
  if (new Set(cities.map(city => city.relation)).size !== cities.length) throw new Error('Each city relation must appear once.')
  return cities
}

function listingFor(element: Element, city: City) {
  const tags = element.tags ?? {}
  const name = tags.name?.trim()
  const cuisine = (tags.cuisine ?? '').split(';').map(token => token.trim().replaceAll(' ', '_'))
    .find(token => cuisinePattern.test(token))
  const foodService = ['restaurant', 'fast_food', 'cafe'].includes(tags.amenity ?? '') && cuisine !== undefined
  const grocery = ['supermarket', 'convenience', 'greengrocer', 'food'].includes(tags.shop ?? '') && name && marketPattern.test(name)
  const position = element.center ?? { lat: element.lat, lon: element.lon }
  if (!name || name.length > 100 || !Number.isFinite(position.lat) || !Number.isFinite(position.lon) || (!foodService && !grocery)) return null

  const digits = (tags['contact:phone'] || tags.phone || '').split(';')[0].replace(/\D/g, '')
  const phone = /^(1)?[2-9]\d{2}[2-9]\d{6}$/.test(digits) ? `+1${digits.slice(-10)}` : null
  const email = (tags['contact:email'] || tags.email || '').split(';')[0].trim()
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null
  if (!phone && !validEmail) return null

  const website = (tags['contact:website'] || tags.website || '').trim()
  const street = tags['addr:street']?.trim()
  const address = street ? [tags['addr:housenumber'], street, tags['addr:unit'] && `#${tags['addr:unit']}`].filter(Boolean).join(' ') : null

  return {
    source_id: `${element.type}/${element.id}`,
    name,
    category: foodService ? 'restaurant' : 'food',
    description: foodService && cuisine
      ? `Food service listing with ${cuisine.replaceAll('_', ' ')} cuisine in ${city.city}, ${city.state}.`
      : `African grocery listing in ${city.city}, ${city.state}.`,
    city: city.city,
    state: city.state,
    address,
    zip: /^\d{5}(-\d{4})?$/.test(tags['addr:postcode'] ?? '') ? tags['addr:postcode'] : null,
    phone,
    email: validEmail,
    website: /^https?:\/\/[^\s]+$/i.test(website) ? website : null,
    lat: position.lat,
    lng: position.lon,
  }
}

async function queryOverpass(query: string) {
  const endpoint = process.env.OVERPASS_URL || 'https://overpass-api.de/api/interpreter'
  const request = () => fetch(endpoint, {
    method: 'POST',
    headers: { 'User-Agent': 'Markeetee directory importer (https://www.markeetee.com/contact)' },
    body: new URLSearchParams({ data: query }),
    signal: AbortSignal.timeout(60_000),
  })
  const response = await request()
  if (![429, 502, 503, 504].includes(response.status)) return response

  const retryAfter = response.headers.get('Retry-After')
  const retrySeconds = retryAfter == null ? 5 : Number(retryAfter)
  if (!Number.isFinite(retrySeconds) || retrySeconds > 30) return response
  await response.body?.cancel()
  await delay(Math.max(5, retrySeconds) * 1000)
  return request()
}

async function discover(city: City) {
  const query = `[out:json][timeout:45];
    relation(${city.relation})["boundary"="administrative"];
    out tags;
    map_to_area -> .city;
    (
      nwr["name"]["amenity"~"^(restaurant|fast_food|cafe)$"]["cuisine"~"(^|;)[ ]*(${cuisines.replaceAll('_', '[ _]')})[ ]*(;|$)",i](area.city);
      nwr["name"~"${market}",i]["shop"~"^(supermarket|convenience|greengrocer|food)$"](area.city);
    );
    out center;`
  const response = await queryOverpass(query)
  if (!response.ok) throw new Error(`Overpass returned HTTP ${response.status}`)
  const { elements, remark } = await response.json() as { elements?: Element[]; remark?: string }
  if (remark || !Array.isArray(elements)) throw new Error('Overpass did not return a complete result')
  const boundary = elements.find(element => element.type === 'relation' && element.id === city.relation)
  if (boundary?.tags?.name?.trim().toLowerCase() !== city.city.toLowerCase()) {
    throw new Error(`Relation ${city.relation} didn’t match the configured city name`)
  }
  return elements.flatMap(element => {
    if (element === boundary) return []
    const listing = listingFor(element, city)
    return listing ? [listing] : []
  })
}

async function main() {
  const { values } = parseArgs({ options: {
    cities: { type: 'string' },
    publish: { type: 'boolean', default: false },
  } })
  if (!values.cities) throw new Error('Usage: import-osm-businesses.mts --cities <file.json> [--publish]')
  const cities = parseCities(JSON.parse(await readFile(values.cities, 'utf8')))
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (values.publish && (!url || !key)) throw new Error('Set the Supabase URL and service role key to publish.')
  const db = values.publish ? createClient(url!, key!, { auth: { persistSession: false } }) : null

  for (const city of cities) {
    const label = `${city.city}, ${city.state}`
    try {
      const candidates = await discover(city)
      let published = 0
      for (const candidate of candidates) {
        if (!db) {
          console.log(`[Preview] ${label} · ${candidate.name} · ${candidate.category} · ${candidate.source_id}`)
          continue
        }
        const { data, error } = await db.rpc('import_osm_business', { listing: candidate })
        if (error) {
          process.exitCode = 1
          console.error(`[${label}] ${candidate.source_id}: ${error.message}`)
          continue
        }
        if (data === true) published++
      }
      console.log(`[${label}] ${candidates.length} candidates${db ? `, ${published} published` : ''}`)
    } catch (error) {
      process.exitCode = 1
      console.error(`[${label}] ${error instanceof Error ? error.message : 'Import failed'}`)
    }
  }
}

main().catch(error => {
  process.exitCode = 1
  console.error(error instanceof Error ? error.message : 'Import failed')
})
