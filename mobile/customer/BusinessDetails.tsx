import { isReviewVideo } from '../../lib/reviewMedia'
import type { BusinessOffer } from '../../lib/businessOffers'
import { useEffect, useState } from 'react'
import { FlatList, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { database } from './client'
import { categoryLabel, cityLabel, detailColumns, isScheduled, pointFor, week, type Business } from './catalog'
import { type Review } from './account'
import { Button, Chip, Feedback, Hours, IconButton, Photo, Rating, Skeletons, s, theme } from './ui'

export function externalUrl(value?: string | null) {
  const input = value?.trim()
  if (!input || /\s/.test(input) || (/^[a-z][a-z0-9+.-]*:/i.test(input) && !/^https?:/i.test(input))) return null
  try {
    const url = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`)
    return url.hostname.includes('.') && !url.username && !url.password ? url.href : null
  } catch { return null }
}

function ContactAction({ label, onPress }: { label: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" style={styles.action} onPress={onPress}>
    <Text style={styles.actionText}>{label}</Text>
  </Pressable>
}

export default function BusinessDetails({ id, initial, saved, saving, onSave, onBack, onSearch, onReview, userId, revision }: {
  id: string; initial?: Business; saved: boolean; saving: boolean; onSave: () => void; onBack: () => void;
  onSearch: () => void; onReview: (id: string, existing?: Review) => void; userId?: string; revision: number;
}) {
  const [business, setBusiness] = useState<Business | undefined>(initial)
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading')
  const [offers, setOffers] = useState<BusinessOffer[]>([])
  const [section, setSection] = useState('Overview')
  const [expanded, setExpanded] = useState(false)
  const [reviewState, setReviewState] = useState<{ loading: boolean; error: boolean; rows: Review[]; mine?: Review }>({ loading: true, error: false, rows: [] })
  const [retry, setRetry] = useState(0)
  const [gallery, setGallery] = useState<number | null>(null)
  const [linkError, setLinkError] = useState('')
  const { width } = useWindowDimensions()

  useEffect(() => {
    const abort = new AbortController()
    void (async () => {
      try {
        const { data, error } = await database().from('businesses').select(detailColumns)
          .eq('id', id).eq('status', 'active').abortSignal(abort.signal).maybeSingle()
        if (abort.signal.aborted) return
        if (error) throw error
        setBusiness(data ?? undefined)
        setStatus(data ? 'ready' : 'missing')
      } catch {
        if (!abort.signal.aborted) setStatus('error')
      }
    })()
    return () => abort.abort()
  }, [id, retry, revision])

  useEffect(() => {
    const abort = new AbortController()
    const now = new Date().toISOString()
    void (async () => {
      try {
        const { data } = await database().from('promotions')
          .select('id,title,description,discount_pct,code,ends_at')
          .eq('business_id', id)
          .eq('active', true)
          .or(`starts_at.is.null,starts_at.lte.${now}`)
          .or(`ends_at.is.null,ends_at.gt.${now}`)
          .order('created_at', { ascending: false })
          .abortSignal(abort.signal)
        if (!abort.signal.aborted) setOffers(data ?? [])
      } catch {
        if (!abort.signal.aborted) setOffers([])
      }
    })()
    return () => abort.abort()
  }, [id, retry])

  useEffect(() => {
    if (section === 'Photos') return
    if (section === 'Reviews') setReviewState({ loading: true, error: false, rows: [] })
    const abort = new AbortController()
    void (async () => {
      try {
        const query = database().from('reviews')
        const reviews = query.select('id,business_id,user_id,rating,title,body,created_at,images,profiles(name)')
            .eq('business_id', id).order('created_at', { ascending: false })
        if (section === 'Overview') reviews.limit(1)
        const [response, mine] = await Promise.all([
          reviews.abortSignal(abort.signal),
          section === 'Reviews' && userId ? query.select('id,business_id,user_id,rating,title,body,created_at,images').eq('business_id', id)
            .eq('user_id', userId).limit(1).abortSignal(abort.signal).maybeSingle() : null,
        ])
        if (response.error || mine?.error) throw new Error('Reviews unavailable.')
        if (!abort.signal.aborted) setReviewState({ loading: false, error: false, rows: response.data as unknown as Review[], mine: mine?.data ?? undefined })
      } catch {
        if (!abort.signal.aborted) setReviewState({ loading: false, error: true, rows: [] })
      }
    })()
    return () => abort.abort()
  }, [id, section, revision, retry, userId])

  const launch = (url: string, fallback?: string) => {
    setLinkError('')
    void Linking.openURL(url).catch(() => fallback ? Linking.openURL(fallback) : Promise.reject())
      .catch(() => setLinkError('Could not open that action on this device.'))
  }
  const photos = [...new Set([business?.cover_image, ...(business?.images ?? [])].filter((value): value is string => Boolean(value)))]
  const address = business ? [business.address, cityLabel(business)].filter(Boolean).join(', ') : ''
  const point = business && pointFor(business)
  const destination = point ? `${point.latitude},${point.longitude}` : address
  const phone = business?.phone?.replace(/[^\d+]/g, '')
  const website = externalUrl(business?.website)

  const recent = reviewState.rows[0]
  return <View style={styles.screen}>
  <ScrollView style={styles.screen} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
    <View style={styles.cover}>
      <Photo uri={business?.cover_image} style={styles.coverPhoto} />
      <View style={styles.coverActions}>
        <IconButton icon="chevron-left" label="Back" onPress={onBack} light />
        {business && status !== 'missing' && <Button secondary label={saved ? "Saved" : "Save"} onPress={onSave} disabled={saving} />}
      </View>
    </View>
    <View style={styles.content}>
      {status === 'missing' ? <Feedback icon="map-pin" title="Listing unavailable" body="This business is no longer available in the directory.">
        <Button label="Back to Search" onPress={onSearch} />
      </Feedback> : status === 'error' ? <Feedback icon="wifi-off" title="Couldn’t load this listing" body="Check your connection and try again.">
        <Button label="Retry" onPress={() => { setStatus('loading'); setRetry(value => value + 1) }} />
      </Feedback> : !business ? <Skeletons /> : <>
        <Text style={[s.title, { fontSize: 27 }]}>{business.name}</Text>
        <Text style={[s.small, { fontSize: 15 }]}>{[categoryLabel(business.category), cityLabel(business)].filter(Boolean).join(' · ')}</Text>
        <Rating business={business} />
        <Hours business={business} />
        <View style={[s.row, { marginVertical: 12 }]}>
          {phone && phone.length >= 7 && <ContactAction label="Call" onPress={() => launch(`tel:${phone}`)} />}
          {destination && <ContactAction label="Directions" onPress={() => {
            const encoded = encodeURIComponent(destination)
            const browser = `https://www.google.com/maps/dir/?api=1&destination=${encoded}`
            launch(Platform.OS === 'ios' ? `maps://?daddr=${encoded}` : `google.navigation:q=${encoded}`, browser)
          }} />}
          {website && <ContactAction label="Website" onPress={() => launch(website)} />}
        </View>
        {!!linkError && <Text accessibilityRole="alert" style={s.error}>{linkError}</Text>}
        {section === 'Overview' && <>
          {!!business.description && <View style={styles.panel}>
            <Text style={s.heading}>About</Text>
            <Text style={[s.body, { color: theme.muted, lineHeight: 21 }]}>{business.description}</Text>
          </View>}
          {!!recent && <Pressable style={styles.panel} onPress={() => setSection('Reviews')}>
            <Text style={s.heading}>Recent review</Text>
            <Text style={s.body}>{recent.body || recent.title || `${recent.rating}/5`}</Text>
            <Text style={s.small}>{recent.profiles?.name || 'Customer'} · {new Date(recent.created_at).toLocaleDateString()}</Text>
          </Pressable>}
        </>}
        <View style={s.row}>{['Overview', 'Photos', 'Reviews'].map(tab => <Chip key={tab} label={tab} selected={section === tab} onPress={() => setSection(tab)} />)}</View>
        {section === 'Overview' && <View style={s.stack}>
          {!!offers.length && <View style={s.stack}>
            <Text style={s.heading}>Current offers</Text>
            {offers.map(offer => <View key={offer.id} style={[styles.panel, { backgroundColor: '#fffbeb', borderLeftColor: '#f59e0b', borderLeftWidth: 4 }]}>
              {offer.discount_pct != null && <Text style={s.heading}>{offer.discount_pct}% off</Text>}
              <Text style={s.heading}>{offer.title}</Text>
              {!!offer.description && <Text style={s.body}>{offer.description}</Text>}
              {!!offer.code && <Text selectable style={s.body}>Use code {offer.code}</Text>}
              {!!offer.ends_at && <Text style={s.small}>Ends {new Date(offer.ends_at).toLocaleDateString('en-US', { dateStyle: 'medium', timeZone: 'UTC' })}</Text>}
            </View>)}
          </View>}
          {(address || business.phone || business.email) && <View style={styles.panel}>
            <Text style={s.heading}>Contact & location</Text>
            {!!address && <Text style={s.body}>{address}</Text>}
            {business.phone && <Text style={s.body}>{business.phone}</Text>}
            {business.email && <Text selectable style={s.body}>{business.email}</Text>}
          </View>}
          <View style={styles.panel}>
            <Button label={expanded ? 'Hide opening hours' : 'Opening hours'} icon={expanded ? 'chevron-up' : 'chevron-down'} secondary onPress={() => setExpanded(!expanded)} />
            {expanded && (business.hours_open && business.days_open?.length ? week.map(day => <View key={day} style={s.spread}>
              <Text style={s.small}>{day}</Text><Text style={s.small}>{isScheduled(business, day) ? business.hours_open : 'Closed'}</Text>
            </View>) : <Text style={s.body}>{business.hours_open || 'Hours not set'}</Text>)}
          </View>
        </View>}
        {section === 'Photos' && (photos.length ? <View style={s.stack}>{photos.map((uri, index) =>
          <Pressable key={uri} accessibilityRole="button" accessibilityLabel={`View photo ${index + 1}`} onPress={() => setGallery(index)}>
            <Photo uri={uri} style={styles.photo} />
          </Pressable>)}</View> : <Feedback icon="image" title="No photos yet" />)}
        {section === 'Reviews' && (reviewState.loading ? <Skeletons /> : reviewState.error ? <Feedback title="Couldn’t load reviews" icon="wifi-off">
          <Button label="Retry" onPress={() => { setReviewState({ loading: true, error: false, rows: [] }); setRetry(value => value + 1) }} />
        </Feedback> : <View style={s.stack}>
          <Button label={reviewState.mine ? 'Edit my review' : 'Write a review'} icon="edit-3" onPress={() => onReview(id, reviewState.mine)} />
          {reviewState.rows.length === 0 && <Feedback title="No reviews yet" body="Be the first to share your experience." icon="message-circle" />}
          {reviewState.rows.map(review => <View key={review.id} style={styles.panel}>
            <Text style={s.heading}>{review.title || review.profiles?.name || 'Customer review'}</Text>
            <Text style={s.small}>{review.rating}/5 · {new Date(review.created_at).toLocaleDateString()}{review.user_id === userId ? ' · Your review' : ''}</Text>
            <Text style={s.body}>{review.body}</Text>
            {!!review.images?.length && <View style={s.row}>
              {review.images.map(url => isReviewVideo(url)
                ? <Button key={url} label="Open video" icon="play" onPress={() => { const link = externalUrl(url); if (link) void Linking.openURL(link).catch(() => {}) }} />
                : <Photo key={url} uri={url} style={{ width: 80, height: 80, borderRadius: 8 }} />)}
            </View>}
          </View>)}
        </View>)}
      </>}
    </View>
    <Modal visible={gallery !== null} animationType="fade" onRequestClose={() => setGallery(null)}>
      <SafeAreaView style={styles.gallery}>
        <View style={styles.galleryHeader}><IconButton icon="x" light label="Close gallery" onPress={() => setGallery(null)} /></View>
        {gallery !== null && <FlatList horizontal pagingEnabled data={photos} keyExtractor={item => item}
          initialScrollIndex={gallery} getItemLayout={(_items, index) => ({ length: width, offset: index * width, index })}
          renderItem={({ item }) => <Photo uri={item} mode="contain" style={[styles.galleryPhoto, { width }]} />} />}
      </SafeAreaView>
    </Modal>
  </ScrollView>
  {status !== 'missing' && status !== 'error' && phone && phone.length >= 7 &&
    <View style={{ paddingHorizontal: 20, paddingVertical: 8 }}>
      <Button label="Call business" onPress={() => launch(`tel:${phone}`)} />
    </View>}
  </View>
}

const styles = StyleSheet.create({
  action: { flexGrow: 1, backgroundColor: theme.cream, borderRadius: 25, paddingHorizontal: 10, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  actionText: { color: theme.ink, fontSize: 15, fontWeight: '600' },
  screen: { flex: 1, backgroundColor: theme.white },
  page: { paddingBottom: 24 },
  cover: { height: 244 },
  coverPhoto: { width: '100%', height: '100%' },
  coverActions: { position: 'absolute', left: 16, right: 16, top: 12, flexDirection: 'row', justifyContent: 'space-between' },
  content: { padding: 20, gap: 9 },
  panel: { paddingVertical: 16, borderTopWidth: 1, borderColor: theme.line, gap: 8 },
  photo: { height: 210, borderRadius: 14 },
  gallery: { flex: 1, backgroundColor: '#101813' },
  galleryPhoto: { height: '100%', backgroundColor: '#101813' },
  galleryHeader: { alignItems: 'flex-end', padding: 10 },
})
