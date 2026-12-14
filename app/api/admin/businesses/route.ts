import { authErrorResponse, createAdminClient, requireAdminAccess } from '@/lib/adminAuth'
import { normalizePhone, smsStatus } from '@/lib/businessPhone'

export async function GET(request: Request) {
  try {
    const user = await requireAdminAccess()
    const db = createAdminClient()
    if (!user.isSuperAdmin) {
      const { data } = await db.from('profiles').select('admin_permissions').eq('id', user.id).single()
      if (!Array.isArray(data?.admin_permissions) || !data.admin_permissions.includes('manage_businesses')) {
        throw new Error('FORBIDDEN')
      }
    }
    const after = new URL(request.url).searchParams.get('after')
    let query = db.from('businesses').select(`
      id,name,phone,category,city,state,country,cover_image,rating,review_count,
      verified,premium,featured,plan,slug,created_at,owner_id,profiles(name,email)
    `).order('id').limit(200)
    if (after) query = query.gt('id', after)
    const { data, error } = await query
    if (error) throw error
    const rows = data.map(row => ({ ...row, phone: normalizePhone(row.phone, row.country) }))
    const phones = rows.flatMap(row => row.phone ? [row.phone] : [])
    const preferences = phones.length
      ? await db.from('business_sms_preferences').select('phone,business_id,consented_at,opted_out_at').in('phone', phones)
      : { data: [], error: null }
    const byPhone = new Map(preferences.data?.map(p => [p.phone, p]))
    return Response.json(rows.map(row => ({
      ...row, sms: preferences.error ? 'Unavailable' : smsStatus(row.id, byPhone.get(row.phone))
    })), { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) {
    return authErrorResponse(error)
  }
}
