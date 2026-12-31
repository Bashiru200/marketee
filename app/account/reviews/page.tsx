'use client'
import { useTranslator } from '@/lib/useLocale'
import Loading from '@/app/account/reviews/loading'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Star, MessageSquare } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth'

export const dynamic = 'force-dynamic'

interface MyReview {
  id: string; rating: number; title: string | null; body: string | null
  helpful:number; created_at: string
  businesses: { id: string; name: string; cover_image: string | null } | null
}

export default function MyReviewsPage() {
  const ui = useTranslator()

  const router   = useRouter()
  const supabase = createClient()
  const { user, isLoggedIn, loading: authLoading } = useAuth()
  const [stars,setStars]=useState(0)
  const [reviews, setReviews] = useState<MyReview[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (authLoading) return
    if (!isLoggedIn) { router.replace('/auth/login'); return }
    if (!user) return
    supabase.from('reviews')
      .select('id, rating, title, body, helpful, created_at, businesses(id,name,cover_image)')
      .eq('user_id', user!.id)
      .order('created_at', { ascending: false })
      .then(({ data }: { data: MyReview[] | null }) => { setReviews(data ?? []); setLoading(false) })
  }, [authLoading, isLoggedIn, user])

  if (authLoading || loading) return <Loading />

  return (
    <div className="paper reviews">
      <div className="flex items-center gap-3 mb-8">
        <MessageSquare size={22} style={{ color:'#1D9E75' }} />
        <h1 className="text-2xl font-bold text-gray-900">{ui("Your reviews")}</h1>
        <span className="text-sm text-gray-400 ml-1">({reviews.length})</span>
      </div>

      {reviews.length === 0 ? (
        <div className="text-center py-20">
          <MessageSquare size={40} className="mx-auto mb-4 text-gray-200" />
          <h2 className="font-semibold text-gray-700 mb-2">{ui("No reviews yet")}</h2>
          <p className="text-sm text-gray-400 mb-6">{ui("Visit a business listing to leave your first review")}</p>
          <Link href="/search" className="inline-block text-sm font-semibold text-white px-5 py-2.5 rounded-xl" style={{ background:'#1D9E75' }}>
            {ui("Find businesses to review")}
          </Link>
        </div>
      ) : (
        <div>
          <div className="chips">{[0,5,4,3,2,1].map(n=><button key={n} aria-pressed={stars===n} onClick={()=>setStars(n)}>{n?n+' ★':ui('All')}</button>)}</div>
          <aside className="bg-white p-6 mb-5 lg:float-right lg:w-[24%]"><h2>{ui("Your impact")}</h2><strong className="block text-5xl text-emerald-800 my-4">{reviews.reduce((v,r)=>v+(r.helpful||0),0)}</strong> {ui("helpful votes")}<hr className="my-5"/><b className="text-3xl">{(reviews.reduce((v,r)=>v+r.rating,0)/reviews.length).toFixed(1)}</b> {ui("average rating")}<Link className="block mt-6 text-emerald-700" href="/search">{ui("Write a review →")}</Link></aside>
          <div className="space-y-5 lg:w-[73%]">
          {stars>0&&!reviews.some(r=>r.rating===stars)&&<p>{ui("No reviews with this rating.")}</p>}
          {reviews.filter(r=>!stars||stars===r.rating).map(r => (
            <div key={r.id} className="bg-white rounded-2xl border border-gray-100 p-5">
              <div className="flex items-start gap-4">
                {r.businesses?.cover_image ? (
                  <img src={r.businesses.cover_image} alt={r.businesses.name}
                    className="w-16 h-16 md:size-44 object-cover flex-shrink-0" />
                ) : (
                  <div className="w-16 h-16 md:size-44 flex-shrink-0 flex items-center justify-center text-xl" style={{ background:'#E1F5EE' }}>🏪</div>
                )}
                <div className="flex-1 min-w-0">
                  <Link href={`/businesses/${r.businesses?.id}`}
                    className="font-semibold text-sm text-gray-900 hover:text-green-700 transition-colors">
                    {r.businesses?.name ?? ui('Unknown business')}
                  </Link>
                  <div className="flex items-center gap-1 my-1">
                    {[1,2,3,4,5].map(i => (
                      <Star key={i} size={12} className={i <= r.rating ? 'text-emerald-600 fill-current' : 'text-gray-200'} />
                    ))}
                    <span className="text-xs text-gray-400 ml-1">
                      {new Date(r.created_at).toLocaleDateString(ui.formatLocale, { month:'short', day:'numeric', year:'numeric' })}
                    </span>
                  </div>
                  {r.title && <p className="text-sm font-medium text-gray-800 mb-1">{r.title}</p>}
                  <p className="text-sm text-gray-600 leading-relaxed">{r.body}</p>
                </div>
              </div>
            </div>
          ))}
        </div></div>
      )}
    </div>
  )
}