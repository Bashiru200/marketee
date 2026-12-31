import { useEffect, useRef, useState, type ReactNode } from 'react'
import { FlatList, Platform, Pressable, ScrollView, StyleSheet, Text, type TextInputInstance, View } from 'react-native'
import Constants from 'expo-constants'
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps'
import { openingStatus, categories, categoryLabel, emptyFilters, findBusinesses, pointFor, type Business, type Filters, type Place } from './catalog'
import { Button, Chip, Feedback, Icon, IconButton, Photo, SearchField, Skeletons, s, theme } from './ui'

export type RenderCard = (business: Business, compact?: boolean | 'map') => ReactNode

function useDirectory(filters: Filters, place: Place, enabled = true) {
  const [results, setResults] = useState<Business[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    if (!enabled) return
    const abort = new AbortController()
    setState('loading')
    void findBusinesses(filters, place, abort.signal).then(rows => {
      if (abort.signal.aborted) return
      setResults(rows)
      setState('ready')
    }).catch(() => {
      if (!abort.signal.aborted) setState('error')
    })
    return () => abort.abort()
  }, [filters, place, enabled, revision])

  return { results, state, retry: () => setRevision(value => value + 1) }
}

export function LocationButton({ place, onPress }: { place: Place; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={`Change location, ${place.label}`} onPress={onPress} style={styles.location}>
    <Icon name="map-pin" size={16} /><Text numberOfLines={1} style={styles.locationText}>{place.label}</Text><Icon name="chevron-down" size={14} />
  </Pressable>
}

export function Discover({ place, onLocation, onSearch, onList, renderCard }: {
  place: Place; onLocation: () => void; onSearch: (query: string, category?: string, rated?: boolean) => void;
  onList: () => void; renderCard: RenderCard;
}) {
  const [query, setQuery] = useState('')

  const { results, state, retry } = useDirectory(emptyFilters, place)
  const rated = results.filter(item => item.review_count && Number(item.rating) >= 4).sort((a,b) => Number(b.rating) - Number(a.rating))
  const open = results.filter(item => openingStatus(item) === 'Open now')
  return <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
    <View style={s.spread}>
      <View style={styles.wordmark}><View style={styles.brandIcon}><Icon name="map-pin" color={theme.mint} size={19} /></View>
        <Text style={styles.wordmarkText}>Markeetee</Text>
      </View>
      <LocationButton place={place} onPress={onLocation} />
    </View>
    <Text style={styles.heroTitle}>What are you looking for today?</Text>
    <SearchField value={query} placeholder="Search businesses or services" onChangeText={setQuery}
      onClear={() => setQuery('')} onSubmitEditing={() => onSearch(query)} />
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
      <Chip label="All" selected onPress={() => onSearch(query)} />
      {categories.map(category => <Chip key={category.id} label={category.label} onPress={() => onSearch(query, category.id)} />)}
    </ScrollView>
    <View style={s.spread}><Text style={s.heading}>{rated.length ? 'Highly rated near you' : 'Explore near you'}</Text>
      <Pressable accessibilityRole="button" onPress={() => onSearch('', '', !!rated.length)}><Text style={s.link}>See all</Text></Pressable>
    </View>
    {state === 'loading' ? <Skeletons /> : state === 'error' ? <Feedback icon="wifi-off" title="Couldn’t load businesses" body="Check your connection and try again.">
      <Button label="Retry" onPress={retry} />
    </Feedback> : results.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cardRail}>
      {(rated.length ? rated : results).slice(0, 8).map(item => <View key={item.id}>{renderCard(item, true)}</View>)}
    </ScrollView> : <Feedback title="No listings in this area"><Button label="Change location" onPress={onLocation} /></Feedback>}
    {state === 'ready' && open.length > 0 && <>
      <Text style={s.heading}>Open now</Text>
      {open.slice(0, 6).map(item => <View key={item.id}>{renderCard(item)}</View>)}
    </>}
    <Pressable accessibilityRole="button" onPress={onList} style={styles.owner}>
      <View style={styles.ownerIcon}><Icon name="briefcase" color={theme.mint} /></View>
      <View style={styles.ownerCopy}><Text style={styles.ownerTitle}>Own a business? List it free.</Text></View>
      <Icon name="arrow-right" color={theme.white} />
    </Pressable>
  </ScrollView>
}

