import { execFile } from 'node:child_process'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { parseArgs, promisify } from 'node:util'
import { setTimeout as delay } from 'node:timers/promises'
import { createClient } from '@supabase/supabase-js'

type City = { city: string; state: string; relation: number; extractUrl?: string; addressCities?: string[] }
type Element = {
  type: 'node' | 'way' | 'relation'
  id: number
  addressCity?: string
  tags?: Record<string, string>
  lat?: number
  lon?: number
  center?: { lat: number; lon: number }
}

const cuisines = 'african|west_african|east_african|north_african|south_african|central_african|ethiopian|eritrean|somali|nigerian|ghanaian|senegalese|liberian|sierra_leonean|cameroonian|congolese|kenyan|ugandan|tanzanian|moroccan|algerian|tunisian|egyptian|sudanese|ivorian|guinean|gambian|angolan|zimbabwean|cabo_verdean|cape_verdean|burundian|rwandan|malian|togolese|beninese|mauritanian|zambian|malawian|mozambican|madagascan|malagasy|djiboutian|south_sudanese|swahili|jollof|injera|suya'
const origin = cuisines.replaceAll('_', '[ -]+')
const market = `(${origin})[ -]+((international|specialty)[ -]+)?(market|markets|grocery|groceries|foods|food store|supermarket)`
const restaurant = `(${origin})[ -]+(restaurant|kitchen|cuisine|grill|cafe|food|dining|bistro)|jollof|injera|suya`
const restaurantPattern = new RegExp(`\\b(?:${restaurant})\\b`, 'i')
const cuisinePattern = new RegExp(`^(?:${cuisines})$`, 'i')
const marketPattern = new RegExp(`\\b(?:${market})\\b`, 'i')

function parseCities(input: unknown): City[] {
  if (!Array.isArray(input) || input.length === 0 || !input.every(item =>
    item && (item.addressCities === undefined || (Array.isArray(item.addressCities) &&
      item.addressCities.every((name: unknown) => typeof name === 'string' && name.trim() === name && name.length >= 2 && name.length <= 80))) &&
    typeof item.city === 'string' && item.city.trim().length >= 2 && item.city.length <= 80 &&
    /^[A-Z]{2}$/.test(item.state) && Number.isSafeInteger(item.relation) && item.relation > 0
  )) throw new Error('The city file must contain city, two-letter US state, and positive OSM relation ID for each city.')
  const cities = input.map(({ city, state, relation, extractUrl, addressCities }) => ({ addressCities, city: city.trim(), state, relation, extractUrl }))
  if (new Set(cities.map(city => city.relation)).size !== cities.length) throw new Error('Each city relation must appear once.')
  return cities
}

type Counts = Record<string, number>
function listingFor(element: Element, city: City, counts: Counts) {
  function reject(reason: string) {
    counts[reason] = (counts[reason] ?? 0) + 1
    return null
  }
  const tags = element.tags ?? {}
  const name = tags.name?.trim()
  const cuisine = (tags.cuisine ?? '').split(';').map(token => token.trim().replace(/[ -]+/g, '_'))
    .find(token => cuisinePattern.test(token))
  const foodService = ['restaurant', 'fast_food', 'cafe'].includes(tags.amenity ?? '') && (cuisine !== undefined || restaurantPattern.test(name ?? ''))
  const grocery = ['supermarket', 'convenience', 'greengrocer', 'food'].includes(tags.shop ?? '') && name && marketPattern.test(name)
  const position = element.center ?? { lat: element.lat, lon: element.lon }
  if (!name || name.length > 100 || !Number.isFinite(position.lat) || !Number.isFinite(position.lon)) return reject('invalid_record')
  if (!foodService && !grocery) return reject('unmatched_category_or_name')

  const digits = (tags['contact:phone'] || tags.phone || '').split(';')[0].replace(/\D/g, '')
  const phone = /^(1)?[2-9]\d{2}[2-9]\d{6}$/.test(digits) ? `+1${digits.slice(-10)}` : null
  const email = (tags['contact:email'] || tags.email || '').split(';')[0].trim()
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null
  if (!phone && !validEmail) return reject('invalid_contact')

  const website = (tags['contact:website'] || tags.website || '').trim()
  const street = tags['addr:street']?.trim()
  const address = street ? [tags['addr:housenumber'], street, tags['addr:unit'] && `#${tags['addr:unit']}`].filter(Boolean).join(' ') : null

  return {
    source_id: `${element.type}/${element.id}`,
    name,
    category: foodService ? 'restaurant' : 'food',
    description: foodService
      ? `Food service listing with ${cuisine?.replaceAll('_', ' ') ?? 'African'} cuisine in ${city.city}, ${city.state}.`
      : `African grocery listing in ${city.city}, ${city.state}.`,
    city: city.city,
    state: city.state,
    address,
    zip: /^\d{5}(-\d{4})?$/.test(tags['addr:postcode'] ?? '') ? tags['addr:postcode'] : null,
    phone,
    email: validEmail,
    hours_open: tags.opening_hours?.trim().slice(0, 200) || null,
    website: /^https?:\/\/[^\s]+$/i.test(website) ? website : null,
    lat: position.lat,
    lng: position.lon,
  }
}

