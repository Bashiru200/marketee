import { useState, type ReactNode } from 'react'
import { Alert, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { launchImageLibraryAsync, type ImagePickerAsset } from 'expo-image-picker'
import { categories, milesFrom, type Place } from './catalog'
import type { RenderCard } from './Discovery'
import { planLabel, type Owned, type Profile, type Review, type Saved } from './account'
import { Button, Chip, Feedback, IconButton, MenuRow, Photo, SearchField, Skeletons, s, theme } from './ui'

export const site = 'https://markeetee.com'
export function websitePath(path: string) {
  return Linking.openURL(`${site}${path}`)
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
    <SafeAreaView style={styles.sheet}>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <View style={s.spread}><Text accessibilityRole="header" style={[s.heading, styles.grow]}>{title}</Text>
          <IconButton icon="x" label="Close" onPress={onClose} /></View>
        {children}
      </ScrollView>
    </SafeAreaView>
  </Modal>
}

export function Field({ label, ...props }: React.ComponentProps<typeof TextInput> & { label: string }) {
  return <View style={styles.fieldWrap}><Text style={styles.fieldLabel}>{label}</Text>
    <TextInput {...props} accessibilityLabel={label} placeholderTextColor={theme.muted} style={[s.field, props.style]} />
  </View>
}

export function SavedScreen({ signedIn, loading, error, rows, place, onAuth, onDiscover, onRetry, onRemove, renderCard }: {
  signedIn: boolean; loading: boolean; error: boolean; rows: Saved[]; place: Place; onAuth: (create?: boolean) => void;
  onDiscover: () => void; onRetry: () => void; onRemove: (id: string) => void; renderCard: RenderCard;
}) {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [sort, setSort] = useState('Recently saved')
  const matches = rows.filter(item => {
    if (!item.businesses || item.businesses.status !== 'active') return !search.trim() && !category
    return (!category || item.businesses.category === category) && item.businesses.name.toLowerCase().includes(search.trim().toLowerCase())
  }).sort((a, b) => {
    if (sort === 'Name') return (a.businesses?.name ?? '').localeCompare(b.businesses?.name ?? '')
    if (sort === 'Distance' && place.point) return (a.businesses ? milesFrom(place.point, a.businesses) ?? Infinity : Infinity)
      - (b.businesses ? milesFrom(place.point, b.businesses) ?? Infinity : Infinity)
    return Date.parse(b.created_at) - Date.parse(a.created_at)
  })
  return <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
    <Text style={s.title}>Saved businesses</Text>
    <Text style={s.body}>Your favorite places. A little closer to home.</Text>
    {!signedIn ? <Feedback icon="heart" title="Keep your favorites close" body="Sign in to save businesses and find them here anytime.">
      <View style={s.row}><Button label="Sign in" onPress={() => onAuth()} /><Button label="Create account" secondary onPress={() => onAuth(true)} /></View>
    </Feedback> : loading ? <Skeletons /> : error ? <Feedback icon="wifi-off" title="We couldn’t load your saved businesses.">
      <Button label="Retry" onPress={onRetry} />
    </Feedback> : !rows.length ? <Feedback icon="heart" title="Your favorites start here" body="Tap the heart on any business to save it for later.">
      <Button label="Explore businesses" onPress={onDiscover} />
    </Feedback> : <>
      <Text style={s.small}>{rows.length} saved {rows.length === 1 ? 'business' : 'businesses'}</Text>
      <SearchField value={search} onChangeText={setSearch} placeholder="Search your saved businesses" onClear={() => setSearch('')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip label="All categories" selected={!category} onPress={() => setCategory('')} />
        {categories.filter(item => rows.some(row => row.businesses?.category === item.id)).map(item =>
          <Chip key={item.id} label={item.label} selected={category === item.id} onPress={() => setCategory(item.id)} />)}
      </ScrollView>
      <View style={s.row}>{['Recently saved', 'Name', 'Distance'].map(option =>
        <Chip key={option} label={option} selected={(sort === 'Distance' && !place.point ? 'Recently saved' : sort) === option}
          disabled={option === 'Distance' && !place.point} onPress={() => setSort(option)} />)}</View>
      {!matches.length && <Feedback title="No saved businesses match your search.">
        <Button label="Clear filters" onPress={() => { setSearch(''); setCategory('') }} />
      </Feedback>}
      {matches.map(item => <View key={item.id}>
        {item.businesses?.status === 'active' ? renderCard(item.businesses) :
          <Feedback title="Listing unavailable" icon="map-pin"><Button label="Remove" secondary onPress={() => onRemove(item.business_id)} /></Feedback>}
      </View>)}
    </>}
  </ScrollView>
}

export type AccountPanel = 'profile' | 'reviews' | 'preferences' | 'security' | 'owners' | 'claim'

export function ProfileScreen({ email, profile, owned, saved, reviews, loading, error, onAuth, onSaved, onPanel, onRetry, onList, onManage, onWeb, onSignOut, version }: {
  email?: string; profile: Profile | null; owned: Owned[]; saved: number; reviews: number; loading: boolean; error: boolean;
  onAuth: (create?: boolean) => void; onSaved: () => void; onPanel: (panel: AccountPanel) => void; onRetry: () => void;
  onList: () => void; onManage: (owner: Owned) => void; onWeb: (path: string) => void; onSignOut: () => void; version: string;
}) {
  const owners = owned.filter(item => item.verified)
  const initials = (profile?.name || email || 'M').trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()
  return <ScrollView contentContainerStyle={styles.page}>
    <Text style={s.title}>Profile</Text>
    {!email ? <Feedback icon="user" title="Welcome to Markeetee" body="Africa is here. Find it.">
      <View style={s.row}><Button label="Sign in" onPress={() => onAuth()} /><Button label="Create account" secondary onPress={() => onAuth(true)} /></View>
    </Feedback> : <>
      {loading ? <Skeletons /> : error ? <Feedback title="Couldn’t load your account" icon="wifi-off">
        <Button label="Retry" onPress={onRetry} />
      </Feedback> : <>
        <View style={[styles.panel, s.spread]}>
          {profile?.avatar_url ? <Photo uri={profile.avatar_url} style={styles.avatar} />
            : <View style={styles.avatar}><Text style={styles.initials}>{initials}</Text></View>}
          <View style={styles.grow}><Text style={s.heading}>{profile?.name || 'Your account'}</Text><Text style={s.small}>{email}</Text></View>
          <IconButton icon="edit-2" label="Edit profile" onPress={() => onPanel('profile')} />
        </View>
        <Text style={s.heading}>My activity</Text>
        <View style={styles.menu}><MenuRow title="Saved businesses" icon="heart" onPress={onSaved} value={String(saved)} />
          <MenuRow title="My reviews" icon="star" onPress={() => onPanel('reviews')} value={String(reviews)} /></View>
        <Text style={s.heading}>Account</Text>
        <View style={styles.menu}>
          <MenuRow title="Edit profile" icon="edit-2" onPress={() => onPanel('profile')} />
          <MenuRow title="Preferences" icon="sliders" onPress={() => onPanel('preferences')} />
          <MenuRow title="Account security" icon="lock" onPress={() => onPanel('security')} />
        </View>
        <Text style={s.heading}>For business owners</Text>
        {owners.length ? <View style={styles.panel}>
          {owners.length === 1 && <View style={s.spread}><Text style={s.heading}>{owners[0].name}</Text>{planLabel(owners[0]) && <Text style={s.activeBadge}>{planLabel(owners[0])}</Text>}</View>}
          <Button icon="briefcase" label="Manage my business" onPress={() => owners.length === 1 ? onManage(owners[0]) : onPanel('owners')} />
        </View> : <View style={styles.panel}>
          <Text style={s.heading}>Bring your business to Markeetee.</Text>
          <Text style={s.body}>Help customers discover your African-related goods and services.</Text>
          <Button label="List your business free" icon="plus" onPress={onList} />
          <Button label="Claim an existing business" secondary onPress={() => onPanel('claim')} />
        </View>}
      </>}
    </>}
    <Text style={s.heading}>Help and information</Text>
    <View style={styles.menu}>
      <MenuRow title="Help & FAQ" icon="help-circle" onPress={() => onWeb('/faq')} />
      <MenuRow title="Contact support" icon="mail" onPress={() => onWeb('/contact')} />
      <MenuRow title="Privacy policy" icon="shield" onPress={() => onWeb('/privacy')} />
      <MenuRow title="Terms of service" icon="file-text" onPress={() => onWeb('/terms')} />
      <View style={styles.version}><Text style={s.small}>App version</Text><Text style={s.small}>{version}</Text></View>
    </View>
    {!!email && <Button label="Sign out" icon="log-out" secondary onPress={onSignOut} />}
  </ScrollView>
}

export function EditProfile({ profile, onClose, onSave }: {
  profile: Profile | null; onClose: () => void; onSave: (name: string, city: string, photo?: string) => Promise<void>
}) {
  const [name, setName] = useState(profile?.name ?? '')
  const [city, setCity] = useState(profile?.city ?? '')
  const [busy, setBusy] = useState(false)
  const [picking, setPicking] = useState(false)
  const [photo, setPhoto] = useState<ImagePickerAsset>()
  const [error, setError] = useState('')
  const close = () => {
    if (busy || picking) return
    if (photo || name !== (profile?.name ?? '') || city !== (profile?.city ?? '')) {
      Alert.alert('Discard unsaved changes?', 'Your changes to this profile will be lost.', [
        { text: 'Keep editing', style: 'cancel' }, { text: 'Discard', style: 'destructive', onPress: onClose },
      ])
    } else onClose()
  }
  async function choosePhoto() {
    setPicking(true)
    setError('')
    try {
      const result = await launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7, base64: true })
      if (result.canceled) return
      const image = result.assets[0]
      if (!image?.base64 || image.base64.length > 5 * 1024 * 1024 * 4 / 3) {
        setError('Choose a photo under 5 MB.')
        return
      }
      setPhoto(image)
    } catch { setError('Couldn’t choose a profile photo. Try again.') }
    finally { setPicking(false) }
  }
  return <Sheet title="Edit profile" onClose={close}>
    <View style={s.row}>
      <Photo uri={photo?.uri ?? profile?.avatar_url} style={styles.avatar} />
      <Button label="Change photo" secondary icon="image" disabled={busy || picking} onPress={() => void choosePhoto()} />
    </View>
    <Field label="Display name" value={name} onChangeText={setName} maxLength={80} editable={!busy} />
    <Field label="City" value={city} onChangeText={setCity} maxLength={80} editable={!busy} />
    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    <Button label={busy ? 'Saving…' : 'Save changes'} disabled={busy || picking || !name.trim()} onPress={() => {
      setBusy(true); setError('')
      void onSave(name.trim(), city.trim(), photo?.base64 ?? undefined).catch(() => {
        setBusy(false); setError('Couldn’t save your profile. Try again.')
      })
    }} />
  </Sheet>
}

export const styles = StyleSheet.create({
  page: { padding: 17, gap: 13, paddingBottom: 28 },
  sheet: { flex: 1, backgroundColor: theme.cream },
  chips: { gap: 8 },
  grow: { flex: 1 },
  panel: { backgroundColor: theme.white, borderRadius: 16, borderWidth: 1, borderColor: theme.line, padding: 13, gap: 9 },
  avatar: { height: 52, width: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.mint },
  initials: { color: theme.brand, fontSize: 19, fontWeight: '900' },
  menu: { backgroundColor: theme.white, borderRadius: 13, borderWidth: 1, borderColor: theme.line, overflow: 'hidden' },
  version: { flexDirection: 'row', justifyContent: 'space-between', padding: 12 },
  fieldWrap: { gap: 5 },
  fieldLabel: { color: theme.ink, fontSize: 14, fontWeight: '700' },
})
