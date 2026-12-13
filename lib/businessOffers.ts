import type { SupabaseClient } from '@supabase/supabase-js'

export interface BusinessOffer {
  id: string
  title: string
  description: string | null
  discount_pct: number | null
  code: string | null
  ends_at: string | null
}

export async function getCurrentBusinessOffers(supabase: SupabaseClient, businessId: string): Promise<BusinessOffer[]> {
  const now = new Date().toISOString()
  const { data } = await supabase.from('promotions')
    .select('id,title,description,discount_pct,code,ends_at')
    .eq('business_id', businessId)
    .eq('active', true)
    .or(`starts_at.is.null,starts_at.lte.${now}`)
    .or(`ends_at.is.null,ends_at.gt.${now}`)
    .order('created_at', { ascending: false })
  return data ?? []
}
