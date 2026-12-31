import { useCallback, useEffect, useRef, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { AppState } from 'react-native'
import { client, database } from './client'
import { columns, type Business } from './catalog'

export type Saved = { id: string; business_id: string; created_at: string; businesses: Business | null }
export type Review = {
  id: string; business_id: string; user_id: string; rating: number; title: string | null; body: string;
  created_at: string; images?: string[] | null; profiles?: { name: string | null } | null; businesses?: { name: string } | null;
}
export type Profile = { name: string | null; city: string | null; avatar_url: string | null }
export type Owned = { id: string; name: string; verified: boolean; plan: string | null; plan_expires_at: string | null; plan_status: string | null }

export function useSession() {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(!client)
  useEffect(() => {
    if (!client) return
    const auth = client.auth
    const { data } = auth.onAuthStateChange((_event, value) => {
      setSession(value)
      setReady(true)
    })
    const refresh = (state: typeof AppState.currentState) => {
      if (state === 'active') void auth.startAutoRefresh()
      else void auth.stopAutoRefresh()
    }
    refresh(AppState.currentState)
    const listener = AppState.addEventListener('change', refresh)
    return () => { data.subscription.unsubscribe(); listener.remove(); void auth.stopAutoRefresh() }
  }, [])
  return { session, ready }
}

type Account = { saved: Saved[]; profile: Profile | null; reviews: Review[]; owned: Owned[] }
const empty: Account = { saved: [], profile: null, reviews: [], owned: [] }

export function useAccount(userId?: string) {
  const [snapshot, setSnapshot] = useState<{ userId?: string; data: Account }>({ data: empty })
  const [state, setState] = useState<{ userId?: string; loading: boolean; error: boolean }>({ loading: false, error: false })
  const activeUser = useRef(userId)
  const request = useRef(0)
  const revision = useRef(0)
  activeUser.current = userId

  const reload = useCallback(async () => {
    if (!userId) return
    const current = ++request.current
    const initialRevision = revision.current
    setState({ userId, loading: true, error: false })
    try {
      const db = database()
      const [saved, profile, reviews, owned] = await Promise.all([
        db.from('saved_businesses').select(`id,business_id,created_at,businesses(${columns})`).eq('user_id', userId).order('created_at', { ascending: false }),
        db.from('profiles').select('name,city,avatar_url').eq('id', userId).maybeSingle(),
        db.from('reviews').select('id,business_id,user_id,rating,title,body,created_at,images,businesses(name)').eq('user_id', userId).order('created_at', { ascending: false }),
        db.from('businesses').select('id,name,verified,plan,plan_expires_at,plan_status').eq('owner_id', userId).order('name'),
      ])
      if (saved.error || profile.error || reviews.error || owned.error) throw new Error('Could not load account.')
      if (activeUser.current !== userId || current !== request.current) return
      setSnapshot(previous => ({
        userId,
        data: {
          saved: previous.userId === userId && initialRevision !== revision.current ? previous.data.saved : saved.data as unknown as Saved[],
          profile: profile.data,
          reviews: reviews.data as unknown as Review[],
          owned: owned.data,
        },
      }))
      setState({ userId, loading: false, error: false })
    } catch {
      if (activeUser.current === userId && current === request.current) setState({ userId, loading: false, error: true })
    }
  }, [userId])

  useEffect(() => {
    if (userId) void reload()
    else {
      setSnapshot({ data: empty })
      setState({ loading: false, error: false })
    }
  }, [userId, reload])

  const updateSaved = (userId: string, id: string, value?: Saved) => {
    if (activeUser.current && activeUser.current !== userId) return
    revision.current += 1
    setSnapshot(previous => {
      const data = previous.userId === userId ? previous.data : empty
      const saved = data.saved.filter(item => item.business_id !== id)
      return { userId, data: { ...data, saved: value ? [value, ...saved] : saved } }
    })
  }

  return {
    ...(snapshot.userId === userId ? snapshot.data : empty),
    loading: Boolean(userId && (state.userId !== userId || state.loading)),
    error: state.userId === userId && state.error,
    reload,
    updateSaved,
  }
}

export async function saveBusiness(userId: string, id: string) {
  const table = database().from('saved_businesses')
  const { data, error } = await table.select(`id,business_id,created_at,businesses(${columns})`)
    .eq('user_id', userId).eq('business_id', id).limit(1).maybeSingle()
  if (error) throw error
  if (data) return data as unknown as Saved
  const inserted = await table.insert({ user_id: userId, business_id: id })
    .select(`id,business_id,created_at,businesses(${columns})`).single()
  if (inserted.error?.code === '23505') {
    const existing = await table.select(`id,business_id,created_at,businesses(${columns})`)
      .eq('user_id', userId).eq('business_id', id).limit(1).single()
    if (existing.error) throw existing.error
    return existing.data as unknown as Saved
  }
  if (inserted.error) throw inserted.error
  return inserted.data as unknown as Saved
}

export async function removeBusiness(userId: string, id: string) {
  const table = database().from('saved_businesses')
  const { data, error } = await table.delete().eq('user_id', userId).eq('business_id', id).select('id')
  if (error) throw error
  if (!data.length) {
    const remaining = await table.select('id').eq('user_id', userId).eq('business_id', id).limit(1).maybeSingle()
    if (remaining.error || remaining.data) throw new Error('Could not remove the saved business.')
  }
}

export function planLabel(business: Owned) {
  const expired = business.plan_expires_at && Date.parse(business.plan_expires_at) <= Date.now()
  if (expired || business.plan_status === 'canceled') return 'Free'
  switch (business.plan) {
    case 'starter': return 'Free'
    case 'growth': return 'Premium'
    case 'pro_store': return 'Storefront'
    default: return undefined
  }
}