function ResultsMap({ rows, place, onLocation, renderCard }: {
  rows: Business[]; place: Place; onLocation: () => void; renderCard: RenderCard
}) {
  const map = useRef<MapView>(null)
  const [selected, setSelected] = useState<string>()
  const [ready, setReady] = useState(false)
  const [laidOut, setLaidOut] = useState(false)
  const pins = rows.flatMap(business => {
    const coordinate = pointFor(business)
    return coordinate ? [{ business, coordinate }] : []
  })
  const selection = pins.find(item => item.business.id === selected)
  const origin = place.point ?? pins[0]?.coordinate

  function fitResults() {
    const coordinates = rows.flatMap(row => {
      const coordinate = pointFor(row)
      return coordinate ? [coordinate] : []
    })
    if (coordinates.length > 1) {
      map.current?.fitToCoordinates(coordinates, { edgePadding: { top: 60, left: 28, right: 68, bottom: 50 } })
    } else if (coordinates.length === 1) {
      map.current?.animateToRegion({ ...coordinates[0], latitudeDelta: 0.12, longitudeDelta: 0.12 })
    }
  }

  useEffect(() => {
    if (!ready || !laidOut) return
    if (place.point) {
      map.current?.animateToRegion({ ...place.point, latitudeDelta: 0.13, longitudeDelta: 0.13 })
    } else {
      fitResults()
    }
  }, [rows, place.point, ready, laidOut])

  if (!origin || !pins.length) return <Feedback title="No mapped businesses" icon="map"
    body="Businesses without a map pin are available in List view.">
    <Button label="Change location" secondary onPress={onLocation} />
  </Feedback>

  return <View style={styles.mapLayout}>
    <View style={styles.mapFrame} onLayout={({ nativeEvent: { layout } }) => {
      if (layout.width > 0 && layout.height > 0) setLaidOut(true)
    }}>
      <MapView ref={map} style={StyleSheet.absoluteFill} onMapReady={() => setReady(true)}
        provider={Platform.OS === 'android' || Constants.expoConfig?.extra?.useGoogleMapsOnIOS ? PROVIDER_GOOGLE : undefined}
        initialRegion={{ ...origin, latitudeDelta: 0.13, longitudeDelta: 0.13 }}
        toolbarEnabled={false}>
        {pins.map(({ business, coordinate }) => <Marker key={business.id} coordinate={coordinate}
          accessibilityLabel={business.name} title={business.name} pinColor={selected === business.id ? theme.gold : theme.brand}
          onPress={() => setSelected(business.id)} />)}
        {place.point && <Marker coordinate={place.point} title="Your location" pinColor="#2865A8" />}
      </MapView>
      <View pointerEvents="none" style={styles.pinCount}>
        <Icon name="map-pin" size={15} />
        <Text style={styles.pinCountText}>{pins.length} mapped</Text>
      </View>
      <View style={styles.mapControls}>
        <IconButton icon="crosshair" light label={place.point ? 'Center on your location' : 'Choose your location'} onPress={() => {
          if (!place.point) onLocation()
          else map.current?.animateToRegion({ ...place.point, latitudeDelta: 0.13, longitudeDelta: 0.13 })
        }} />
        <IconButton icon="maximize" light label="Fit all results on map" onPress={fitResults} />
      </View>
    </View>
    {selection ? <View style={styles.preview}>
      <View style={s.spread}>
        <Text style={styles.previewLabel}>Selected business</Text>
        <IconButton icon="x" label="Close business preview" onPress={() => setSelected(undefined)} />
      </View>
      {renderCard(selection.business, 'map')}
    </View> : <View style={styles.mapHint}>
      <Icon name="map-pin" size={16} /><Text style={s.small}>Tap a pin to preview a business.</Text>
    </View>}
  </View>
}

