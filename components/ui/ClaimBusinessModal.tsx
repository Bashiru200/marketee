'use client'
import { useTranslator } from '@/lib/useLocale'
import { useState } from 'react'
import {
  X, Building2, CheckCircle2, Loader2,
  Shield, Phone, AlertCircle, RefreshCw, ArrowRight
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth'
import Link from 'next/link'

type Stage = 'form' | 'otp' | 'done'

interface Props {
  businessId:   string
  businessName: string
  businessPhone?: string | null
  businessEmail?: string | null
  onClose:      () => void
}

const inputCls = "w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 placeholder-gray-400 outline-none focus:ring-2 focus:border-transparent transition-all"

async function requestClaimCode(method: 'POST' | 'PATCH', payload: object) {
  try {
    const response = await fetch('/api/claim-otp', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const data = await response.json()
    return { ok: response.ok, error: data.error as string | undefined, destination: data.destination as string | undefined }
  } catch {
    return { ok: false, error: 'Couldn’t reach the verification service. Please try again.' }
  }
}

function ClaimBackdrop({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background:'rgba(0,0,0,0.55)', backdropFilter:'blur(4px)' }}
      onClick={onClose}>
      <div className="claim-panel bg-white w-full max-w-md max-h-[90dvh] overflow-y-auto"
        onClick={e => e.stopPropagation()}>
        {children}
      </div>
    </div>
  )
}

function ClaimModalHeader({ title, subtitle, onClose }: { title: string; subtitle?: string; onClose: () => void }) {
  const ui = useTranslator()

  return (
    <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background:'#E1F5EE' }}>
          <Shield size={18} style={{ color:'#085041' }} />
        </div>
        <div>
          <h3 className="font-bold text-gray-900">{ui(title)}</h3>
          {subtitle && <p className="text-xs text-gray-400">{ui(subtitle)}</p>}
        </div>
      </div>
      <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
        <X size={16} />
      </button>
    </div>
  )
}

