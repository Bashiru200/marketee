import { REVIEW_MEDIA_BUCKET, REVIEW_MEDIA_LIMIT, reviewMediaExtensions } from '../../lib/reviewMedia'
import { useEffect, useRef, useState } from 'react'
import { BackHandler, Pressable, StatusBar, StyleSheet, Text, View } from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import Constants from 'expo-constants'
import { useNetInfo } from '@react-native-community/netinfo'
import { type Session } from '@supabase/supabase-js'
import { database } from './client'
import { type Business, type Filters, type Place, emptyFilters, nationwide } from './catalog'
import { type Owned, type Review, planLabel, removeBusiness, saveBusiness, useAccount, useSession } from './account'
import BusinessDetails from './BusinessDetails'
import { ListBusiness } from './ListBusiness'
import { MarketingPreference } from './MarketingPreference'
import { Discover, Search } from './Discovery'
import { EditProfile, Field, ProfileScreen, SavedScreen, Sheet, websitePath, site, styles as accountStyles, type AccountPanel } from './CustomerAccount'
import { AuthSheet, LocationPicker, ReviewSheet, type ReviewDraft } from './Flows'
import { BusinessCard, Button, MenuRow, Skeletons, s, theme, type IconName } from './ui'

const tabs = [
  { name: 'Discover', icon: 'compass' }, { name: 'Search', icon: 'search' },
  { name: 'Saved', icon: 'heart' }, { name: 'Profile', icon: 'user' },
] as const satisfies readonly { name: string; icon: IconName }[]
type Tab = typeof tabs[number]['name']
type Detail = { id: string; initial?: Business }
type Intent = (session: Session) => void
type Notice = { text: string; action?: () => void; label?: string; userId?: string }

function isExpired(error: unknown) {
  if (!error || typeof error !== 'object') return false
  return 'code' in error && (error.code === 'PGRST301' || error.code === 'bad_jwt')
}