export function Search({ onBack, place, filters, onFilters, draft, onDraft, onLocation, active, renderCard }: {
  onBack: () => void; place: Place; filters: Filters; onFilters: (filters: Filters) => void; draft: string; onDraft: (value: string) => void;
  onLocation: (nearby?: boolean) => void; active: boolean; renderCard: RenderCard;
}) {
  const [view, setView] = useState<'List' | 'Map'>('List')
  const [mapOpened, setMapOpened] = useState(false)
  const [showMapCategories, setShowMapCategories] = useState(false)
  const [started, setStarted] = useState(active)
  useEffect(() => { if (active) setStarted(true) }, [active])
  const { results, state, retry } = useDirectory(filters, place, started)
  const input = useRef<TextInputInstance>(null)
  const mapInput = useRef<TextInputInstance>(null)
  const list = useRef<FlatList<Business>>(null)
  const didSearch = useRef(filters)
  useEffect(() => {
    if (didSearch.current !== filters) list.current?.scrollToOffset({ offset: 0, animated: false })
    didSearch.current = filters
  }, [filters])
  const clear = () => { onDraft(''); onFilters(emptyFilters) }
  const hasFilters = Boolean(filters.query || filters.category || filters.nearby || filters.open || filters.rated)

  const header = (isMap: boolean) => <View style={styles.searchHeader}>
    <View style={s.spread}>
      <IconButton icon="chevron-left" label="Explore" onPress={onBack} />
      <View style={styles.flex}>
    <SearchField value={draft} placeholder="What are you looking for?" inputRef={isMap ? mapInput : input} onChangeText={onDraft}
      onSubmitEditing={() => onFilters({ ...filters, query: draft.trim() })}
      onClear={() => { onDraft(''); onFilters({ ...filters, query: '' }) }} />
      </View>
    </View>
    <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
      <Chip label="Nearby" selected={filters.nearby} onPress={() => {
        if (!filters.nearby && !place.point) onLocation(true)
        else onFilters({ ...filters, nearby: !filters.nearby })
      }} />
      <Chip label="Open now" selected={filters.open} onPress={() => onFilters({ ...filters, open: !filters.open })} />
      <Chip label="Rating 4+" selected={filters.rated} onPress={() => onFilters({ ...filters, rated: !filters.rated })} />
      <LocationButton place={place} onPress={() => onLocation()} />
      <Chip icon="sliders" label={filters.category ? categoryLabel(filters.category) : 'Categories'}
        selected={showMapCategories || Boolean(filters.category)} onPress={() => setShowMapCategories(value => !value)} />
      {isMap && hasFilters && <Chip label="Clear all" onPress={clear} />}
    </ScrollView>
    {showMapCategories && <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
      {categories.map(category => <Chip key={category.id} label={category.label} selected={filters.category === category.id}
        onPress={() => onFilters({ ...filters, category: filters.category === category.id ? '' : category.id })} />)}
    </ScrollView>}
    <View style={s.spread}>
      <Text accessibilityLiveRegion="polite" style={s.small}>{state === 'ready' ? `${results.length} result${results.length === 1 ? '' : 's'}` : state === 'error' ? 'Results unavailable' : 'Searching…'}</Text>
      <View style={s.row}>
        <Chip label="List" icon="list" selected={view === 'List'} onPress={() => setView('List')} />
        <Chip label="Map" icon="map" selected={view === 'Map'} onPress={() => { setMapOpened(true); setView('Map') }} />
      </View>
    </View>
    {!isMap && hasFilters &&
      <Pressable accessibilityRole="button" onPress={clear}><Text style={s.link}>Clear all</Text></Pressable>}
  </View>

  const feedback = state === 'loading' ? <Skeletons /> : state === 'error'
    ? <Feedback icon="wifi-off" title="Search couldn’t load" body="Check your connection and try again."><Button label="Retry" onPress={retry} /></Feedback>
    : <Feedback title="No businesses found" body={filters.category ? `No matches for ${categoryLabel(filters.category)} in this search.` : 'Try another search or broaden your area.'}>
      <View style={s.row}><Button label="Clear filters" onPress={clear} /><Button label="Change location" secondary onPress={() => onLocation()} />
        <Button label="Edit search" secondary onPress={() => (view === 'Map' ? mapInput : input).current?.focus()} /></View>
    </Feedback>

  return <View style={styles.flex}>
    <View style={view === 'List' ? styles.flex : styles.hidden}>
      <FlatList ref={list} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled" ListHeaderComponent={header(false)}
        data={state === 'ready' ? results : []} keyExtractor={item => String(item.id)}
        renderItem={({ item }) => <View style={styles.result}>{renderCard(item)}</View>}
        ListEmptyComponent={feedback} />
    </View>
    {mapOpened && <View style={view === 'Map' ? styles.mapPage : styles.hidden}>
      {header(true)}
      {state === 'ready' && results.length ? <ResultsMap rows={results} place={place}
        onLocation={() => onLocation(true)} renderCard={renderCard} /> : <ScrollView keyboardShouldPersistTaps="handled">{feedback}</ScrollView>}
    </View>}
  </View>
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 20, paddingTop: 13, paddingBottom: 24, gap: 13 },
  flex: { flex: 1 },
  hidden: { display: 'none' },
  wordmark: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  brandIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: theme.brand, alignItems: 'center', justifyContent: 'center' },
  wordmarkText: { color: theme.brand, fontSize: 22, fontWeight: '900', letterSpacing: -0.9 },
  location: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderColor: theme.line, backgroundColor: theme.white, borderRadius: 23, minHeight: 44, paddingHorizontal: 9, maxWidth: '49%' },
  locationText: { color: theme.brand, flexShrink: 1, fontWeight: '700', fontSize: 12 },
  heroTitle: { color: theme.ink, fontSize: 31, lineHeight: 33, fontWeight: '900', letterSpacing: -0.9, marginVertical: 16 },
  cardRail: { gap: 20 },
  owner: { backgroundColor: theme.brand, borderRadius: 16, padding: 13, flexDirection: 'row', alignItems: 'center', gap: 10 },
  ownerIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#226455' },
  ownerCopy: { flex: 1 },
  ownerTitle: { color: theme.white, fontWeight: '800', fontSize: 15 },
  searchHeader: { gap: 10 },
  chips: { gap: 10 },
  result: { marginBottom: 3 },
  mapPage: { flex: 1, paddingHorizontal: 13, paddingTop: 8, paddingBottom: 8, gap: 8 },
  mapLayout: { flex: 1, gap: 4 },
  mapFrame: { flex: 1, minHeight: 140, borderRadius: 20, overflow: 'hidden', backgroundColor: theme.wash, borderWidth: 1, borderColor: theme.line },
  pinCount: { position: 'absolute', top: 12, left: 12, flexDirection: 'row', alignItems: 'center', gap: 5,
    borderRadius: 20, paddingHorizontal: 9, paddingVertical: 7, backgroundColor: theme.white },
  pinCountText: { color: theme.brand, fontSize: 12, fontWeight: '800' },
  mapControls: { position: 'absolute', top: 12, right: 12, gap: 7 },
  preview: { gap: 1 },
  previewLabel: { color: theme.brand, fontSize: 13, fontWeight: '800' },
  mapHint: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 8 },
})
