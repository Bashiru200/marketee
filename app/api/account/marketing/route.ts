import { randomBytes } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { isSubscribedToEmailType } from '@/lib/emailPreferences'

async function preferences(request: Request, subscribed?: boolean) {
  const token = request.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1]
  if (!token) return Response.json({ error: 'Sign in to manage email preferences.' }, { status: 401 })

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return Response.json({ error: 'Email preferences are unavailable.' }, { status: 503 })

  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: { user }, error } = await db.auth.getUser(token)
  const email = user?.email?.trim().toLowerCase()
  if (error || !user || !email || !user.email_confirmed_at) {
    return Response.json({ error: 'Sign in with a verified email address.' }, { status: 401 })
  }

  if (subscribed !== undefined) {
    const { error: updateError } = await db.rpc('set_customer_marketing_preference', {
      account_email: email,
      account_id: user.id,
      marketing_enabled: subscribed,
      unsubscribe_token: randomBytes(24).toString('hex'),
    })
    if (updateError) return Response.json({ error: 'Couldn’t save email preferences.' }, { status: 503 })
  }

  const { data, error: readError } = await db.from('email_preferences')
    .select('unsubscribed_all,unsubscribed_from').eq('email', email).maybeSingle()
  if (readError) return Response.json({ error: 'Couldn’t load email preferences.' }, { status: 503 })
  return Response.json({
    subscribed: isSubscribedToEmailType(data, 'marketing'),
    allDisabled: data?.unsubscribed_all === true,
  }, { headers: { 'Cache-Control': 'private, no-store' } })
}

export async function GET(request: Request) {
  return preferences(request)
}

export async function PATCH(request: Request) {
  const body: unknown = await request.json().catch(() => null)
  if (!body || typeof body !== 'object' || !('subscribed' in body) || typeof body.subscribed !== 'boolean') {
    return Response.json({ error: 'Choose whether to receive marketing email.' }, { status: 400 })
  }
  return preferences(request, body.subscribed)
}