function CustomerApp() {
  const { session, ready } = useSession()
  const connection = useNetInfo()
  const userId = session?.user.id
  const account = useAccount(userId)
  const [tab, setTab] = useState<Tab>('Discover')
  const [details, setDetails] = useState<Partial<Record<Tab, Detail>>>({})
  const [place, setPlace] = useState<Place>(nationwide)
  const [filters, setFilters] = useState<Filters>(emptyFilters)
  const [draft, setDraft] = useState('')
  const [location, setLocation] = useState<boolean | null>(null)
  const [auth, setAuth] = useState<{ create: boolean; intent?: Intent } | null>(null)
  const [panel, setPanel] = useState<AccountPanel | null>(null)
  const [listing, setListing] = useState(false)
  const [review, setReview] = useState<{ id: string; ownerId: string; existing?: Review; draft?: ReviewDraft } | null>(null)
  const [reviewRevision, setReviewRevision] = useState(0)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [pending, setPending] = useState<Set<string>>(new Set())
  const inFlight = useRef(new Set<string>())
  const [signingOut, setSigningOut] = useState(false)
  const [passwordBusy, setPasswordBusy] = useState(false)
  const [emailDraft, setEmailDraft] = useState('')
  const [showEmail, setShowEmail] = useState(false)
  const [preferredCity, setPreferredCity] = useState('')
  const [prefBusy, setPrefBusy] = useState(false)
  const [claimText, setClaimText] = useState('')
  const [claimResults, setClaimResults] = useState<{ id: string; name: string; city: string | null }[]>([])
  const [claimBusy, setClaimBusy] = useState(false)
  const [claimSearched, setClaimSearched] = useState(false)
  const [claimStatus, setClaimStatus] = useState<{ id: string; status: string; businesses: { name: string } | null }[]>([])
  const [claimStatusError, setClaimStatusError] = useState(false)
  const [panelError, setPanelError] = useState('')
  const activeUser = useRef(userId)
  activeUser.current = userId

  const detail = details[tab]
  useEffect(() => {
    if (!userId || panel !== 'claim') return
    let active = true
    setClaimStatus([])
    setClaimStatusError(false)
    void database().from('business_claims').select('id,status,businesses(name)').eq('user_id', userId)
      .then(({ data, error }) => {
        if (!active) return
        if (error) setClaimStatusError(true)
        else setClaimStatus(data as unknown as typeof claimStatus)
      })
    return () => { active = false }
  }, [panel, userId])
  useEffect(() => {
    if (!detail) return
    const handler = BackHandler.addEventListener('hardwareBackPress', () => {
      setDetails(current => ({ ...current, [tab]: undefined }))
      return true
    })
    return () => handler.remove()
  }, [detail, tab])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), notice.action ? 8500 : 4500)
    return () => clearTimeout(timer)
  }, [notice])

  const authenticated = (intent: Intent, create = false) => {
    if (session) intent(session)
    else setAuth({ create, intent })
  }

  const web = (path: string) => {
    void websitePath(path).catch(() => setNotice({ text: 'Couldn’t open the Markeetee website.', action: () => web(path), label: 'Retry' }))
  }
  const listBusiness = () => authenticated(() => setListing(true))
  const openPanel = (value: AccountPanel) => {
    setPanelError('')
    setPreferredCity(account.profile?.city ?? '')
    setShowEmail(false)
    setEmailDraft('')
    if (value === 'claim') {
      setClaimText(''); setClaimResults([]); setClaimSearched(false)
    }
    setPanel(value)
  }

  const manage = (business: Owned) => authenticated(async current => {
    const { data, error } = await database().from('businesses').select('id')
      .eq('id', business.id).eq('owner_id', current.user.id).eq('verified', true).maybeSingle()
    if (error || !data) {
      setNotice({ text: 'Couldn’t confirm ownership for this business.', label: 'Retry', action: () => manage(business), userId: current.user.id })
      return
    }
    setPanel(null)
    web(`/dashboard?business=${encodeURIComponent(business.id)}`)
  })

  const changeSaved = async (current: Session, id: string, save: boolean) => {
    const owner = current.user.id
    const key = `${owner}:${id}`
    if (inFlight.current.has(key)) return
    inFlight.current.add(key)
    setPending(new Set(inFlight.current))
    try {
      if (save) account.updateSaved(owner, id, await saveBusiness(owner, id))
      else {
        await removeBusiness(owner, id)
        account.updateSaved(owner, id)
      }
      if (activeUser.current && activeUser.current !== owner) return
      setNotice(save ? { text: 'Business saved', userId: owner } : {
        text: 'Removed from saved', label: 'Undo', userId: owner, action: () => void changeSaved(current, id, true),
      })
    } catch (error) {
      if (isExpired(error)) {
        setAuth({ create: false, intent: next => { void changeSaved(next, id, save) } })
        return
      }
      setNotice({ text: save ? 'Couldn’t save this business.' : 'Couldn’t remove this business.',
        label: 'Retry', userId: owner, action: () => void changeSaved(current, id, save) })
    } finally {
      inFlight.current.delete(key)
      setPending(new Set(inFlight.current))
    }
  }
  const isSaved = (id: string) => account.saved.some(value => value.business_id === id)
  const isSaving = (id: string) => pending.has(`${userId}:${id}`)
  const toggleSave = (id: string) => authenticated(current => void changeSaved(current, id, !isSaved(id)))
  const showDetail = (origin: Tab, id: string, initial?: Business) => setDetails(current => ({ ...current, [origin]: { id, initial } }))
  const card = (origin: Tab) => (business: Business, compact?: boolean | 'map') => <BusinessCard business={business} compact={compact}
    showHours={!compact} point={place.point} saved={isSaved(business.id)} saving={isSaving(business.id)}
    onOpen={() => showDetail(origin, business.id, business)} onSave={() => toggleSave(business.id)} />

  function startSearch(query: string, category = '', rated = false) {
    setDraft(query)
    setFilters({ ...emptyFilters, query: query.trim(), category, rated })
    setDetails(current => ({ ...current, Search: undefined }))
    setTab('Search')
  }
  function choosePlace(next: Place) {
    const nearby = Boolean(next.point && (location || filters.nearby))
    if (nearby !== filters.nearby) setFilters(current => ({ ...current, nearby }))
    setPlace(next)
    setLocation(null)
  }

  async function openReview(current: Session, id: string, existing?: Review, draft?: ReviewDraft) {
    const ownerId = current.user.id
    if (existing?.user_id === ownerId) { setReview({ id, ownerId, existing, draft }); return }
    const { data, error } = await database().from('reviews').select('id,business_id,user_id,rating,title,body,created_at,images')
      .eq('business_id', id).eq('user_id', current.user.id).limit(1).maybeSingle()
    if (error) {
      setNotice({ text: 'Couldn’t check your review.', label: 'Retry', userId: current.user.id, action: () => void openReview(current, id) })
      return
    }
    setReview({ id, ownerId, existing: data ?? undefined, draft })
  }

  async function writeReview(id: string, rating: number, title: string, body: string, media: ReviewDraft['media'], existing?: Review) {
    const author = review?.ownerId
    const reauthenticate = () => {
      setReview(null)
      setAuth({ create: false, intent: current => {
        void openReview(current, id, undefined, current.user.id === author ? { rating, title, body, media } : undefined)
      } })
    }
    if (!userId || author !== userId) {
      reauthenticate()
      return
    }
    const db = database()
    const bucket = db.storage.from(REVIEW_MEDIA_BUCKET)
    const uploaded: string[] = []
    try {
      for (const file of media) {
        const contentType = file.mimeType ?? ''
        const bytes = await (await fetch(file.uri)).arrayBuffer()
        if (bytes.byteLength > REVIEW_MEDIA_LIMIT) throw new Error('Attachments must be 20 MB or smaller.')
        const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${reviewMediaExtensions[contentType]}`
        const { error } = await bucket.upload(path, bytes, { contentType })
        if (error) throw new Error('Couldn’t upload your media. Please try again.')
        uploaded.push(path)
      }
    } catch (error) {
      if (uploaded.length) await bucket.remove(uploaded)
      throw error
    }

    const table = db.from('reviews')
    const images = [...(existing?.images ?? []), ...uploaded.map(path => bucket.getPublicUrl(path).data.publicUrl)]
    const values = { rating, title: title || null, body, ...(uploaded.length ? { images } : {}) }
    const { error } = existing
      ? await table.update(values).eq('id', existing.id).eq('user_id', userId).eq('business_id', id).select('id').single()
      : await table.insert({ ...values, business_id: id, user_id: userId, verified: false, helpful: 0, images }).select('id').single()
    if (error && uploaded.length) await bucket.remove(uploaded)
    if (error?.code === '23505') throw new Error('You already reviewed this business. Reopen the review to edit it.')
    if (isExpired(error)) { reauthenticate(); return }
    if (error) throw new Error('Couldn’t submit your review. Try again.')
    setReview(null)
    setReviewRevision(value => value + 1)
    setNotice({ text: existing ? 'Review updated' : 'Review submitted', userId })
    void account.reload()
  }

  async function updateProfile(values: { name?: string; city?: string | null }, photo?: string) {
    if (!userId) throw new Error('Sign in to update your account.')
    const db = database()
    const avatars = db.storage.from('avatars')
    let path: string | undefined
    let profileValues: typeof values & { avatar_url?: string } = values
    if (photo) {
      path = `${userId}/${Date.now()}.jpg`
      const bytes = Uint8Array.from(atob(photo), character => character.charCodeAt(0))
      const { error } = await avatars.upload(path, bytes.buffer, { contentType: 'image/jpeg' })
      if (error) throw error
      profileValues = { ...values, avatar_url: avatars.getPublicUrl(path).data.publicUrl }
    }
    const { error } = await db.from('profiles').update(profileValues).eq('id', userId).select('id').single()
    if (error) {
      if (path) await avatars.remove([path])
      throw error
    }
    void account.reload()
  }

  async function signOut() {
    if (signingOut) return
    setSigningOut(true)
    const { error } = await database().auth.signOut({ scope: 'local' })
    setSigningOut(false)
    if (error) {
      setNotice({ text: 'Couldn’t sign out.', label: 'Retry', action: () => void signOut(), userId })
      return
    }
    setPanel(null); setListing(false); setReview(null); setNotice(null); setAuth(null); setTab('Profile')
    setDetails(current => ({ ...current, Profile: undefined, Saved: undefined }))
  }

  async function findClaim() {
    const name = claimText.replace(/[%*_\\]/g, '').trim()
    if (!name || claimBusy) return
    setClaimBusy(true); setPanelError('')
    try {
      const { data, error } = await database().from('businesses').select('id,name,city')
        .eq('status', 'active').is('owner_id', null).ilike('name', `%${name}%`).order('name').limit(25)
      if (error) throw error
      setClaimResults(data); setClaimSearched(true)
    } catch { setPanelError('Couldn’t find listings. Try again.') }
    finally { setClaimBusy(false) }
  }

  const passwordSupported = session?.user.identities?.some(identity => identity.provider === 'email') ?? session?.user.app_metadata.provider === 'email'
  const visibleNotice = notice && (!notice.userId || notice.userId === userId) ? notice : null
  const closePanel = () => setPanel(null)
  return <SafeAreaView style={styles.shell}>
    <StatusBar barStyle="dark-content" />
    {(connection.isConnected === false || connection.isInternetReachable === false) &&
      <Text accessibilityRole="alert" style={styles.offline}>You’re offline. Reconnect to refresh or make changes.</Text>}
    <View style={styles.content}>
      <View style={tab === 'Discover' && !detail ? styles.active : styles.hidden} importantForAccessibility={tab === 'Discover' && !detail ? 'auto' : 'no-hide-descendants'}>
        <Discover place={place} onLocation={() => setLocation(false)} onSearch={startSearch} onList={listBusiness} renderCard={card('Discover')} />
      </View>
      <View style={tab === 'Search' && !detail ? styles.active : styles.hidden} importantForAccessibility={tab === 'Search' && !detail ? 'auto' : 'no-hide-descendants'}>
        <Search onBack={() => setTab('Discover')} place={place} filters={filters} onFilters={setFilters} draft={draft} onDraft={setDraft}
          onLocation={nearby => setLocation(Boolean(nearby))} active={tab === 'Search'} renderCard={card('Search')} />
      </View>
      <View style={tab === 'Saved' && !detail ? styles.active : styles.hidden} importantForAccessibility={tab === 'Saved' && !detail ? 'auto' : 'no-hide-descendants'}>
        {!ready ? <View style={accountStyles.page}><Skeletons /></View> : <SavedScreen key={userId ?? 'guest'} signedIn={!!session} loading={account.loading}
          error={account.error} rows={account.saved} place={place} onAuth={create => setAuth({ create: !!create })}
          onDiscover={() => setTab('Discover')} onRetry={() => void account.reload()}
          onRemove={id => authenticated(current => void changeSaved(current, id, false))} renderCard={card('Saved')} />}
      </View>
      <View style={tab === 'Profile' && !detail ? styles.active : styles.hidden} importantForAccessibility={tab === 'Profile' && !detail ? 'auto' : 'no-hide-descendants'}>
        {!ready ? <View style={accountStyles.page}><Skeletons /></View> : <ProfileScreen email={session?.user.email} profile={account.profile}
          owned={account.owned} saved={account.saved.length} reviews={account.reviews.length} loading={account.loading} error={account.error}
          onAuth={create => setAuth({ create: !!create })}
          onSaved={() => setTab('Saved')} onPanel={openPanel} onRetry={() => void account.reload()} onList={listBusiness}
          onManage={manage} onWeb={web} onSignOut={() => void signOut()} version={Constants.expoConfig?.version ?? '0.1.0'} />}
      </View>
      {tabs.map(({ name }) => {
        const selected = details[name]
        return selected ? <View key={name} style={tab === name ? styles.active : styles.hidden}>
          <BusinessDetails key={selected.id} id={selected.id} initial={selected.initial} saved={isSaved(selected.id)} saving={isSaving(selected.id)}
            onSave={() => toggleSave(selected.id)} userId={userId} revision={reviewRevision}
            onReview={(id, existing) => authenticated(current => { void openReview(current, id, existing) })}
            onSearch={() => {
              setDetails(current => ({ ...current, [name]: undefined, Search: undefined }))
              setTab('Search')
            }}
            onBack={() => setDetails(current => ({ ...current, [name]: undefined }))} />
        </View> : null
      })}
    </View>
    {visibleNotice && <View style={styles.notice} accessibilityLiveRegion="polite">
      <Text style={styles.noticeText}>{visibleNotice.text}</Text>
      {visibleNotice.action && <Pressable accessibilityRole="button" onPress={() => { setNotice(null); visibleNotice.action?.() }}>
        <Text style={styles.noticeAction}>{visibleNotice.label}</Text></Pressable>}
    </View>}
    {!detail && <View style={styles.tabBar}>
      {(['Explore', 'Saved', 'Add', 'Reviews', 'Profile'] as const).map(label => {
        const selected = label === 'Explore' ? tab === 'Discover' || tab === 'Search' : label === tab
        return <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected }} style={styles.tab}
          onPress={() => {
            if (label === 'Add') listBusiness()
            else if (label === 'Reviews') authenticated(() => openPanel('reviews'))
            else setTab(label === 'Explore' ? 'Discover' : label)
          }}>
          <Text style={[styles.tabLabel, selected && styles.tabLabelActive]}>{label}</Text>
        </Pressable>
      })}
    </View>}
    {location !== null && <LocationPicker place={place} nearby={location} onClose={() => setLocation(null)} onSelect={choosePlace} />}
    {auth && <AuthSheet create={auth.create} onClose={() => setAuth(null)} onSuccess={current => {
      setAuth(null)
      auth.intent?.(current)
    }} />}
    {!auth && session && listing && <ListBusiness onClose={() => setListing(false)} onSaved={() => void account.reload()}
      onView={id => { setListing(false); showDetail(tab, id) }} onTerms={() => web("/terms")} onPrivacy={() => web("/privacy")} />}
    {!auth && review && (!userId || review.ownerId === userId) && <ReviewSheet existing={review.existing} draft={review.draft} onClose={() => setReview(null)}
      onSave={(rating, title, body, media) => writeReview(review.id, rating, title, body, media, review.existing)} />}
    {!auth && session && panel === 'profile' && <EditProfile profile={account.profile} onClose={closePanel}
      onSave={async (name, city, photo) => {
        await updateProfile({ name, city: city || null }, photo)
        closePanel(); setNotice({ text: 'Profile saved', userId })
      }} />}
    {!auth && session && panel === 'reviews' && <Sheet title="My reviews" onClose={closePanel}>
      {!account.reviews.length && <Text style={s.body}>You haven’t reviewed any businesses yet.</Text>}
      {account.reviews.map(item => <View key={item.id} style={accountStyles.panel}>
        <Text style={s.heading}>{item.businesses?.name || 'Listing unavailable'}</Text>
        <Text style={s.small}>{item.rating}/5 · {new Date(item.created_at).toLocaleDateString()}</Text>
        {!!item.title && <Text style={s.body}>{item.title}</Text>}<Text style={s.body}>{item.body}</Text>
        {item.businesses && <View style={s.row}>
          <Button label="View business" onPress={() => { closePanel(); showDetail('Profile', item.business_id) }} />
          <Button label="Edit review" secondary onPress={() => { closePanel(); setReview({ id: item.business_id, ownerId: session.user.id, existing: item }) }} />
        </View>}
      </View>)}
    </Sheet>}
    {!auth && session && panel === 'preferences' && <Sheet title="Preferences" onClose={closePanel}>
      <Field label="Preferred city" value={preferredCity} maxLength={80} onChangeText={setPreferredCity} editable={!prefBusy} />
      <MarketingPreference token={session.access_token} />
      {!!panelError && <Text accessibilityRole="alert" style={s.error}>{panelError}</Text>}
      <Button label={prefBusy ? 'Saving…' : 'Save preferences'} disabled={prefBusy} onPress={() => {
        setPrefBusy(true); setPanelError('')
        void updateProfile({ city: preferredCity.trim() || null }).then(() => {
          closePanel(); setNotice({ text: 'Preferences saved', userId })
        }).catch(() => setPanelError('Couldn’t save preferences. Try again.')).finally(() => setPrefBusy(false))
      }} />
      <Button label="Use this city for browsing" secondary disabled={!preferredCity.trim()} onPress={() => {
        choosePlace({ city: preferredCity.trim(), label: preferredCity.trim() }); closePanel()
      }} />
    </Sheet>}
    {!auth && session && panel === 'security' && <Sheet title="Account security" onClose={closePanel}>
      {passwordSupported && <Button label={passwordBusy ? 'Sending…' : 'Send password reset link'} icon="lock" disabled={passwordBusy || !session.user.email}
        onPress={() => {
          setPasswordBusy(true); setPanelError('')
          void database().auth.resetPasswordForEmail(session.user.email!, { redirectTo: `${site}/auth/reset-password` }).then(({ error }) => {
            if (error) setPanelError(error.message)
            else { closePanel(); setNotice({ text: 'Password reset link sent', userId }) }
          }).finally(() => setPasswordBusy(false))
        }} />}
      {showEmail ? <>
        <Field label="New email address" value={emailDraft} onChangeText={setEmailDraft} keyboardType="email-address" autoCapitalize="none" editable={!passwordBusy} />
        <Button label="Send verification link" disabled={passwordBusy || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailDraft.trim()) || emailDraft.trim() === session.user.email}
          onPress={() => {
            setPasswordBusy(true); setPanelError('')
            void database().auth.updateUser({ email: emailDraft.trim() }, { emailRedirectTo: `${site}/auth/callback?next=/account/settings` })
              .then(({ error }) => {
                if (error) setPanelError(error.message)
                else { closePanel(); setNotice({ text: 'Check your email to confirm the change', userId }) }
              }).finally(() => setPasswordBusy(false))
          }} />
      </> : <Button label="Change email address" secondary onPress={() => setShowEmail(true)} />}
      {!!panelError && <Text accessibilityRole="alert" style={s.error}>{panelError}</Text>}
    </Sheet>}
    {!auth && session && panel === 'owners' && <Sheet title="Manage my business" onClose={closePanel}>
      {account.owned.filter(item => item.verified).map(item => <MenuRow key={item.id} title={item.name} value={planLabel(item)} icon="briefcase" onPress={() => manage(item)} />)}
    </Sheet>}
    {!auth && session && panel === 'claim' && <Sheet title="Claim an existing business" onClose={closePanel}>
      <Field label="Business name" value={claimText} onChangeText={setClaimText} onSubmitEditing={() => void findClaim()} returnKeyType="search" maxLength={100} editable={!claimBusy} />
      <Button label={claimBusy ? 'Searching…' : 'Find business'} icon="search" disabled={claimBusy || !claimText.trim()} onPress={() => void findClaim()} />
      {!!panelError && <Text accessibilityRole="alert" style={s.error}>{panelError}</Text>}
      {claimSearched && !claimResults.length && <Text style={s.body}>No unclaimed listings matched that name.</Text>}
      {claimResults.map(item => <MenuRow key={item.id} title={item.name} value={item.city ?? undefined} icon="briefcase" onPress={() => {
        closePanel(); web(`/businesses/${encodeURIComponent(item.id)}?claim=1`)
      }} />)}
      <Text style={s.small}>Ownership verification continues on the Markeetee website.</Text>
      {claimStatusError && <Text style={s.error}>Couldn’t load your claim status. Reopen this screen to retry.</Text>}
      {!!claimStatus.length && <Text style={s.heading}>My claims</Text>}
      {claimStatus.map(item => <View key={item.id} style={accountStyles.panel}>
        <Text style={s.body}>{item.businesses?.name ?? 'Listing unavailable'}</Text>
        <Text style={s.small}>{item.status === 'approved' ? 'Approved' : item.status === 'rejected' ? 'Rejected' : 'Pending review'}</Text>
      </View>)}
    </Sheet>}
  </SafeAreaView>
}

export default function App() {
  return <SafeAreaProvider><CustomerApp /></SafeAreaProvider>
}

const styles = StyleSheet.create({
  shell: { flex: 1, backgroundColor: theme.cream },
  offline: { padding: 8, backgroundColor: theme.wash, color: theme.brand, textAlign: 'center' },
  content: { flex: 1 },
  active: { flex: 1 },
  hidden: { display: 'none' },
  tabBar: { flexDirection: 'row', backgroundColor: theme.white, borderTopColor: theme.line, borderTopWidth: 1, paddingTop: 5, paddingBottom: 3 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 50, gap: 2 },
  tabIcon: { height: 29, minWidth: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 15 },
  tabIconActive: { backgroundColor: theme.mint },
  tabLabel: { color: theme.muted, fontSize: 13, fontWeight: '600' },
  tabLabelActive: { color: theme.accent, fontWeight: '900' },
  notice: { margin: 8, borderRadius: 12, paddingHorizontal: 13, backgroundColor: theme.brand, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  noticeText: { color: theme.white, fontWeight: '700', flex: 1 },
  noticeAction: { color: theme.mint, fontWeight: '900', padding: 10 },
})
