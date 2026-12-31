/// <reference types="google.maps" />
'use client'
import { useTranslator } from '@/lib/useLocale'
import { Rows } from '@/components/ui/Skeletons'
import Image from 'next/image'
import ListBusinessButton from '@/components/ui/ListBusinessButton'
import s from '../info.module.css'
import { AFRICAN_FLAGS } from '@/lib/africanFlags'
import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import type { ElementType } from 'react'
import {
  APIProvider, Map as GoogleMap, AdvancedMarker, useMap, useMapsLibrary
} from '@vis.gl/react-google-maps'
import {
  Search, X, MapPin, Loader2, Navigation, Clock, Globe2,
  Utensils, ShoppingBag, Scissors, Shirt, Leaf, Music,
  Wrench, Wine, Palette, Store,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'
import { getHoursStatus } from '@/lib/businessHours'

const GOOGLE_MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY!
const DEFAULT_CENTER  = { lat: 39.5, lng: -98.35 }
const DEFAULT_ZOOM    = 4


const CATEGORY_META: Record<string, {
  label: string
  shortLabel: string
  icon: ElementType
  color: string
  bg: string
  border: string
}> = {
  all:        { label:'All',         shortLabel:'All',     icon:Globe2,      color:'#085041', bg:'#E1F5EE', border:'#9FE1CB' },
  restaurant: { label:'Restaurants', shortLabel:'Food',    icon:Utensils,    color:'#6D28D9', bg:'#F0EBFF', border:'#C4B5FD' },
  food:       { label:'Groceries',   shortLabel:'Market',  icon:ShoppingBag, color:'#0F6E56', bg:'#E1F5EE', border:'#9FE1CB' },
  beauty:     { label:'Beauty',      shortLabel:'Beauty',  icon:Scissors,    color:'#BE185D', bg:'#FCE7F3', border:'#F9A8D4' },
  fashion:    { label:'Fashion',     shortLabel:'Style',   icon:Shirt,       color:'#B45309', bg:'#FEF3C7', border:'#FCD34D' },
  services:   { label:'Services',    shortLabel:'Service', icon:Wrench,      color:'#475569', bg:'#F1F5F9', border:'#CBD5E1' },
  herbs:      { label:'Wellness',    shortLabel:'Wellness',icon:Leaf,        color:'#4D7C0F', bg:'#ECFCCB', border:'#BEF264' },
  music:      { label:'Music',       shortLabel:'Music',   icon:Music,       color:'#C2410C', bg:'#FFEDD5', border:'#FDBA74' },
  crafts:     { label:'Crafts',      shortLabel:'Crafts',  icon:Palette,     color:'#0369A1', bg:'#E0F2FE', border:'#7DD3FC' },
  nightlife:  { label:'Nightlife',   shortLabel:'Night',   icon:Wine,        color:'#5B21B6', bg:'#EDE9FE', border:'#C4B5FD' },
}

const CATEGORIES = [
  'all',
  'restaurant',
  'food',
  'beauty',
  'fashion',
  'services',
  'herbs',
  'music',
  'crafts',
  'nightlife',
]

function getCategoryMeta(category: string | null | undefined) {
  return CATEGORY_META[category ?? ''] ?? { label:'Business', shortLabel:'Biz', icon:Store, color:'#085041', bg:'#E1F5EE', border:'#9FE1CB' }
}

function distanceMiles(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 3958.8, dLat = (lat2-lat1)*Math.PI/180, dLng = (lng2-lng1)*Math.PI/180
  const a = Math.sin(dLat/2)**2 + Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLng/2)**2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a))
}

interface BusinessRow {
  id: string; name: string; category: string | null
  price_range: string | null
  street: string | null; address: string | null; city: string | null
  state: string | null; phone: string | null; country: string | null
  cover_image: string | null; rating: number; review_count: number
  verified: boolean; featured: boolean; plan: string | null
  lat: number; lng: number; hours_open?: string | null; days_open?: string[] | null
}

