'use client'
import { useTranslator } from '@/lib/useLocale'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Building2, CheckCircle2, XCircle, Loader2, Eye, MessageSquare, Search, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useAuditLog } from '@/lib/useAuditLog'
import Link from 'next/link'

interface Claim {
  id: string
  status: 'pending' | 'approved' | 'rejected'
  message: string | null
  phone_verified: boolean
  verification_channel: 'sms' | 'email' | null
  created_at: string
  reviewed_at: string | null
  businesses: {
    id: string
    name: string
    city: string | null
    cover_image: string | null
    owner_id: string | null
  } | null
  profiles: { name: string | null; email: string | null; avatar_url: string | null } | null
}

const STATUS_STYLES = {
  pending: { label: 'Pending', color: '#D97706', bg: '#FEF3C7' },
  approved: { label: 'Approved', color: '#1D9E75', bg: '#E1F5EE' },
  rejected: { label: 'Rejected', color: '#EF4444', bg: '#FEE2E2' },
}

export default function BusinessClaimsManager({ initialQuery = '' }: { initialQuery?: string }) {
  const ui = useTranslator()

  const supabase = useMemo(() => createClient(), [])
  const { log } = useAuditLog()

  const [claims, setClaims] = useState<Claim[]>([])
  const [loading, setLoading] = useState(true)
  const [updating, setUpdating] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending')
  const [query, setQuery] = useState(initialQuery)
  const [expanded, setExpanded] = useState<string | null>(null)

  const [note, setNote] = useState('')
  function showToast(msg: string) {
    setToast(msg)
    setTimeout(() => setToast(null), 3000)
  }

  const loadClaims = useCallback(async () => {
    setLoading(true)
    const { data } = await supabase
      .from('business_claims')
      .select(
        `
        id, status, message, phone_verified, verification_channel, created_at, reviewed_at,
        businesses(id, name, city, cover_image, owner_id),
        profiles(name, email, avatar_url)
      `,
      )
      .order('created_at', { ascending: false })
    setClaims((data ?? []) as Claim[])
    setLoading(false)
  }, [supabase])

  useEffect(() => {
    let cancelled = false
    queueMicrotask(() => {
      if (!cancelled) void loadClaims()
    })
    return () => {
      cancelled = true
    }
  }, [loadClaims])

  async function handleDecision(claim: Claim, decision: 'approved' | 'rejected') {
    setUpdating(claim.id + decision)

    const { error } = await supabase
      .from('business_claims')
      .update({
        status: decision,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', claim.id)

    if (error) {
      showToast(`Error: ${error.message}`)
      setUpdating(null)
      return
    }

    // If approved, link the business to the user
    if (decision === 'approved' && claim.businesses && claim.profiles) {
      // Get user's profile id from email
      const { data: profile } = await supabase
        .from('profiles')
        .select('id')
        .eq('email', claim.profiles.email ?? '')
        .single()

      if (profile) {
        await supabase.from('businesses').update({ owner_id: profile.id }).eq('id', claim.businesses.id)

        await supabase
          .from('profiles')
          .update({ role: 'owner', business_id: claim.businesses.id })
          .eq('id', profile.id)
      }
    }

    setClaims((cs) =>
      cs.map((c) => (c.id === claim.id ? { ...c, status: decision, reviewed_at: new Date().toISOString() } : c)),
    )

    await log({
      action: decision === 'approved' ? 'verify_business' : 'unverify_business',
      entityType: 'business',
      entityId: claim.businesses?.id,
      entityName: claim.businesses?.name,
      details: { claim_id: claim.id, claimant: claim.profiles?.email ?? '', decision },
    })

    showToast(
      decision === 'approved'
        ? `✓ Claim approved — ${claim.businesses?.name} linked to ${claim.profiles?.email}`
        : `Claim rejected`,
    )
    setUpdating(null)
  }

  const pendingCount = claims.filter((c) => c.status === 'pending').length
  const filtered = claims.filter((c) => {
    const mf = filter === 'all' ? true : c.status === filter
    const mq =
      !query ||
      (c.businesses?.name ?? '').toLowerCase().includes(query.toLowerCase()) ||
      (c.profiles?.email ?? '').toLowerCase().includes(query.toLowerCase())
    return mf && mq
  })

  const activeClaim = filtered.find((c) => c.id === expanded) || filtered[0]
  if (loading)
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="bg-white rounded-2xl border border-gray-100 p-5">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 skeleton rounded-xl" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-48 skeleton rounded" />
                <div className="h-3 w-64 skeleton rounded" />
              </div>
            </div>
          </div>
        ))}
      </div>
    )

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-gray-900 text-white text-sm font-medium px-4 py-3 rounded-xl shadow-lg">
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-gray-900">{ui("Business approvals")}</h3>
          <p className="text-sm text-gray-400 mt-0.5">
            {pendingCount > 0 ? (
              <span className="text-amber-600 font-medium">{pendingCount} {ui("pending review")}</span>
            ) : (
              'No pending claims'
            )}
            {' · '}
            {claims.length} {ui("total")}
          </p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex items-center gap-2 flex-1 bg-white border border-gray-200 rounded-xl px-3 py-2">
          <Search size={14} className="text-gray-400 flex-shrink-0" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={ui("Search by business name or claimant email")}
            className="flex-1 text-sm outline-none bg-transparent text-gray-800 placeholder-gray-400"
          />
          {query && (
            <button onClick={() => setQuery('')}>
              <X size={13} className="text-gray-400" />
            </button>
          )}
        </div>
        <div className="flex gap-1 bg-white border border-gray-200 rounded-xl p-1">
          {(['all', 'pending', 'approved', 'rejected'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors"
              style={filter === f ? { background: '#085041', color: 'white' } : { color: '#6B7280' }}
            >
              {ui(f)}
              {f === 'pending' && pendingCount > 0 && (
                <span className="ml-1.5 bg-amber-500 text-white text-[10px] px-1.5 py-0.5 rounded-full">
                  {pendingCount}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Claims list */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 text-center py-16">
          <Building2 size={32} className="mx-auto mb-3 text-gray-200" />
          <p className="text-sm text-gray-400">{ui("No claims found")}</p>
        </div>
      ) : (
        <div className="grid gap-6 items-start lg:grid-cols-[39fr_61fr] workshop">
          <div className="space-y-4">
            {filtered.map((c) => (
              <button
                key={c.id}
                aria-pressed={c.id === activeClaim.id}
                className="flex items-center gap-4 text-left w-full bg-white aria-pressed:bg-[#d6eee5]"
                onClick={() => {
                  setExpanded(c.id)
                  setNote('')
                  if(window.innerWidth<1024)requestAnimationFrame(()=>document.getElementById('claim-detail')?.scrollIntoView())
                }}
              >
                {c.businesses?.cover_image ? (
                  <img className="size-27 object-cover" src={c.businesses.cover_image} alt="" />
                ) : (
                  <span className="size-27 bg-[#edf4f0]" />
                )}
                <span>
                  <strong>{c.businesses?.name}</strong>
                  <small className="block my-2">{c.profiles?.name}</small>
                  <small>{ui("Submitted")} {new Date(c.created_at).toLocaleDateString()}</small>
                </span>
              </button>
            ))}
          </div>
          {[activeClaim].map((c) => (
            <article id="claim-detail" key={c.id} className="bg-white">
              {c.businesses?.cover_image && (
                <img src={c.businesses.cover_image} alt="" className="w-full h-58 object-cover" />
              )}
              <div className="p-7 space-y-5">
                <h2>{c.businesses?.name}</h2>
                <p>
                  {c.businesses?.city} · {c.profiles?.name} · {c.profiles?.email}
                </p>
                <hr />
                <strong>{ui("Verification checklist")}</strong>
                <p>
                  {c.phone_verified ? '✓' : '○'} {ui("Contact verified")} {c.verification_channel}
                </p>
                <p>{c.businesses?.owner_id ? ui('Already linked to an owner') : ui('No linked owner')}</p>
                <p>{c.message}</p>
                {c.status === 'pending' && (
                  <>
                    <label>
                      {ui("Note to owner for information request")}
                      <textarea
                        value={expanded === c.id ? note : ''}
                        onChange={(e) => {
                          setExpanded(c.id)
                          setNote(e.target.value)
                        }}
                      />
                    </label>
                    <div className="flex flex-wrap items-center gap-5">
                      <button
                        className="rounded-full bg-[#099f79] text-white px-8 py-4"
                        disabled={!!updating}
                        onClick={() => handleDecision(c, 'approved')}
                      >
                        {ui("Approve")}
                      </button>
                      {c.profiles?.email && (
                        <a
                          href={
                            'mailto:' +
                            encodeURIComponent(c.profiles.email) +
                            '?subject=Business%20claim&body=' +
                            encodeURIComponent(expanded === c.id ? note : '')
                          }
                        >
                          {ui("Request info")}
                        </a>
                      )}
                      <button
                        disabled={!!updating}
                        className="text-red-700"
                        onClick={() => handleDecision(c, 'rejected')}
                      >
                        {ui("Reject")}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
