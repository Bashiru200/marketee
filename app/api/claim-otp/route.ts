// app/api/claim-otp/route.ts
// Sends and verifies a code using the contact details on an unclaimed listing.

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import twilio from 'twilio'
import { randomInt } from 'node:crypto'
import { Resend } from 'resend'
import { claimVerificationEmail } from '@/lib/emailTemplates'
import { createClient as createServerClient } from '@/lib/supabase/server'
import { getClientIp, LIMITS, rateLimitResponse } from '@/lib/rateLimit'

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

function getTwilio() {
  return twilio(
    process.env.TWILIO_ACCOUNT_SID!,
    process.env.TWILIO_AUTH_TOKEN!
  )
}

// ── POST /api/claim-otp — send OTP via SMS ────────────────────────────────
export async function POST(req: NextRequest) {
  const supabase = getSupabase()

  try {
    const userClient = await createServerClient()
    const {
      data: { user },
    } = await userClient.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Sign in required' }, { status: 401 })
    }

    const ipLimit = LIMITS.auth(getClientIp(req))
    if (!ipLimit.success) return rateLimitResponse(ipLimit.resetAt)

    const userLimit = LIMITS.claimOtp(user.id)
    if (!userLimit.success) return rateLimitResponse(userLimit.resetAt)

    const { businessId, channel = 'sms' } = await req.json()
    const userId = user.id

    if (!businessId || !['sms', 'email'].includes(channel)) {
      return NextResponse.json({ error: 'Missing fields' }, { status: 400 })
    }

    const { data: biz } = await supabase
      .from('businesses')
      .select('phone, email, name')
      .eq('id', businessId)
      .is('owner_id', null)
      .single()

    const email = biz?.email?.trim()
    const destination = channel === 'email'
      ? (email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null)
      : (biz?.phone ? normalisePhone(biz.phone) : null)

    if (!biz || !destination) {
      return NextResponse.json({ error: 'This verification method is unavailable for this listing.' }, { status: 422 })
    }

    const otp = String(randomInt(100000, 1000000))
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString()

    // Store OTP (upsert — one active OTP per business/user pair)
    const { error: upsertErr } = await supabase
      .from('claim_otps')
      .upsert({
        business_id: businessId,
        user_id:     userId,
        otp_code:    otp,
        channel,
        expires_at:  expiresAt,
        verified:    false,
        attempts:    0,
      }, { onConflict: 'business_id,user_id' })

    if (upsertErr) {
      console.error('[claim-otp/upsert]', upsertErr)
      return NextResponse.json({ error: 'Failed to create verification. Try again.' }, { status: 500 })
    }

    if (channel === 'email') {
      const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
        from: process.env.EMAIL_FROM!,
        to: destination,
        ...claimVerificationEmail(biz.name, otp),
      })
      if (error) throw new Error('Email delivery failed')
    } else {
      await getTwilio().messages.create({
        to: destination,
        from: process.env.TWILIO_PHONE_NUMBER!,
        body: `Your Markeetee business claim code for "${biz.name}" is: ${otp}\n\nThis code expires in 10 minutes.`,
      })
    }

    return NextResponse.json({
      ok: true,
      destination: channel === 'email' ? destination.replace(/^(.).*@/, '$1***@') : maskPhone(destination),
    })
  } catch (err) {
    console.error('[claim-otp/send]', err)
    const twilioError = err as { code?: number; status?: number }

    // Twilio-specific error handling
    if (twilioError.code === 21211) {
      return NextResponse.json(
        { error: 'The phone number on this listing is not a valid mobile number.' },
        { status: 422 }
      )
    }
    if (twilioError.code === 21608) {
      return NextResponse.json(
        { error: 'This phone number cannot receive SMS messages.' },
        { status: 422 }
      )
    }
    if (twilioError.status === 401) {
      console.error('Twilio auth failed — check TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN')
      return NextResponse.json({ error: 'SMS service unavailable. Try again later.' }, { status: 503 })
    }

    return NextResponse.json({ error: 'Failed to send the verification code. Try again.' }, { status: 500 })
  }
}

// ── PATCH /api/claim-otp — verify the OTP ────────────────────────────────
export async function PATCH(req: NextRequest) {
  const supabase = getSupabase()

  try {
    const userClient = await createServerClient()
    const {
      data: { user },
    } = await userClient.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Sign in required' }, { status: 401 })
    }

    const limit = LIMITS.claimOtpVerify(user.id)
    if (!limit.success) return rateLimitResponse(limit.resetAt)

    const { businessId, otp } = await req.json()
    const userId = user.id

    if (!businessId || typeof otp !== 'string' || !/^\d{6}$/.test(otp)) {
      return NextResponse.json({ error: 'Missing fields' }, { status: 400 })
    }

    const { data: record, error } = await supabase
      .from('claim_otps')
      .select('otp_code, expires_at, verified, attempts')
      .eq('business_id', businessId)
      .eq('user_id',     userId)
      .single()

    if (error || !record) {
      return NextResponse.json(
        { error: 'No verification code found. Please request a new one.' },
        { status: 404 }
      )
    }

    if (new Date(record.expires_at) <= new Date()) {
      return NextResponse.json({ error: 'Code has expired. Please request a new one.' }, { status: 410 })
    }

    const matches = safeCompare(record.otp_code, otp)
    if (record.verified && matches) return NextResponse.json({ ok: true, verified: true })

    const attempts = record.attempts ?? 0
    if (attempts >= 5) {
      return NextResponse.json({ error: 'Too many incorrect attempts. Please request a new code.' }, { status: 429 })
    }

    const { data: updated } = await supabase.from('claim_otps')
      .update({ attempts: attempts + 1, verified: matches })
      .eq('business_id', businessId)
      .eq('user_id', userId)
      .eq('otp_code', record.otp_code)
      .eq('expires_at', record.expires_at)
      .eq('attempts', attempts)
      .eq('verified', false)
      .select('business_id')
      .maybeSingle()

    if (!updated) {
      return NextResponse.json({ error: 'The verification changed. Try again.' }, { status: 409 })
    }

    if (!matches) {
      return NextResponse.json({ error: `Incorrect code. Attempts remaining: ${4 - attempts}.` }, { status: 422 })
    }

    return NextResponse.json({ ok: true, verified: true })
  } catch (err) {
    console.error('[claim-otp/verify]', err)
    return NextResponse.json({ error: 'Verification failed. Try again.' }, { status: 500 })
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────

/**
 * Normalise a phone number to E.164 format for Twilio.
 * Assumes US numbers if no country code present.
 */
function normalisePhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '')
  if (raw.trim().startsWith('+')) return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : null
  if (digits.length === 10) return `+1${digits}`          // US number
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`
  return null
}

/**
 * Mask a phone number for display: +17135551234 → +1 (713) ***-1234
 */
function maskPhone(e164: string): string {
  const digits = e164.replace(/\D/g, '')
  if (digits.length === 11 && digits.startsWith('1')) {
    const area = digits.slice(1, 4)
    const last4 = digits.slice(-4)
    return `+1 (${area}) ***-${last4}`
  }
  // International: show country code + last 4
  const last4 = digits.slice(-4)
  return `${e164.slice(0, e164.length - 7)}***-${last4}`
}

/**
 * Constant-time string comparison to prevent timing attacks on OTP verification.
 */
function safeCompare(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let result = 0
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return result === 0
}