export default function ClaimBusinessModal({
  businessId, businessName, businessPhone, businessEmail, onClose,
}: Props) {
  const ui = useTranslator()

  const supabase = createClient()
  const { user, profile, isLoggedIn, isOwner } = useAuth()

  const [stage,       setStage]       = useState<Stage>('form')
  const [message,     setMessage]     = useState('')
  const [declared,    setDeclared]    = useState(false)
  const [loading,     setLoading]     = useState(false)
  const [error,       setError]       = useState('')
  const [destination, setDestination] = useState('')
  const [channel, setChannel] = useState<'sms' | 'email'>(businessPhone ? 'sms' : 'email')

  // OTP stage
  const [otp,          setOtp]          = useState('')
  const [otpLoading,   setOtpLoading]   = useState(false)
  const [otpError,     setOtpError]     = useState('')
  const [resending,    setResending]    = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)

  // ── Stage 1: Submit claim + request OTP ───────────────────────────────
  async function handleSubmitClaim(e: React.FormEvent) {
    e.preventDefault()
    if (!declared) { setError('Please confirm the declaration before proceeding.'); return }
    setLoading(true); setError('')

    // Check for existing claim
    const { data: existing } = await supabase
      .from('business_claims')
      .select('id, status')
      .eq('business_id', businessId)
      .eq('user_id', user!.id)
      .single()

    if (existing) {
      const msgs: Record<string, string> = {
        pending:  'You already have a pending claim for this business.',
        approved: 'Your claim has already been approved.',
        rejected: 'Your previous claim was rejected. Contact support for help.',
      }
      setError(msgs[existing.status] ?? 'A claim already exists.')
      setLoading(false)
      return
    }

    const result = await requestClaimCode('POST', { businessId, channel })

    if (!result.ok) {
      setError(result.error ?? 'Failed to send verification code.')
      setLoading(false)
      return
    }

    setDestination(result.destination ?? '')
    setLoading(false)
    setStage('otp')
    startResendCooldown()
  }

  // ── Stage 2: Verify OTP ────────────────────────────────────────────────
  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault()
    if (otp.length !== 6) { setOtpError('Enter the 6-digit code.'); return }
    setOtpLoading(true); setOtpError('')

    const result = await requestClaimCode('PATCH', { businessId, otp })

    if (!result.ok) {
      setOtpError(result.error ?? 'Incorrect code.')
      setOtpLoading(false)
      return
    }

    // OTP verified — now insert the actual claim
    const { error: insertError } = await supabase
      .from('business_claims')
      .insert({
        business_id:  businessId,
        user_id:      user!.id,
        message:      message.trim() || null,
        status:       'pending',
      })

    if (insertError) {
      setOtpError(insertError.message)
      setOtpLoading(false)
      return
    }

    setOtpLoading(false)
    setStage('done')
  }

  // ── Resend OTP with cooldown ───────────────────────────────────────────
  function startResendCooldown() {
    setResendCooldown(60)
    const interval = setInterval(() => {
      setResendCooldown(c => {
        if (c <= 1) { clearInterval(interval); return 0 }
        return c - 1
      })
    }, 1000)
  }

  async function handleResend() {
    if (resendCooldown > 0) return
    setResending(true); setOtpError('')

    const result = await requestClaimCode('POST', { businessId, channel })
    setResending(false)
    if (result.ok) {
      setDestination(result.destination ?? '')
      startResendCooldown()
      setOtp('')
    } else {
      setOtpError(result.error ?? 'Failed to resend code.')
    }
  }

  // ── Not logged in ─────────────────────────────────────────────────────
  if (!isLoggedIn) return (
    <ClaimBackdrop onClose={onClose}>
      <div className="p-8 text-center">
        <Building2 size={36} className="mx-auto mb-4" style={{ color:'#1D9E75' }} />
        <h3 className="text-lg font-bold text-gray-900 mb-2">{ui("Claim this business in about 2 minutes")}</h3>
        <p className="text-sm text-gray-500 mb-6">
          {ui("Create a free owner account, verify using the listed phone or email, and start managing how customers discover your business.")}
        </p>
        <Link href={`/auth/signup?role=owner&claimBusinessId=${businessId}`}
          className="flex items-center justify-center gap-2 text-sm font-semibold text-white py-2.5 rounded-xl mb-2"
          style={{ background:'#1D9E75' }} onClick={onClose}>
          {ui("Create owner account")} <ArrowRight size={14} />
        </Link>
        <Link href={{ pathname: '/auth/login', query: { next: `/businesses/${businessId}?claim=1` } }}
          className="block text-sm font-medium text-gray-600 py-2 hover:text-green-700 transition-colors"
          onClick={onClose}>
          {ui("Sign in")}
        </Link>
      </div>
    </ClaimBackdrop>
  )

  // ── Already an owner ─────────────────────────────────────────────────
  if (isOwner && profile?.business_id) return (
    <ClaimBackdrop onClose={onClose}>
      <div className="p-8 text-center">
        <Building2 size={36} className="mx-auto mb-4" style={{ color:'#1D9E75' }} />
        <h3 className="text-lg font-bold text-gray-900 mb-2">{ui("Already a business owner")}</h3>
        <p className="text-sm text-gray-500 mb-6">
          {ui("Your account is already linked to a business. Contact support if you own multiple businesses.")}
        </p>
        <button onClick={onClose} className="text-sm font-medium text-gray-500 hover:text-gray-700">{ui("Close")}</button>
      </div>
    </ClaimBackdrop>
  )

  // ── Stage: done ───────────────────────────────────────────────────────
  if (stage === 'done') return (
    <ClaimBackdrop onClose={onClose}>
      <div className="p-8 text-center">
        <div className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-4" style={{ background:'#E1F5EE' }}>
          <CheckCircle2 size={26} style={{ color:'#0F6E56' }} />
        </div>
        <h3 className="text-xl font-bold text-gray-900 mb-2">{ui("Claim submitted!")}</h3>
        <p className="text-sm text-gray-500 mb-1 leading-relaxed">
          {ui("Your contact verification was successful. We'll review your claim for")}
        </p>
        <p className="text-sm font-semibold text-gray-900 mb-4">{businessName}</p>
        <p className="text-xs text-gray-400 mb-6 leading-relaxed">
          {ui("You'll receive an email once your claim is approved. This usually takes 1–2 business days.")}
        </p>
        <button onClick={onClose}
          className="text-sm font-semibold text-white px-6 py-2.5 rounded-xl"
          style={{ background:'#1D9E75' }}>
          {ui("Done")}
        </button>
      </div>
    </ClaimBackdrop>
  )

  // ── Stage: otp ────────────────────────────────────────────────────────
  if (stage === 'otp') return (
    <ClaimBackdrop onClose={onClose}>
      <ClaimModalHeader
        title={channel === 'email' ? ui('Email verification') : ui('SMS verification')}
        subtitle="Step 2 of 2"
        onClose={onClose}
      />
      <div className="p-6">
        {/* Instructions */}
        <div className="flex items-start gap-3 p-4 rounded-xl mb-5" style={{ background:'#f0faf6' }}>
          <Phone size={16} style={{ color:'#085041' }} className="flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-gray-900 mb-1">
              {ui("Check the business")} {channel === 'email' ? 'inbox' : 'phone'}
            </p>
            <p className="text-xs text-gray-600 leading-relaxed">
              {ui("We sent a 6-digit code to")} <strong>{destination}</strong>{ui(". No payment is required to claim. You can upgrade later when you want more promotional tools.")}
            </p>
          </div>
        </div>

        {otpError && (
          <div className="flex items-center gap-2 px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-100 mb-4">
            <AlertCircle size={14} className="flex-shrink-0" />
            {otpError}
          </div>
        )}

        <form onSubmit={handleVerifyOtp} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">
              {ui("6-digit verification code")}
            </label>
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              value={otp}
              onChange={e => { setOtp(e.target.value.replace(/\D/g, '')); setOtpError('') }}
              placeholder={ui("Enter code")}
              className={`${inputCls} text-center text-2xl font-bold tracking-widest`}
              autoFocus
            />
          </div>

          <button type="submit" disabled={otpLoading || otp.length !== 6}
            className="w-full flex items-center justify-center gap-2 py-2.5 text-white rounded-xl text-sm font-semibold disabled:opacity-60"
            style={{ background:'#1D9E75' }}>
            {otpLoading ? <><Loader2 size={14} className="animate-spin" /> {ui("Verifying…")}</> : ui('Verify & submit claim')}
          </button>

          {/* Resend */}
          <div className="text-center">
            <button
              type="button"
              onClick={handleResend}
              disabled={resendCooldown > 0 || resending}
              className="text-xs font-medium transition-colors disabled:opacity-50"
              style={{ color: resendCooldown > 0 ? '#9CA3AF' : '#1D9E75' }}
            >
              {resending ? (
                <span className="flex items-center gap-1 justify-center">
                  <RefreshCw size={11} className="animate-spin" /> {ui("Sending…")}
                </span>
              ) : resendCooldown > 0 ? (
                `Resend code in ${resendCooldown}s`
              ) : (
                'Did not receive it? Resend code'
              )}
            </button>
          </div>

          <button type="button" onClick={() => { setStage('form'); setOtp(''); setOtpError('') }}
            className="w-full text-xs text-gray-400 hover:text-gray-600 transition-colors">
            {ui("← Back to claim form")}
          </button>
        </form>
      </div>
    </ClaimBackdrop>
  )

  // ── Stage: form (default) ─────────────────────────────────────────────
  return (
    <ClaimBackdrop onClose={onClose}>
      <ClaimModalHeader
        title={`Verify that you own ${businessName}`}
        subtitle="Step 1 of 2 — free owner verification"
        onClose={onClose}
      />
      <progress className="w-full accent-emerald-700" value={1} max={2}/>
      <div className="claim-grid p-6">
        <div className="mb-5 rounded-xl border border-green-100 bg-green-50 p-4">
          <p className="text-sm font-bold text-green-950">{ui("Claiming is free.")}</p>
          <p className="mt-1 text-xs leading-relaxed text-green-800">
            {ui("Once approved, you can update photos, hours, contact details, products, and customer-facing information from your dashboard.")}
          </p>
        </div>
        <div className="mb-5 grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-green-100 bg-green-50 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-green-800">{ui("Step 1")}</p>
            <p className="mt-1 text-xs text-green-900">{ui("Confirm you represent this business.")}</p>
          </div>
          <div className="rounded-xl border border-gray-100 bg-gray-50 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-gray-500">{ui("Step 2")}</p>
            <p className="mt-1 text-xs text-gray-600">{ui("Enter the code sent to the listed contact.")}</p>
          </div>
        </div>

        {/* Security notice */}
        <div className="flex items-start gap-3 p-4 rounded-xl mb-5" style={{ background:'#FEF3C7' }}>
          <Shield size={15} style={{ color:'#D97706' }} className="flex-shrink-0 mt-0.5" />
          <p className="text-xs text-amber-800 leading-relaxed">
            {ui("We'll send a verification code to a contact listed for this business. If you can't access the listed contacts, contact support for manual review.")}
          </p>
        </div>

        {error && (
          <div className="flex items-center gap-2 px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-100 mb-4">
            <AlertCircle size={14} className="flex-shrink-0" />
            {ui(error)}
          </div>
        )}

        <form onSubmit={handleSubmitClaim} className="space-y-4">
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-gray-900">{ui("How would you like to verify?")}</legend>
            <div className="flex gap-4 text-sm text-gray-700">
              {businessPhone && <label><input type="radio" name="claim-channel" checked={channel === 'sms'} onChange={() => setChannel('sms')} /> SMS</label>}
              {businessEmail && <label><input type="radio" name="claim-channel" checked={channel === 'email'} onChange={() => setChannel('email')} /> {ui("Email")}</label>}
              {!businessPhone && !businessEmail && <p>{ui("No verification contact is listed.")}</p>}
            </div>
          </fieldset>
          <div>
            <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1.5">
              {ui("Your role or connection")} <span className="font-normal normal-case">{ui("(optional)")}</span>
            </label>
            <textarea
              value={message}
              onChange={e => setMessage(e.target.value)}
              placeholder={ui("e.g. Owner, manager, or authorised team member.")}
              rows={3}
              className={`${inputCls} resize-none`}
            />
          </div>

          {/* Legal declaration */}
          <label className="flex items-start gap-3 p-4 rounded-xl border-2 cursor-pointer transition-colors"
            style={declared
              ? { borderColor:'#1D9E75', background:'#f0faf6' }
              : { borderColor:'#E5E7EB' }
            }>
            <input
              type="checkbox"
              checked={declared}
              onChange={e => { setDeclared(e.target.checked); setError('') }}
              className="mt-0.5 flex-shrink-0 accent-green-600"
            />
            <p className="text-xs text-gray-700 leading-relaxed">
              <span className="font-semibold">{ui("I declare")}</span> {ui("that I am the legal owner or an authorised representative of")} <strong>{businessName}</strong>{ui(", and that the information I provide is accurate. I understand that submitting a false claim may result in my account being banned.")}
            </p>
          </label>

          <button
            type="submit"
            disabled={loading || !declared || (!businessPhone && !businessEmail)}
            className="w-full flex items-center justify-center gap-2 py-2.5 text-white rounded-xl text-sm font-semibold disabled:opacity-50"
            style={{ background:'#1D9E75' }}
          >
            {loading
              ? <><Loader2 size={14} className="animate-spin" /> {ui("Sending verification code…")}</>
              : <><Phone size={14} /> {ui("Send verification code")}</>
            }
          </button>

          <p className="text-xs text-gray-400 text-center leading-relaxed">
            {ui("A 6-digit code will be sent to the contact you select. You must enter it to complete your claim. No payment is required.")}
          </p>
        </form>
      </div>
    </ClaimBackdrop>
  )
}