async function queryOverpass(query: string) {
  const endpoint = process.env.OVERPASS_URL
  if (!endpoint) throw new Error('Set OVERPASS_URL or use --extracts to read local OpenStreetMap extracts.')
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
    relation(${city.relation})["boundary"~"^(administrative|place)$"];
    out tags;
    map_to_area -> .city;
    (
      nwr["name"]["amenity"~"^(restaurant|fast_food|cafe)$"]["cuisine"~"(^|;)[ ]*(${cuisines.replaceAll('_', '[ _]')})[ ]*(;|$)",i](area.city);
      nwr["name"~"${restaurant}",i]["amenity"~"^(restaurant|fast_food|cafe)$"](area.city);
      nwr["name"~"${market}",i]["shop"~"^(supermarket|convenience|greengrocer|food)$"](area.city);
    );
    out center;`
  const response = await queryOverpass(query)
  if (!response.ok) throw new Error(`Overpass returned HTTP ${response.status}`)
  if (!response.headers.get('content-type')?.includes('json')) {
    throw new Error('Overpass returned a non-JSON response. Retry with a working endpoint or use --extracts.')
  }
  const { elements, remark, error } = await response.json() as { elements?: Element[]; remark?: string; error?: string }
  if (remark || error || !Array.isArray(elements)) throw new Error(error ?? remark ?? 'Overpass did not return a complete result')
  return elements
}

async function refreshExtract(directory: string, city: City) {
  if (typeof city.extractUrl !== 'string' || !city.extractUrl.startsWith('https://')) {
    throw new Error('An HTTPS extractUrl is required for automatic downloads.')
  }

  const target = join(directory, `${city.relation}.osm.pbf`)
  const partial = `${target}.${process.pid}.part`
  const cacheExists = await stat(target).then(file => file.isFile(), () => false)
  const conditional = cacheExists ? ['--time-cond', target] : []
  try {
    const { stdout } = await promisify(execFile)('curl', [
      '--fail', '--silent', '--show-error', '--location',
      '--proto', '=https', '--proto-redir', '=https',
      '--connect-timeout', '30', '--max-time', '28800',
      '--output', partial, '--write-out', '%{http_code}',
      ...conditional, city.extractUrl,
    ])
    if (stdout === '304' && cacheExists) return
    if (stdout !== '200' || !(await stat(partial)).size) throw new Error(`Invalid extract download (HTTP ${stdout})`)
    await rename(partial, target)
  } finally {
    await rm(partial, { force: true })
  }
}

async function readExtract(directory: string, city: City, sourceRelation = city.relation) {
  const script = fileURLToPath(new URL('./read-osm-extract.py', import.meta.url))
  const extract = join(directory, `${sourceRelation}.osm.pbf`)
  const { stdout } = await promisify(execFile)('python3', [script, extract, String(city.relation),
    JSON.stringify(city.addressCities?.map(name => [name, city.state]) ?? [])], {
    maxBuffer: 32 * 1024 * 1024,
    timeout: 900_000,
  })
  return JSON.parse(stdout) as { elements: Element[]; counts: Counts }
}

function candidatesFor(elements: Element[], city: City, counts: Counts) {
  const boundary = elements.find(element => element.type === 'relation' && element.id === city.relation)
  if (boundary?.tags?.name?.trim().toLowerCase() !== city.city.toLowerCase()) {
    throw new Error(`Relation ${city.relation} didn’t match the configured city name`)
  }
  return elements.flatMap(element => {
    if (element === boundary) return []
    const addressCity = element.addressCity
    const listing = listingFor(element, addressCity ? { ...city, city: addressCity } : city, counts)
    return listing ? [listing] : []
  })
}

// External records stay out of the OSM identity namespace and publication RPC.
async function reviewLeads(path: string, cities: City[]) {
  const locations = new Map<string, City>()
  for (const city of cities) {
    for (const name of [city.city, ...city.addressCities ?? []]) {
      locations.set(`${name.toLowerCase()},${city.state}`, { ...city, city: name })
    }
  }
  const counts: Counts = {}
  const leads = new Map()
  const rows = JSON.parse(await readFile(path, 'utf8'))
  if (!Array.isArray(rows)) throw new Error('Expected a JSON array of external leads')
  for (const row of rows) {
    const city = locations.get(`${String(row?.city).toLowerCase()},${row?.state}`)
    if (!city || typeof row.source !== 'string' || !row.source.trim() ||
        !row.tags || !Object.values(row.tags).every(value => typeof value === 'string') ||
        !(Math.abs(row.lat) <= 90 && Math.abs(row.lon) <= 180)) {
      counts.invalid_or_outside = (counts.invalid_or_outside ?? 0) + 1
      continue
    }
    const listing = listingFor({ type: 'node', id: 0, tags: row.tags, lat: row.lat, lon: row.lon }, city, counts)
    if (!listing) continue
    const key = JSON.stringify([city.state, city.city, listing.name.toLowerCase(), listing.address, listing.phone, listing.email])
    leads.set(key, { ...listing, source_id: undefined, source: row.source })
  }
  await writeFile(path + '.review.json', JSON.stringify([...leads.values()], null, 2), { mode: 0o600 })
  console.log('External leads for review', leads.size, counts)
}

async function main() {
  const { values } = parseArgs({ options: {
    cities: { type: 'string' },
    'review-leads': { type: 'string' },
    extracts: { type: 'string' },
    'refresh-extracts': { type: 'boolean', default: false },
    publish: { type: 'boolean', default: false },
  } })
  if (!values.cities) throw new Error('Usage: import-osm-businesses.mts --cities <file.json> [--extracts <directory> [--refresh-extracts]] [--publish]')
  if (values['refresh-extracts'] && !values.extracts) throw new Error('--refresh-extracts requires --extracts.')
  if (values.extracts && values['refresh-extracts']) await mkdir(values.extracts, { recursive: true })
  const cities = parseCities(JSON.parse(await readFile(values.cities, 'utf8')))
  if (values['review-leads']) {
    if (values.publish) throw new Error('External leads require manual review')
    return reviewLeads(values['review-leads'], cities)
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY
  if (values.publish && (!url || !key)) throw new Error('Set the Supabase URL and service role key to publish.')
  const db = values.publish ? createClient(url!, key!, { auth: { persistSession: false } }) : null

  const run = { id: crypto.randomUUID(), started_at: new Date().toISOString() }
  const results: { label: string; candidates: number; published: number; duplicates: number;
    enriched: number; failed: number; filters: Counts }[] = []
  let tracking = false
  if (db) {
    const { error } = await db.from('business_import_runs').insert(run)
    tracking = !error
    if (error) console.warn('Import history unavailable:', error.message)
  }
  async function saveProgress(done = false) {
    if (!db || !tracking) return
    const { error } = await db.from('business_import_runs')
      .update({ results, finished_at: done ? new Date().toISOString() : null }).eq('id', run.id)
    if (error) console.warn('Cannot update import history:', error.message)
  }

  const refreshes = new Map<string, Promise<{ sourceRelation: number; error?: unknown }>>()
  const downloadQueue = Array.from({ length: 4 }, () => Promise.resolve())
  const directory = values.extracts

  const pending = new Map(cities.map(city => {
    const source = city.extractUrl ?? String(city.relation)
    let refresh = refreshes.get(source)
    if (directory && values['refresh-extracts'] && !refresh) {
      const lane = refreshes.size % downloadQueue.length
      refresh = downloadQueue[lane].then(async () => {
        const label = `${city.city}, ${city.state}`
        console.log(`[${label}] Refreshing map extract`)
        try {
          await refreshExtract(directory, city)
          console.log(`[${label}] Map extract ready`)
          return { sourceRelation: city.relation }
        } catch (error) {
          return { sourceRelation: city.relation, error }
        }
      })
      downloadQueue[lane] = refresh.then(() => undefined)
      refreshes.set(source, refresh)
    }
    return [city.relation, Promise.resolve(refresh).then(refreshed => ({ city, refreshed }))] as const
  }))
  while (pending.size) {
    const { city, refreshed } = await Promise.race(pending.values())
    pending.delete(city.relation)
    const label = `${city.city}, ${city.state}`
    const result = { label, candidates: 0, published: 0, duplicates: 0, enriched: 0, failed: 0, filters: {} as Counts }
    results.push(result)
    try {
      if (refreshed?.error) throw refreshed.error
      const { elements, counts } = values.extracts ? await readExtract(values.extracts, city, refreshed?.sourceRelation) : { elements: await discover(city), counts: {} as Counts }
      const candidates = candidatesFor(elements, city, counts)
      const byCity: Counts = {}
      result.candidates = candidates.length
      result.filters = counts
      for (const candidate of candidates) {
        byCity[candidate.city] = (byCity[candidate.city] ?? 0) + 1
        if (!db) {
          console.log(`[Preview] ${candidate.city}, ${candidate.state} · ${candidate.name} · ${candidate.category} · ${candidate.source_id}`)
          continue
        }
        const { data, error } = await db.rpc('import_osm_business', { listing: candidate })
        if (error) {
          result.failed++
          process.exitCode = 1
          console.error(`[${label}] ${candidate.source_id}: ${error.message}`)
          continue
        }
        if (data === true) result.published++
        else result.duplicates++
        // A duplicate can be an unrelated directory match. Only update the original OSM record.
        let changed = false
        for (const field of ['website', 'hours_open', 'address', 'zip'] as const) {
          const value = candidate[field]
          if (!value || (data === true && field !== 'hours_open')) continue
          const { data: updated, error: updateError } = await db.from('businesses')
            .update({ [field]: value }).eq('osm_source_id', candidate.source_id)
            .eq('status', 'active').eq('verified', false).is('owner_id', null)
            .is(field, null).select('id')
          if (updateError) {
            result.failed++
            process.exitCode = 1
            console.error(`[${label}] ${candidate.source_id} ${field}: ${updateError.message}`)
            break
          }
          if (updated?.length) changed = true
        }
        if (changed) result.enriched++
      }
      console.log(`[${label}] ${JSON.stringify({ extractFilters: counts, candidatesByCity: byCity, ...(db && { previouslyHandledOrMatched: result.duplicates, failed: result.failed, enriched: result.enriched }) })}`)
      console.log(`[${label}] ${candidates.length} candidates${db ? `, ${result.published} published` : ''}`)
    } catch (error) {
      result.failed++
      process.exitCode = 1
      console.error(`[${label}] ${error instanceof Error ? error.message : 'Import failed'}`)
    }
    await saveProgress(pending.size === 0)
  }
}

main().catch(error => {
  process.exitCode = 1
  console.error(error instanceof Error ? error.message : 'Import failed')
})