// ── Location search autocomplete ──────────────────────────────────────────
function LocationSearch({ onPlace }: { onPlace: (lat: number, lng: number) => void }) {
  const ui = useTranslator()

  const placesLib = useMapsLibrary('places')
  const inputRef  = useRef<HTMLInputElement>(null)
  const [value, setValue] = useState('')

  useEffect(() => {
    if (!placesLib || !inputRef.current) return
    const ac = new placesLib.Autocomplete(inputRef.current, {
      types: ['(cities)'], componentRestrictions: { country:'us' },
    })
    const listener = ac.addListener('place_changed', () => {
      const p = ac.getPlace()
      if (p.geometry?.location) {
        onPlace(p.geometry.location.lat(), p.geometry.location.lng())
        setValue(p.name ?? '')
      }
    })
    return () => listener.remove()
  }, [placesLib, onPlace])

  return (
    <div className="flex min-w-0 items-center gap-1 border-t border-gray-100 pt-2 sm:border-l sm:border-t-0 sm:pl-3 sm:pt-0">
      <button type="button" aria-label={ui("Search by city")} onClick={() => inputRef.current?.focus()}
        className="flex h-6 w-7 shrink-0 items-center justify-center text-gray-500">
        <MapPin size={16} />
      </button>
      <input ref={inputRef} value={value} onChange={e => setValue(e.target.value)}
        aria-label={ui("City")} placeholder={ui("Location…")}
        className="w-full min-w-0 text-sm bg-transparent outline-none text-gray-700 placeholder-gray-400 sm:w-28" />
      {value && (
        <button onClick={() => setValue('')}>
          <X size={11} className="text-gray-400" />
        </button>
      )}
    </div>
  )
}

// ── Map bounds fitter ─────────────────────────────────────────────────────
// Group pins in fixed Web Mercator cells so clusters stay stable while panning.
function groupPins(rows: BusinessRow[], zoom: number) {
  if (zoom >= 16) return rows.map(row => [row])
  const cells = new Map<string, BusinessRow[]>()
  const scale = 256 * 2 ** Math.floor(zoom) / 64
  for (const row of rows) {
    const x = Math.floor((row.lng / 360 + 0.5) * scale)
    const sin = Math.max(-0.9999, Math.min(0.9999, Math.sin(row.lat * Math.PI / 180)))
    const y = Math.floor((0.5 - Math.atanh(sin) / (2 * Math.PI)) * scale)
    const key = x + ',' + y
    const group = cells.get(key)
    if (group) group.push(row)
    else cells.set(key, [row])
  }
  return [...cells.values()]
}

function CameraController({ center, zoom }: { center: { lat: number; lng: number }; zoom: number }) {
  const map = useMap()

  useEffect(() => {
    if (!map) return
    map.panTo(center)
    map.setZoom(zoom)
  }, [center, map, zoom])

  return null
}

function BoundsFitter({ businesses, trigger }: { businesses: BusinessRow[]; trigger: number }) {
  const map = useMap()
  const lastFit = useRef<number | null>(null)
  useEffect(() => {
    if (!map || businesses.length === 0 || lastFit.current === trigger) return
    lastFit.current = trigger
    if (businesses.length === 1) {
      map.panTo({ lat: businesses[0].lat, lng: businesses[0].lng })
      map.setZoom(14)
      return
    }
    const bounds = new google.maps.LatLngBounds()
    businesses.forEach(b => bounds.extend({ lat: b.lat, lng: b.lng }))
    map.fitBounds(bounds, { top: 120, bottom: 160, left: 40, right: 40 })
  }, [businesses, map, trigger])
  return null
}

