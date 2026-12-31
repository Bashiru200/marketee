import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { ActivityIndicator, AppState, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import { client } from './client'

const fields = [
  { key: 'name', label: 'Business name' },
  { key: 'description', label: 'Description' },
  { key: 'phone', label: 'Phone' },
  { key: 'website', label: 'Website' },
  { key: 'hours_open', label: 'Hours' },
] as const

const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const columns = 'id,name,description,phone,website,hours_open,days_open'
type Listing = {
  id: string
  name: string
  description: string | null
  phone: string | null
  website: string | null
  hours_open: string | null
  days_open: string[] | null
}

function Button({ label, onPress, disabled = false }: { label: string; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.button, disabled && styles.disabled]}>
    <Text style={styles.buttonText}>{label}</Text>
  </Pressable>
}

function OwnerApp() {
  const [session, setSession] = useState<Session | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!client) return
    const auth = client.auth
    const { data: { subscription } } = auth.onAuthStateChange((_event, nextSession) => setSession(nextSession))
    const updateRefresh = (state: typeof AppState.currentState) => {
      if (state === 'active') void auth.startAutoRefresh()
      else void auth.stopAutoRefresh()
    }
    updateRefresh(AppState.currentState)
    const listener = AppState.addEventListener('change', updateRefresh)
    return () => {
      listener.remove()
      subscription.unsubscribe()
      void auth.stopAutoRefresh()
    }
  }, [])

  async function signIn() {
    if (!client) return
    setError('')
    setBusy(true)
    const { error } = await client.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    if (error) setError(error.message)
    else setPassword('')
  }

  async function signOut() {
    if (!client) return
    setError('')
    setBusy(true)
    const { error } = await client.auth.signOut({ scope: 'local' })
    setBusy(false)
    if (error) setError(error.message)
  }

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Marketee Business</Text>
      {!client ? <Text>Set the Supabase URL and public key to connect your account.</Text>
        : session ? <>
            <Button label="Sign out" onPress={signOut} disabled={busy} />
            <Listings key={session.user.id} ownerId={session.user.id} />
          </>
        : <>
            <Text style={styles.heading}>Sign in to manage your listings</Text>
            <TextInput accessibilityLabel="Email" placeholder="Email" style={styles.input}
              keyboardType="email-address" autoCapitalize="none" autoComplete="email"
              value={email} onChangeText={setEmail} />
            <TextInput accessibilityLabel="Password" placeholder="Password" style={styles.input}
              autoComplete="current-password" secureTextEntry value={password} onChangeText={setPassword} />
            <Button label={busy ? 'Signing in…' : 'Sign in'} onPress={signIn} disabled={busy || !email.trim() || !password} />
          </>}
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    </ScrollView>
  )
}

function Listings({ ownerId }: { ownerId: string }) {
  const [listings, setListings] = useState<Listing[]>([])
  const [draft, setDraft] = useState<Listing | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  useEffect(() => {
    if (!client) return
    let active = true
    void client.from('businesses').select(columns).eq('owner_id', ownerId).order('name').then(({ data, error }) => {
      if (!active) return
      setListings(data ?? [])
      setError(error ? 'Could not load your listings.' : '')
      setLoading(false)
    })
    return () => { active = false }
  }, [ownerId, refresh])

  async function save() {
    if (!client || !draft || !draft.name.trim()) return
    setError('')
    setSaving(true)
    const { data, error } = await client.from('businesses').update({
      name: draft.name.trim(),
      description: draft.description?.trim() || null,
      phone: draft.phone?.trim() || null,
      website: draft.website?.trim() || null,
      hours_open: draft.hours_open?.trim() || null,
      days_open: draft.days_open?.length ? draft.days_open : null,
    }).eq('id', draft.id).eq('owner_id', ownerId).select(columns).single()
    setSaving(false)
    if (error || !data) {
      setError('Could not save your changes. Try again.')
      return
    }
    setListings(current => current.map(listing => listing.id === data.id ? data : listing))
    setDraft(null)
    setStatus('Listing saved.')
  }

  if (loading) return <ActivityIndicator accessibilityLabel="Loading your listings" />

  if (draft) return (
    <>
      <Button label="Back to listings" disabled={saving} onPress={() => { setDraft(null); setError('') }} />
      <Text style={styles.heading}>Edit listing</Text>
      {fields.map(({ key, label }) => <View key={key} style={styles.field}>
        <Text style={styles.label}>{label}</Text>
        <TextInput accessibilityLabel={label} style={styles.input} value={draft[key] ?? ''}
          multiline={key === 'description'} editable={!saving}
          onChangeText={value => setDraft(current => current ? { ...current, [key]: value } : current)} />
      </View>)}
      <Text style={styles.label}>Open days</Text>
      <View style={styles.days}>
        {days.map(day => {
          const selected = draft.days_open?.includes(day) ?? false
          return <Pressable key={day} accessibilityRole="checkbox" accessibilityLabel={day}
            accessibilityState={{ checked: selected, disabled: saving }} disabled={saving}
            style={[styles.day, selected && styles.button]} onPress={() => {
              const current = draft.days_open ?? []
              setDraft({ ...draft, days_open: selected ? current.filter(value => value !== day) : [...current, day] })
            }}>
            <Text style={selected ? styles.buttonText : styles.label}>{day}</Text>
          </Pressable>
        })}
      </View>
      <Button label={saving ? 'Saving…' : 'Save listing'} disabled={saving || !draft.name.trim()} onPress={save} />
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    </>
  )

  return (
    <>
      <Text style={styles.heading}>Your listings</Text>
      {!!status && <Text accessibilityLiveRegion="polite">{status}</Text>}
      {error ? <>
        <Text accessibilityRole="alert" style={styles.error}>{error}</Text>
        <Button label="Try again" onPress={() => { setLoading(true); setRefresh(value => value + 1) }} />
      </> : listings.length === 0 ? <Text>No listings are linked to this account.</Text>
        : listings.map(listing => <Button key={listing.id} label={listing.name} onPress={() => {
          setStatus('')
          setDraft(listing)
        }} />)}
    </>
  )
}

export default function App() {
  return <SafeAreaProvider><SafeAreaView style={styles.screen}><OwnerApp /></SafeAreaView></SafeAreaProvider>
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f2f5f2' },
  content: { padding: 24, gap: 16 },
  title: { fontSize: 32, fontWeight: '800', color: '#142e25' },
  heading: { fontSize: 21, fontWeight: '700', color: '#142e25' },
  field: { gap: 6 },
  label: { color: '#142e25', fontWeight: '600' },
  input: { backgroundColor: '#fff', borderColor: '#a6b3a9', borderWidth: 1, borderRadius: 12, padding: 14, fontSize: 16 },
  button: { alignItems: 'center', backgroundColor: '#185840', borderRadius: 12, padding: 14 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  disabled: { opacity: 0.5 },
  error: { color: '#912b24' },
  days: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  day: { backgroundColor: '#fff', padding: 14, borderRadius: 12 },
})
