import { useEffect, useState } from 'react'
import { Switch, Text, View } from 'react-native'
import { Button, s, theme } from './ui'
import { site } from './CustomerAccount'

type Preference = { subscribed: boolean; allDisabled: boolean }

async function request(token: string, signal?: AbortSignal, subscribed?: boolean): Promise<Preference> {
  const response = await fetch(`${site}/api/account/marketing`, {
    method: subscribed === undefined ? 'GET' : 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: subscribed === undefined ? undefined : JSON.stringify({ subscribed }),
    signal,
  })
  if (!response.ok) throw new Error('Email preferences are unavailable.')
  return response.json()
}

export function MarketingPreference({ token }: { token: string }) {
  const [preference, setPreference] = useState<Preference>()
  const [retry, setRetry] = useState(0)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    setFailed(false)
    void request(token, controller.signal).then(value => {
      if (!controller.signal.aborted) setPreference(value)
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true)
    })
    return () => controller.abort()
  }, [token, retry])

  async function save(subscribed: boolean) {
    if (busy) return
    setBusy(true)
    setMessage('')
    try {
      const confirmed = await request(token, undefined, subscribed)
      setPreference(confirmed)
      setMessage(confirmed.allDisabled ? 'All optional emails are currently disabled.' : 'Marketing preference saved.')
    } catch {
      setMessage('Couldn’t save your choice. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return <View style={s.stack}>
    <View style={s.spread}>
      <Text style={s.body}>Marketing emails</Text>
      {preference && <Switch accessibilityLabel="Marketing emails" value={preference.subscribed} disabled={busy || preference.allDisabled}
        trackColor={{ true: theme.brand }} onValueChange={value => void save(value)} />}
    </View>
    <Text style={s.small}>Account emails, such as password resets, are sent separately.</Text>
    {failed ? <Button label="Retry loading email preferences" secondary onPress={() => setRetry(value => value + 1)} />
      : !preference && <Text style={s.small}>Loading email preference…</Text>}
    {preference?.allDisabled && <Text style={s.small}>All optional emails are currently disabled.</Text>}
    {!!message && <Text accessibilityLiveRegion="polite" style={s.small}>{message}</Text>}
  </View>
}