// ── Main ──────────────────────────────────────────────────────────────────
export default function MapPage() {
  const ui = useTranslator()

  const supabase = useMemo(() => createClient(), [])

  const [businesses,   setBusinesses]   = useState<BusinessRow[]>([])
  const [loading,      setLoading]      = useState(true)
  const [search,       setSearch]       = useState('')
  const [category,     setCategory]     = useState('all')
  const [selectedId,   setSelectedId]   = useState<string | null>(null)
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null)
  const [locating,     setLocating]     = useState(false)
  const [showList,     setShowList]     = useState(false)
  const [locationZoom, setLocationZoom] = useState<number | null>(null)
  const [area, setArea] = useState<google.maps.LatLngBounds | null>(null)
  const [moved, setMoved] = useState(false)
  const [zoomLevel, setZoomLevel] = useState(DEFAULT_ZOOM)
  const mapRef = useRef<google.maps.Map | null>(null)
  const locateLabel = locationZoom === 11 ? 'Zoom to my neighborhood' : 'Zoom to my city'

  function resetView() {
    setAutoFit(true)
    setLocationZoom(null)
    setArea(null)
    setMoved(false)
  }
  const [autoFit, setAutoFit] = useState(true)
  const [fitTrigger,   setFitTrigger]   = useState(0)
  const [mapCenter,    setMapCenter]    = useState(DEFAULT_CENTER)
  const [mapZoom,      setMapZoom]      = useState(DEFAULT_ZOOM)
  const [isDarkMode,   setIsDarkMode]   = useState(false)

  const brightGreen = isDarkMode ? '#34F5A6' : '#1D9E75'
  const deepGreen = isDarkMode ? '#9FE1CB' : '#085041'
  const darkGreen = isDarkMode ? '#10B981' : '#085041'
  const [openOnly, setOpenOnly] = useState(false)

  useEffect(() => {
    async function load() {
      const { data } = await supabase
        .from('businesses')
        .select('id,name,category,price_range,street,address,city,state,phone,country,cover_image,rating,review_count,verified,featured,plan,lat,lng,hours_open,days_open')
        .not('lat', 'is', null).not('lng', 'is', null)
        .order('featured', { ascending: false })
        .order('rating',   { ascending: false })
      setBusinesses((data ?? []) as BusinessRow[])
      setLoading(false)
    }
    load()
  }, [supabase])

  useEffect(() => {
    const updateMode = () => {
      setIsDarkMode(document.documentElement.classList.contains('dark'))
    }

    updateMode()
    const observer = new MutationObserver(updateMode)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [])

  // ── Filtered businesses ────────────────────────────────────────────────
  const candidates = area ? businesses.filter(b => area.contains(b)) : businesses
  const filtered = candidates.filter(b => {
    const q = search.toLowerCase()
    const matchSearch = !search
      || b.name.toLowerCase().includes(q)
      || (b.city ?? '').toLowerCase().includes(q)
      || (b.category ?? '').toLowerCase().includes(q)
    const matchCat = category === 'all' || b.category === category
    if (openOnly && !['open','closing_soon'].includes(getHoursStatus(b.hours_open,b.days_open).status)) return false
    return matchSearch && matchCat
  })

  // Sort by distance if we have user location
  const sorted = userLocation
    ? [...filtered].sort((a, b) =>
        distanceMiles(userLocation.lat, userLocation.lng, a.lat, a.lng) -
        distanceMiles(userLocation.lat, userLocation.lng, b.lat, b.lng)
      )
    : filtered

  const selected   = businesses.find(b => b.id === selectedId) ?? null
  const hoursStatus = selected ? getHoursStatus(selected.hours_open, selected.days_open ?? []) : null

  // ── Category click — zoom to user location nearby results ─────────────
  function handleCategoryClick(catId: string) {
    resetView()
    setCategory(catId === category ? 'all' : catId)
    setSelectedId(null)
    setFitTrigger(t => t + 1)
  }

  // ── Locate me ─────────────────────────────────────────────────────────
  const [locationError, setLocationError] = useState('')
  function locateMe() {
    setLocationError('')
    if (locationZoom && userLocation) {
      const zoom = locationZoom === 11 ? 15 : 11
      setMapCenter({ ...userLocation })
      setLocationZoom(zoom)
      setMapZoom(zoom)
      setMoved(false)
      setShowList(false)
      return
    }
    if (!navigator.geolocation) {
      setLocationError('Location unavailable. Search by city instead.')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      pos => {
        const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude }
        setAutoFit(false)
        setUserLocation(loc)
        setMapCenter(loc)
        const zoom = 11
        setLocationZoom(zoom)
        setArea(null)
        setMoved(false)
        setSelectedId(null)
        setShowList(false)
        setMapZoom(zoom)
        setLocating(false)
      },
      error => {
        setLocating(false)
        setLocationError(error.code === 1
          ? 'Allow location access or search by city.'
          : 'Location unavailable. Try again or search by city.')
      },
      { timeout: 10000, maximumAge: 60000 }
    )
  }

  function handlePinClick(b: BusinessRow) {
    setLocationZoom(null)
    setAutoFit(false)
    setSelectedId(b.id === selectedId ? null : b.id)
    setMapCenter({ lat: b.lat - 0.003, lng: b.lng })
    setMapZoom(16)
  }

  const handlePlace = useCallback((lat: number, lng: number) => {
    setLocationZoom(null)
    setArea(null)
    setMoved(false)
    setAutoFit(false)
    setUserLocation({ lat, lng })
    setMapCenter({ lat, lng })
    setMapZoom(13)
    setSelectedId(null)
    setShowList(false)
    setLocationError('')
  }, [])

  // Nearby count (within 10 miles of user)
  const nearbyCount = userLocation
    ? filtered.filter(b => distanceMiles(userLocation.lat, userLocation.lng, b.lat, b.lng) <= 10).length
    : null

  return (
    <APIProvider apiKey={GOOGLE_MAPS_KEY}>
      <div className="grid lg:grid-cols-[33.33%_1fr] lg:h-[clamp(680px,calc(100dvh-6rem),896px)]">
        <aside className="directory-sidebar hidden lg:flex flex-col min-h-0 px-6 xl:px-10 pt-9">
          <h1 className="text-[clamp(30px,2.8vw,40px)] leading-[1.05] font-bold tracking-tight">{ui("Everything nearby,")}<br/>{ui("on one map.")}</h1>
          <input aria-label={ui("Search businesses or services")} placeholder={ui("Search businesses or services")} value={search}
            onChange={e => { resetView(); setSelectedId(null); setSearch(e.target.value); setFitTrigger(t => t+1) }}
            className="mt-8 rounded-full bg-[#f3f7f5] text-[#132820] px-6 min-h-14"/>
          <LocationSearch onPlace={handlePlace}/>
          <div className="flex gap-2 overflow-x-auto whitespace-nowrap text-sm my-4 shrink-0 pb-1">
            <button aria-pressed={openOnly} onClick={() => { setOpenOnly(!openOnly); setSelectedId(null); setFitTrigger(t => t+1) }}
              className="rounded-full bg-[#f3f7f5] text-[#132820] px-4 py-2 aria-pressed:bg-[#099f79] aria-pressed:text-white">{ui("Open now")}</button>
            {CATEGORIES.filter(id => id !== 'all').map(id => <button key={id} aria-pressed={category === id} onClick={() => handleCategoryClick(id)}
              className="rounded-full bg-[#f3f7f5] text-[#132820] px-4 py-2 aria-pressed:bg-[#099f79] aria-pressed:text-white">{ui(getCategoryMeta(id).shortLabel)}</button>)}
          </div>
          <div aria-live="polite" className="mb-2 text-sm opacity-75">{loading ? ui('Loading…') : sorted.length + ' '+ui(sorted.length===1?'business':'businesses')}{area && ui(' in this area')}</div>
          <div className="overflow-auto">
            {loading && <div className="loading-rail"><Rows compact/></div>}
            {sorted.map(b => {
              const hours = getHoursStatus(b.hours_open,b.days_open)
              return <button key={b.id} aria-pressed={selectedId === b.id} onClick={() => handlePinClick(b)}
                className="w-full flex gap-4 border-t border-white/15 py-2 text-left aria-pressed:bg-emerald-500/10 hover:bg-emerald-500/10">
                <span className="relative w-[28%] aspect-square self-start shrink-0 bg-[#d6eee5]">{b.cover_image ? <Image src={b.cover_image} fill sizes="110px" alt="" className="object-cover"/> : <Store className="m-auto mt-6 text-[#096451]"/>}</span>
                <span className="grid gap-1 text-sm my-auto"><strong className="text-lg leading-tight">{b.name}</strong>
                  <span className="opacity-75">{[ui(getCategoryMeta(b.category).label),b.city].filter(Boolean).join(' · ')}</span>
                  <b>{b.rating || ui('New')} · {b.review_count ?? 0} {ui("reviews")}{b.price_range && ' · ' + b.price_range}</b>
                  <span className="text-emerald-300">{ui(hours.label)}</span>
                </span>
              </button>
            })}
            {!loading && !sorted.length && <button onClick={() => {resetView(); setCategory('all'); setOpenOnly(false); setSearch(''); setFitTrigger(t => t+1)}}>{ui("No matches. Clear filters")}</button>}
          </div>
        </aside>
      <div className="relative w-full overflow-hidden bg-gray-100 h-[calc(100dvh-4rem)] lg:h-full">

        {/* ── FULL SCREEN MAP ── */}
        <GoogleMap
          onIdle={({ map }) => {
            const zoom = map.getZoom() ?? DEFAULT_ZOOM
            if (mapRef.current && zoom !== zoomLevel && zoom !== locationZoom) {
              setLocationZoom(null)
              setMoved(true)
            }
            mapRef.current = map
            setZoomLevel(zoom)
          }}
          onDragend={() => {
            setAutoFit(false)
            setLocationZoom(null)
            setMoved(true)
          }}
          defaultCenter={DEFAULT_CENTER}
          defaultZoom={DEFAULT_ZOOM}
          gestureHandling="greedy"
          disableDefaultUI
          zoomControl
          mapId="markeetee-map"
          className="w-full h-full"
          onClick={() => setSelectedId(null)}>

          <CameraController center={mapCenter} zoom={mapZoom} />
          {autoFit && !area && <BoundsFitter businesses={sorted} trigger={fitTrigger} />}

          {/* User location pulse dot */}
          {userLocation && (
            <AdvancedMarker position={userLocation} zIndex={20}>
              <div className="relative w-5 h-5">
                <div className="absolute inset-0 rounded-full animate-ping opacity-40"
                  style={{ background:'#007AFF' }} />
                <div className="relative w-5 h-5 rounded-full border-2 border-white shadow-lg"
                  style={{ background:'#007AFF' }} />
              </div>
            </AdvancedMarker>
          )}

          {/* Business pins */}
          {groupPins(sorted, zoomLevel).map(group => {
            const b = group[0]
            if (group.length > 1) {
              const position = {
                lat: group.reduce((sum, row) => sum + row.lat, 0) / group.length,
                lng: group.reduce((sum, row) => sum + row.lng, 0) / group.length,
              }
              return (
                <AdvancedMarker key={'cluster-' + b.id} position={position} zIndex={5}
                  title={group.length + ' businesses. Zoom in'}
                  onClick={() => {
                    setLocationZoom(null)
                    setSelectedId(null)
                    setAutoFit(false)
                    setMapCenter(position)
                    setMapZoom(Math.min(16, Math.floor(zoomLevel) + 2))
                    setMoved(true)
                  }}>
                  <div className="flex h-11 min-w-11 items-center justify-center rounded-full border-[3px] border-white bg-[#085041] px-2 text-sm font-bold text-white shadow-lg">
                    {group.length}
                  </div>
                </AdvancedMarker>
              )
            }
            const isSelected = selectedId === b.id
            const meta = getCategoryMeta(b.category)
            const Icon = meta.icon
            const isNearby   = userLocation
              ? distanceMiles(userLocation.lat, userLocation.lng, b.lat, b.lng) <= 10
              : true
            const dimmed = category !== 'all' && !isNearby && !isSelected

            return (
              <AdvancedMarker
                key={b.id}
                position={{ lat: b.lat, lng: b.lng }}
                onClick={() => handlePinClick(b)}
                zIndex={isSelected ? 10 : isNearby ? 2 : 1}>
                <div style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center',
                  cursor: 'pointer',
                  opacity: dimmed ? 0.35 : 1,
                  transform: isSelected ? 'scale(1.35)' : 'scale(1)',
                  transition: 'all 0.2s cubic-bezier(0.34,1.56,0.64,1)',
                  filter: isSelected
                    ? 'drop-shadow(0 6px 12px rgba(0,0,0,0.35))'
                    : 'drop-shadow(0 2px 4px rgba(0,0,0,0.2))',
                }}>
                  <div className="size-12 xl:size-[60px] rounded-full text-white text-lg font-bold flex items-center justify-center"
                    style={{background:isSelected ? '#096451' : '#099f79'}}>
                    {b.rating ? Number(b.rating).toFixed(1) : <Icon size={20}/>}
                  </div>
                </div>
              </AdvancedMarker>
            )
          })}
        </GoogleMap>

        {/* ── FLOATING SEARCH BAR ── */}
        <div className="lg:hidden absolute left-0 right-0 top-3 z-30 px-3 sm:left-1/2 sm:right-auto sm:top-4 sm:w-full sm:max-w-2xl sm:-translate-x-1/2 sm:px-4">
          <div className="flex flex-col gap-2 rounded-2xl border border-white/70 bg-white/96 px-4 py-3 shadow-lg backdrop-blur-xl sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <Search size={15} className="text-gray-400 flex-shrink-0" />
              <input
                value={search}
                onChange={e => { resetView(); setSearch(e.target.value); setFitTrigger(t => t+1) }}
                placeholder={ui("Search African businesses…")}
                className="flex-1 text-sm bg-transparent outline-none text-gray-800 placeholder-gray-400 font-medium min-w-0"
              />
              {search && (
                <button onClick={() => { resetView(); setSearch(''); setFitTrigger(t => t+1) }}>
                  <X size={14} className="text-gray-400" />
                </button>
              )}
            </div>
            <LocationSearch onPlace={handlePlace} />
          </div>
        </div>

        {/* ── CATEGORY PILLS ── */}
        <div className="lg:hidden absolute left-0 right-0 top-[6.9rem] z-30 overflow-x-auto px-3 scrollbar-hide sm:top-[4.75rem] sm:px-4">
          <div className="flex gap-2 pb-1" style={{ width:'max-content' }}>
            {CATEGORIES.map(catId => {
              const meta = getCategoryMeta(catId)
              const Icon = meta.icon
              const isActive  = category === catId
              const catCount  = catId === 'all'
                ? filtered.length
                : candidates.filter(b => b.category === catId &&
                    (!search || b.name.toLowerCase().includes(search.toLowerCase()) ||
                     (b.city ?? '').toLowerCase().includes(search.toLowerCase()))
                  ).length

              return (
                <button key={catId}
                  onClick={() => handleCategoryClick(catId)}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap transition-all shadow-sm"
                  style={isActive
                    ? { background: catId === 'all' ? darkGreen : meta.color, color:'white', boxShadow:`0 2px 10px ${(catId === 'all' ? brightGreen : meta.color)}55` }
                    : { background:'rgba(255,255,255,0.95)', color:'#374151', backdropFilter:'blur(12px)', border:`1px solid ${meta.border}` }
                  }>
                  <Icon size={14} style={{ color: isActive ? 'white' : meta.color }} />
                  <span>{ui(meta.label)}</span>
                  {catCount > 0 && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full"
                      style={{
                        background: isActive ? 'rgba(255,255,255,0.25)' : '#F3F4F6',
                        color:      isActive ? 'white' : '#6B7280',
                      }}>
                      {catCount}
                    </span>
                  )}
                  {/* X to clear — only show on active non-all category */}
                  {isActive && catId !== 'all' && (
                    <span
                      onClick={e => { e.stopPropagation(); resetView(); setCategory('all'); setFitTrigger(t => t+1) }}
                      className="ml-0.5 opacity-70 hover:opacity-100 cursor-pointer"
                      style={{ fontSize:12 }}>
                      ✕
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {(moved || !area) && (
          <button className="absolute top-40 sm:top-32 lg:top-auto lg:bottom-12 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 rounded-full bg-white px-4 py-3 text-sm font-semibold text-[#085041] shadow-lg whitespace-nowrap"
            onClick={() => {
              const bounds = mapRef.current?.getBounds()
              if (!bounds) return
              setAutoFit(false)
              setArea(bounds)
              setMoved(false)
              setSelectedId(null)
              setShowList(false)
            }}>
            <Search size={15} /> {ui("Search this area")}
          </button>
        )}

        {locationError && (
          <button onClick={() => setLocationError('')} className="absolute top-40 sm:top-32 right-3 z-50 rounded-xl bg-white p-3 text-sm text-gray-800 shadow-lg">
            <span role="status">{locationError}</span> ×
          </button>
        )}

        {/* ── LOCATE ME ── */}
        <button aria-label={locateLabel} title={locateLabel} onClick={locateMe} disabled={locating}
          className="absolute z-50 w-12 h-12 bg-white/96 backdrop-blur-xl rounded-2xl shadow-lg border border-white/60 flex items-center justify-center hover:scale-105 active:scale-95 transition-transform"
          style={{ bottom: selected ? '14rem' : '9rem', right:'1rem', background: locationZoom ? '#007AFF' : 'white' }}>
          {locating
            ? <Loader2 size={18} className="animate-spin text-gray-500" />
            : <Navigation size={18} style={{ color: locationZoom ? 'white' : '#526070' }} />
          }
        </button>

        {/* ── RESULTS PILL ── */}
        {!loading && (
          <div className="absolute z-30 lg:hidden"
            style={{ bottom: selected ? '14rem' : '9rem', left:'0.75rem' }}>
            <div className="bg-white/96 backdrop-blur-xl rounded-full shadow-lg border border-white/60 px-4 py-2 text-xs font-semibold text-gray-700 flex items-center gap-1.5">
              {category !== 'all' && (
                (() => {
                  const meta = getCategoryMeta(category)
                  const Icon = meta.icon
                  return <Icon size={13} style={{ color: meta.color }} />
                })()
              )}
              <span>
                {area && ui('In area · ')}{sorted.length} {sorted.length === 1 ? ui('business') : ui('businesses')}
                {nearbyCount !== null && category !== 'all' && ` · ${nearbyCount} nearby`}
              </span>
              {(category !== 'all' || search || area) && (
                <button
                  onClick={() => { resetView(); setCategory('all'); setSearch(''); setFitTrigger(t => t+1) }}
                  className="ml-1 text-gray-400 hover:text-gray-600">
                  <X size={12} />
                </button>
              )}
            </div>
          </div>
        )}

        {/* ── BOTTOM LIST SHEET ── */}
        {!selected && (
          <div className={`lg:hidden absolute bottom-0 left-0 right-0 z-20 transition-transform duration-300 ease-out ${showList ? 'translate-y-0' : 'translate-y-[calc(100%-5rem)]'}`}>
            <div className="bg-white/96 backdrop-blur-xl rounded-t-3xl shadow-2xl border-t border-white/60 max-h-[68vh] sm:max-h-[60vh] flex flex-col">
              <button onClick={() => setShowList(v => !v)}
                className="w-full py-3 flex flex-col items-center gap-1">
                <div className="w-10 h-1 bg-gray-300 rounded-full" />
                <p className="text-xs font-semibold text-gray-500">
                  {showList ? ui('Hide list') : `${sorted.length} businesses${nearbyCount !== null ? ` · ${nearbyCount} nearby` : ''}`}
                </p>
              </button>

              {showList && (
                <div className="overflow-y-auto flex-1 pb-6">
                  {loading ? (
                    <Rows compact/>
                  ) : sorted.length === 0 ? (
                    <div className="text-center py-10">
                      <p className="text-3xl mb-2">🔍</p>
                      <p className="text-sm text-gray-500">{ui("No businesses found")}</p>
                      <button onClick={() => { resetView(); setCategory('all'); setSearch('') }}
                        className="mt-3 text-sm font-semibold px-4 py-2 rounded-xl"
                        style={{ background:brightGreen, color:isDarkMode ? '#053528' : 'white' }}>
                        {ui("Clear filters")}
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 px-4">
                      {sorted.map(b => {
                        const dist = userLocation
                          ? distanceMiles(userLocation.lat, userLocation.lng, b.lat, b.lng)
                          : null
                        return (
                          <button key={b.id}
                            onClick={() => { handlePinClick(b); setShowList(false) }}
                            className="flex gap-3 p-3 rounded-2xl text-left transition-all border"
                            style={selectedId === b.id
                              ? { background:isDarkMode ? '#0F2D24' : '#f0faf6', borderColor:brightGreen }
                              : { background:'white', borderColor:'#F3F4F6' }
                            }>
                            <div className="w-14 h-14 rounded-xl overflow-hidden flex-shrink-0 bg-gray-100">
                              {b.cover_image
                                // eslint-disable-next-line @next/next/no-img-element -- Map sheet thumbnails render arbitrary uploaded business image URLs.
                                ? <img src={b.cover_image} alt={b.name} className="w-full h-full object-cover" />
                                : <div className="w-full h-full flex items-center justify-center text-2xl">
                                    {(() => {
                                      const meta = getCategoryMeta(b.category)
                                      const Icon = meta.icon
                                      return <Icon size={24} style={{ color: meta.color }} />
                                    })()}
                                  </div>
                              }
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="font-semibold text-sm text-gray-900 truncate">{b.name}</p>
                              <p className="text-xs text-gray-500 mt-0.5">
                                {AFRICAN_FLAGS[b.country ?? ''] ?? '🌍'} {b.city}, {b.state}
                              </p>
                              <div className="flex items-center gap-2 mt-0.5">
                                {b.rating > 0 && (
                                  <p className="text-xs text-amber-500">⭐ {b.rating.toFixed(1)}</p>
                                )}
                                {dist !== null && (
                                  <p className="text-xs text-gray-400">{dist.toFixed(1)} {ui("mi")}</p>
                                )}
                              </div>
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── SELECTED BUSINESS CARD ── */}
        {selected && (
          <div className="absolute bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-96 z-40 transition-all duration-300">
            <div className="bg-white/98 backdrop-blur-xl rounded-3xl shadow-2xl overflow-hidden">

              {/* Drag handle on mobile */}
              <div className="flex justify-center pt-2 md:hidden">
                <div className="w-10 h-1 bg-gray-200 rounded-full" />
              </div>

              {selected.cover_image ? (
                <div className="relative h-28">
                  {/* eslint-disable-next-line @next/next/no-img-element -- Selected map card renders arbitrary uploaded business image URLs. */}
                  <img src={selected.cover_image} alt={selected.name}
                    className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                  <button onClick={() => setSelectedId(null)}
                    className="absolute top-3 right-3 w-8 h-8 bg-black/30 backdrop-blur rounded-full flex items-center justify-center text-white">
                    <X size={14} />
                  </button>
                  {selected.verified && (
                    <span className="absolute top-3 left-3 text-xs font-bold px-2 py-0.5 rounded-full bg-white/20 backdrop-blur text-white">
                      {ui("✓ Verified")}
                    </span>
                  )}
                </div>
              ) : (
                <div className="relative h-14 flex items-center px-4"
                  style={{ background:'linear-gradient(135deg,#053528,#1D9E75)' }}>
                  {(() => {
                    const meta = getCategoryMeta(selected.category)
                    const Icon = meta.icon
                    return <Icon size={28} className="text-white" />
                  })()}
                  <button onClick={() => setSelectedId(null)}
                    className="absolute top-3 right-3 w-8 h-8 bg-white/20 backdrop-blur rounded-full flex items-center justify-center text-white">
                    <X size={14} />
                  </button>
                </div>
              )}

              <div className="px-4 pt-3 pb-4">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="min-w-0">
                    <p className="font-bold text-gray-900 leading-tight truncate">{selected.name}</p>
                    <p className="text-xs text-gray-500 mt-0.5 capitalize">
                      {selected.category} · {selected.city}, {selected.state}
                      {userLocation && (
                        <span className="ml-1 text-gray-400">
                          · {distanceMiles(userLocation.lat, userLocation.lng, selected.lat, selected.lng).toFixed(1)} {ui("mi")}
                        </span>
                      )}
                    </p>
                  </div>
                  {selected.rating > 0 && (
                    <div className="flex-shrink-0 text-right">
                      <p className="text-sm font-bold text-amber-500">⭐ {selected.rating.toFixed(1)}</p>
                      <p className="text-[10px] text-gray-400">{selected.review_count} {ui("reviews")}</p>
                    </div>
                  )}
                </div>

                {hoursStatus && (
                  <div className="flex items-center gap-1.5 mb-3">
                    <Clock size={11} className="text-gray-400" />
                    <span className="text-xs font-semibold"
                      style={{ color: hoursStatus.status === 'open' || hoursStatus.status === 'closing_soon' ? brightGreen : '#EF4444' }}>
                      {ui(hoursStatus.label)}
                    </span>
                  </div>
                )}

                <div className="flex gap-2">
                  <Link href={`/businesses/${selected.id}`}
                    className="flex-1 text-center text-sm font-semibold text-white py-2.5 rounded-2xl hover:opacity-90"
                    style={{ background:brightGreen, color:isDarkMode ? '#053528' : 'white' }}>
                    {ui("View")}
                  </Link>
                  {selected.phone && (
                    <a href={`tel:${selected.phone}`}
                      className="flex-1 text-center text-sm font-semibold py-2.5 rounded-2xl border-2"
                      style={{ borderColor:brightGreen, color:deepGreen }}>
                      {ui("Call")}
                    </a>
                  )}
                  {selected.phone && (
                    <a href={`https://wa.me/${selected.phone.replace(/\D/g,'')}`}
                      target="_blank" rel="noopener noreferrer"
                      className="flex-1 text-center text-sm font-semibold py-2.5 rounded-2xl bg-green-50"
                      style={{ color:'#25D366' }}>
                      {ui("WhatsApp")}
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

      </div>
      </div>
      <div className={s.page}>
        <div className={s.wrap}><section className={s.guide}>
          <div><h2>{ui("Pick a spot. See what’s good nearby.")}</h2><p>{ui("Use the live map to compare local businesses, read reviews and plan your next stop.")}</p></div>
          <div>
            <article><h3>{ui("Search the map")}</h3><p>{ui("Type what you need or drag the map to any neighborhood.")}</p></article>
            <article><h3>{ui("Compare with confidence")}</h3><p>{ui("Check ratings, prices and opening hours where available.")}</p></article>
            <article><h3>{ui("Go, call or book")}</h3><p>{ui("Get directions or call the shop to arrange a visit.")}</p></article>
          </div>
        </section></div>
        <section className={s.promo}>
          <div><h2>{ui("Own a business? Put yourself on the map.")}</h2><p>{ui("Claim your free listing.")}</p>
            <div className={s.actions}><ListBusinessButton className={s.pill}>{ui("Add your business")}</ListBusinessButton></div>
          </div>
          <div className={s.photo}><Image fill sizes="45vw" src="/images/categories/restaurants.jpeg" alt={ui("Restaurant meal")}/></div>
        </section>
        <footer className="bg-[#122820] text-white/75 py-9 px-[5.55%] flex flex-wrap gap-5 text-sm">
          <span className="mr-auto">© {new Date().getFullYear()} Markeetee</span>
          <Link href="/about">{ui("About")}</Link><Link href="/contact">Contact</Link><Link href="/privacy">{ui("Privacy")}</Link><Link href="/terms">{ui("Terms")}</Link>
        </footer>
      </div>
    </APIProvider>
  )
}
