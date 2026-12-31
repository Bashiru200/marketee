import { useRef, useState } from 'react'
import { Alert, Text, View } from 'react-native'
import * as Location from 'expo-location'
import { database } from './client'
import { categories, type Point } from './catalog'
import { externalUrl } from './BusinessDetails'
import { Field, Sheet } from './CustomerAccount'
import { Button, Chip, Feedback, s } from './ui'

const initial = { name: '', description: '', address: '', city: '', state: '', phone: '', website: '' }
const labels = {
  name: 'Business name', description: 'Description', address: 'Street address (optional)', city: 'City',
  state: 'State abbreviation', phone: 'Business phone (optional)', website: 'Website (optional)',
}
const maxLengths = { name: 100, description: 2000, address: 180, city: 80, state: 2, phone: 40, website: 500 }

export function ListBusiness({ onClose, onSaved, onView, onTerms, onPrivacy }: {
  onClose: () => void; onSaved: () => void; onView: (id: string) => void; onTerms: () => void; onPrivacy: () => void
}) {
  const [values, setValues] = useState(initial)
  const [category, setCategory] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [point, setPoint] = useState<Point>()
  const [busy, setBusy] = useState(false)
  const [locating, setLocating] = useState(false)
  const [result, setResult] = useState<{ listing_id: string; listing_status: string }>()
  const [error, setError] = useState('')
  const submitting = useRef(false)

  function close() {
    if (busy || locating) return
    if (result || (!category && !Object.values(values).some(Boolean))) return onClose()
    Alert.alert('Discard this listing?', 'The details you entered will be lost.', [
      { text: 'Keep editing', style: 'cancel' }, { text: 'Discard', style: 'destructive', onPress: onClose },
    ])
  }

  async function locate() {
    setLocating(true)
    setError('')
    try {
      const permission = await Location.requestForegroundPermissionsAsync()
      if (!permission.granted) throw new Error()
      const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High })
      setPoint({ latitude: coords.latitude, longitude: coords.longitude })
    } catch {
      setError('Couldn’t get your location. You can still submit the street address.')
    } finally {
      setLocating(false)
    }
  }

  async function submit() {
    if (submitting.current) return
    const { name, description, city, state, address, phone, website } = values
    if (name.trim().length < 2 || city.trim().length < 2 || description.trim().length < 10 || !category || !/^[A-Za-z]{2}$/.test(state.trim())) {
      setError('Enter a business name, category, description, city, and two-letter state abbreviation.')
      return
    }
    const url = externalUrl(website)
    if (website.trim() && !url) { setError('Enter a valid business website.'); return }
    if (!agreed) { setError('Confirm the listing declaration before submitting.'); return }
    submitting.current = true
    setBusy(true)
    setError('')
    try {
      const { data, error } = await database().rpc('create_customer_business', {
        listing_name: name.trim(), listing_category: category, listing_description: description.trim(),
        listing_address: address.trim() || null, listing_city: city.trim(), listing_state: state.trim().toUpperCase(),
        listing_phone: phone.trim() || null, listing_website: url,
        listing_lat: point?.latitude ?? null, listing_lng: point?.longitude ?? null,
      }).single<{ listing_id: string; listing_status: string }>()
      if (error || !data) throw error ?? new Error()
      setResult(data)
      onSaved()
    } catch {
      setError('Couldn’t submit the listing. Check your connection and try again.')
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }

  return <Sheet title="List your business free" onClose={close}>
    {result ? <Feedback icon="check-circle" title="Listing submitted"
      body={result.listing_status === 'active' ? 'Your listing is live.' : `Listing status: ${result.listing_status || 'awaiting confirmation'}`}>
      {result.listing_status === 'active' && <Button label="View listing" onPress={() => onView(result.listing_id)} />}
      <Button label="Done" secondary onPress={onClose} />
    </Feedback> : <>
      <Field label={labels.name} value={values.name} onChangeText={name => setValues(current => ({ ...current, name }))} maxLength={maxLengths.name} editable={!busy} />
      <Text style={s.body}>Category</Text>
      <View style={s.row}>{categories.map(item =>
        <Chip key={item.id} label={item.label} selected={item.id === category} disabled={busy} onPress={() => setCategory(item.id)} />)}</View>
      {(['description', 'address', 'city', 'state', 'phone', 'website'] as const).map(key =>
        <Field key={key} label={labels[key]} value={values[key]} maxLength={maxLengths[key]} editable={!busy && !locating}
          multiline={key === 'description'} autoCapitalize={key === 'state' ? 'characters' : key === 'website' ? 'none' : 'sentences'}
          keyboardType={key === 'phone' ? 'phone-pad' : key === 'website' ? 'url' : 'default'}
          onChangeText={value => {
            if (key === 'address' || key === 'city' || key === 'state') setPoint(undefined)
            setValues(current => ({ ...current, [key]: value }))
          }} />)}
      <Button label={locating ? 'Finding location…' : point ? 'Remove current location pin' : 'Use my location for the map pin'}
        secondary icon="map-pin" disabled={busy || locating} onPress={() => point ? setPoint(undefined) : void locate()} />
      <Text style={s.small}>Set a pin from your current location only when you’re at the business.</Text>
      <View style={s.row}><Button label="Terms of service" secondary onPress={onTerms} /><Button label="Privacy policy" secondary onPress={onPrivacy} /></View>
      <Chip label="I’m authorized to list this business and agree to the terms" selected={agreed}
        icon={agreed ? 'check-square' : 'square'} disabled={busy} onPress={() => setAgreed(value => !value)} />
      {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
      <Button label={busy ? 'Submitting…' : 'Submit listing'} disabled={busy || locating} onPress={() => void submit()} />
    </>}
  </Sheet>
}
