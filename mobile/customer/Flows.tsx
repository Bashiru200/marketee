import { useRef, useState } from 'react'
import { Text, View } from 'react-native'
import * as ImagePicker from 'expo-image-picker'
import { REVIEW_MEDIA_COUNT, REVIEW_MEDIA_LIMIT, reviewMediaExtensions } from '../../lib/reviewMedia'
import * as Location from 'expo-location'
import type { Session } from '@supabase/supabase-js'
import { database } from './client'
import { type Review } from './account'
import { nationwide, type Place } from './catalog'
import { Field, Sheet, site } from './CustomerAccount'
import { Button, Chip, s } from './ui'

export function LocationPicker({ place, nearby, onClose, onSelect }: {
  place: Place; nearby: boolean; onClose: () => void; onSelect: (place: Place) => void
}) {
  const [city, setCity] = useState(place.city ?? '')
  const [state, setState] = useState(place.state ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const mounted = useRef(true)
  const close = () => { mounted.current = false; onClose() }
  const useLocation = async () => {
    setBusy(true)
    setError('')
    try {
      const permission = await Location.requestForegroundPermissionsAsync()
      if (!permission.granted) {
        if (mounted.current) setError('Location access is off. Enter a city to keep exploring.')
        return
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
      if (mounted.current) onSelect({
        label: 'Current location',
        point: { latitude: position.coords.latitude, longitude: position.coords.longitude },
      })
    } catch {
      if (mounted.current) setError('Couldn’t get your location. Enter a city instead.')
    } finally {
      if (mounted.current) setBusy(false)
    }
  }
  const useCity = () => {
    const clean = city.trim()
    if (!clean || !/[\p{L}\d]/u.test(clean)) { setError('Enter a city name.'); return }
    const region = state.trim().toUpperCase()
    onSelect({ label: [clean, region].filter(Boolean).join(', '), city: clean, state: region || undefined })
  }
  return <Sheet title="Choose a location" onClose={close}>
    {nearby && <Text style={s.body}>Use your current location to sort nearby businesses by distance.</Text>}
    <Button label={busy ? 'Finding your location…' : 'Use current location'} icon="navigation" disabled={busy} onPress={() => void useLocation()} />
    <Field label="City" value={city} onChangeText={setCity} placeholder="e.g. Atlanta" maxLength={80} editable={!busy} />
    <Field label="State abbreviation (optional)" value={state} onChangeText={setState} placeholder="GA" autoCapitalize="characters" maxLength={2} editable={!busy} />
    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    <Button label="Search this city" disabled={busy || !city.trim()} onPress={useCity} />
    <Button label="Browse all of the United States" secondary disabled={busy} onPress={() => onSelect(nationwide)} />
  </Sheet>
}

export function AuthSheet({ create, onClose, onSuccess }: { create: boolean; onClose: () => void; onSuccess: (session: Session) => void }) {
  const [mode, setMode] = useState<'create' | 'signIn' | 'reset'>(create ? 'create' : 'signIn')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')
  const submit = async () => {
    if (busy) return
    setError(''); setFeedback('')
    const address = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) { setError('Enter a valid email address.'); return }
    if (mode === 'create' && (!name.trim() || password.length < 8)) { setError('Enter your name and a password with at least 8 characters.'); return }
    if (mode === 'signIn' && !password) { setError('Enter your password.'); return }
    setBusy(true)
    try {
      const auth = database().auth
      if (mode === 'reset') {
        const { error } = await auth.resetPasswordForEmail(address, { redirectTo: `${site}/auth/reset-password` })
        if (error) throw error
        setFeedback('Check your email for a password reset link.')
        return
      }
      const result = mode === 'create'
        ? await auth.signUp({ email: address, password, options: { data: { name: name.trim(), role: 'customer' }, emailRedirectTo: `${site}/auth/callback` } })
        : await auth.signInWithPassword({ email: address, password })
      if (result.error) throw result.error
      if (result.data.session) {
        const user = result.data.user
        const displayName = user?.user_metadata?.name
        if (user && typeof displayName === 'string' && displayName.trim()) {
          const { data: profile } = await database().from('profiles').select('id').eq('id', user.id).maybeSingle()
          if (!profile) await database().from('profiles').upsert({
            id: user.id, name: displayName.trim(), email: user.email, role: 'customer',
          }, { onConflict: 'id', ignoreDuplicates: true })
        }
        onSuccess(result.data.session)
      } else {
        setMode('signIn')
        setPassword('')
        setFeedback('Check your email to confirm your account, then sign in here.')
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Couldn’t connect to your account. Try again.')
    } finally { setBusy(false) }
  }

  return <Sheet title={mode === 'create' ? 'Create your Markeetee account' : mode === 'reset' ? 'Reset password' : 'Sign in to Markeetee'}
    onClose={() => { if (!busy) onClose() }}>
    {mode === 'create' && <Field label="Name" value={name} onChangeText={setName} maxLength={80} editable={!busy} />}
    <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" editable={!busy} />
    {mode !== 'reset' && <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry
      autoComplete={mode === 'create' ? 'new-password' : 'current-password'} editable={!busy} />}
    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    {!!feedback && <Text accessibilityLiveRegion="polite" style={s.body}>{feedback}</Text>}
    <Button label={busy ? 'Please wait…' : mode === 'create' ? 'Create account' : mode === 'reset' ? 'Send reset link' : 'Sign in'}
      disabled={busy} onPress={() => void submit()} />
    <View style={s.row}>
      <Button label={mode === 'signIn' ? 'Create account' : 'Back to sign in'} secondary disabled={busy} onPress={() => {
        setError(''); setFeedback(''); setPassword(''); setMode(mode === 'signIn' ? 'create' : 'signIn')
      }} />
      {mode === 'signIn' && <Button label="Forgot password?" secondary disabled={busy} onPress={() => {
        setError(''); setFeedback(''); setMode('reset')
      }} />}
    </View>
  </Sheet>
}

export type ReviewDraft = { rating: number; title: string; body: string; media: ImagePicker.ImagePickerAsset[] }

export function ReviewSheet({ existing, draft, onClose, onSave }: {
  existing?: Review; draft?: ReviewDraft; onClose: () => void; onSave: (rating: number, title: string, body: string, media: ImagePicker.ImagePickerAsset[]) => Promise<void>
}) {
  const [rating, setRating] = useState(draft?.rating ?? existing?.rating ?? 0)
  const [title, setTitle] = useState(draft?.title ?? existing?.title ?? '')
  const [body, setBody] = useState(draft?.body ?? existing?.body ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [media, setMedia] = useState(draft?.media ?? [])
  const [picking, setPicking] = useState(false)
  const remaining = REVIEW_MEDIA_COUNT - (existing?.images?.length ?? 0) - media.length

  async function pickMedia() {
    setPicking(true)
    setError('')
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images', 'videos'],
        allowsMultipleSelection: true,
        selectionLimit: remaining,
      })
      if (result.canceled) return
      const files = result.assets.slice(0, remaining)
      if (files.some(file => !Object.hasOwn(reviewMediaExtensions, file.mimeType ?? '') || (file.fileSize ?? 0) > REVIEW_MEDIA_LIMIT)) {
        throw new Error('Choose a supported photo or video up to 20 MB per file.')
      }
      setMedia(current => [...current, ...files])
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Couldn’t choose media.')
    } finally {
      setPicking(false)
    }
  }

  return <Sheet title={existing ? 'Edit my review' : 'Write a review'} onClose={() => { if (!busy) onClose() }}>
    <Text style={s.body}>Select a rating</Text>
    <View style={s.row}>{[1, 2, 3, 4, 5].map(value =>
      <Chip key={value} icon="star" label={String(value)} selected={value === rating} disabled={busy} onPress={() => setRating(value)} />)}</View>
    <Field label="Title (optional)" value={title} onChangeText={setTitle} maxLength={100} editable={!busy} />
    <Field label="Your review" value={body} onChangeText={setBody} maxLength={2000} multiline numberOfLines={4}
      style={{ minHeight: 120, textAlignVertical: 'top' }} editable={!busy} />
    {remaining > 0 && <Button label="Add photos or videos" icon="image" disabled={busy || picking} onPress={() => void pickMedia()} />}
    {media.map((file, index) => <Chip key={`${file.uri}-${index}`} label={`Remove ${file.fileName ?? `attachment ${index + 1}`}`} icon="x"
      disabled={busy || picking} onPress={() => setMedia(current => current.filter((_, i) => i !== index))} />)}
    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    <Button label={busy ? 'Submitting…' : existing ? 'Update review' : 'Submit review'} disabled={busy || picking || !rating || !body.trim()}
      onPress={() => {
        setError(''); setBusy(true)
        void onSave(rating, title.trim(), body.trim(), media).catch(error => {
          setBusy(false); setError(error instanceof Error ? error.message : 'Couldn’t submit your review. Try again.')
        })
      }} />
  </Sheet>
}
