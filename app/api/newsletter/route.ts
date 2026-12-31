import { createClient } from '@supabase/supabase-js'
import { getClientIp, rateLimit, rateLimitResponse } from '@/lib/rateLimit'

export async function POST(request: Request) {
  const limit = rateLimit({key: 'newsletter:' + getClientIp(request), limit: 5, windowMs: 3600000})
  if (!limit.success) return rateLimitResponse(limit.resetAt)
  const body = await request.json().catch(() => null)
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return Response.json({ok:false}, {status:400})
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return Response.json({ok:false}, {status:503})
  const {error} = await createClient(url,key).from('newsletter_signups')
    .upsert({email, locale:body.locale === 'fr' ? 'fr' : 'en'}, {onConflict:'email',ignoreDuplicates:true})
  return Response.json({ok:!error}, {status:error ? 503 : 200})
}
