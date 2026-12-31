import { readFile } from 'node:fs/promises'
import { createClient } from '@supabase/supabase-js'

interface Listing {
  name: string
  category: string
  phone: string
  address: string
  street?: string
  city: string
  state: string
  osm_source_id: string
  lat: number
  lng: number
}

const [file, category, mode] = process.argv.slice(2)
const candidates: Listing[] = JSON.parse(await readFile(file, 'utf8'))
if (
  !['beauty', 'fashion', 'music', 'crafts', 'services', 'herbs'].includes(
    category,
  ) ||
  candidates.some(
    (row) =>
      row.category !== category ||
      !/^node\/\d+$/.test(row.osm_source_id) ||
      !/^\+1\d{10}$/.test(row.phone),
  )
) {
  throw new Error('Invalid category snapshot')
}
for (const row of candidates) {
  row.address = row.street = row.address.replace(/##+/g, '#')
  // Correct the split word on the Cleveland shop's OSM record.
  if (row.osm_source_id === 'node/9437375183' && row.name === "CJ's Pro Essional African Hair Braiding") {
    row.name = 'CJ Professional African Hair Braiding'
  }
}
const normalize = (s: string | null) =>
  s?.toLowerCase().replace(/[^a-z0-9]/g, '') || ''
const digits = (s: string | null) => normalize(s).slice(-10)
const known = new Set<string>()
function keys(row: Listing) {
  return [
    row.osm_source_id,
    digits(row.phone),
    normalize([row.state, row.city, row.name].join(' ')),
    row.address && normalize([row.state, row.city, row.address].join(' ')),
    Number.isFinite(row.lat) &&
      Number.isFinite(row.lng) &&
      [row.lat.toFixed(4), row.lng.toFixed(4)].join(','),
  ].filter((value): value is string => !!value)
}
function remember(row: Listing) {
  keys(row).forEach((key) => known.add(key))
}

async function publish() {
  const db = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } },
  )
  const run = { id: crypto.randomUUID(), started_at: new Date().toISOString() }
  const result = {
    label: 'OSM · ' + category,
    candidates: candidates.length,
    published: 0,
    duplicates: 0,
    enriched: 0,
    failed: 0,
    filters: {},
  }
  await db.from('business_import_runs').insert(run).throwOnError()
  try {
    // Include hidden and claimed listings. Never replace an owner's edits.
    for (let offset = 0; candidates.length; ) {
      const { data } = await db
        .from('businesses')
        .select('name,category,city,state,address,phone,lat,lng,osm_source_id')
        .order('id')
        .range(offset, offset + 499)
        .throwOnError()
      data.forEach(remember)
      if (data.length < 500) break
      offset += data.length
    }
    for (const row of candidates) {
      const source_id = row.osm_source_id
      const { data: seen } = await db
        .from('osm_business_imports')
        .select('source_id')
        .eq('source_id', source_id)
        .maybeSingle()
        .throwOnError()
      if (seen || keys(row).some((key) => known.has(key))) {
        result.duplicates++
        continue
      }
      // Reserve the source first so concurrent runs cannot republish it.
      const { error } = await db
        .from('osm_business_imports')
        .insert({ source_id })
      if (error?.code === '23505') {
        result.duplicates++
        continue
      }
      if (error) throw error
      try {
        const { data } = await db
          .from('businesses')
          .insert({
            ...row,
            owner_id: null,
            verified: false,
            status: 'active',
            description: row.name + ' in ' + row.city + ', ' + row.state + '.',
          })
          .select('id,status')
          .single()
          .throwOnError()
        if (data.status !== 'active')
          throw new Error('Unexpected listing status')
        await db
          .from('osm_business_imports')
          .update({ business_id: data.id })
          .eq('source_id', source_id)
          .throwOnError()
        remember(row)
        result.published++
        console.log('Published', row.name, row.city, row.state)
      } catch (err) {
        result.failed++
        console.error('Check reserved source before retry:', source_id, err)
      }
    }
  } catch (err) {
    result.failed++
    throw err
  } finally {
    console.log(JSON.stringify(result))
    await db
      .from('business_import_runs')
      .update({ finished_at: new Date().toISOString(), results: [result] })
      .eq('id', run.id)
      .throwOnError()
    if (result.failed) process.exitCode = 1
  }
}
if (mode === '--publish') await publish()
else
  for (const row of candidates)
    console.log(row.name, row.city, row.state, row.osm_source_id)
