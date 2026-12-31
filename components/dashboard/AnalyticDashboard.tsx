'use client'
import { useTranslator } from '@/lib/useLocale'
import { Block, Metrics } from '@/components/ui/Skeletons'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

interface Props {
  businessId: string
  overview?: boolean
}

interface DayCount {
  date: string
  count: number
}

interface Stats {
  contacts: number[]
  ratings: number[]
  // Views
  totalViews: number
  weekViews: number
  prevWeekViews: number
  viewsByDay: DayCount[]
  // Reviews
  totalReviews: number
  avgRating: number
  weekReviews: number
  // Clicks
  waClicks: number
  phoneClicks: number
  websiteClicks: number
  dirClicks: number
  // Saves
  savedCount: number
}
export default function AnalyticsDashboard({ businessId, overview }: Props) {
  const ui = useTranslator()

  const supabase = createClient()
  const [days, range] = useState(30)
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      const now = new Date()
      const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString()
      const twoWeeksAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000).toISOString()
      const rangeStart = new Date(now.getTime() - (days - 1) * 86400000).toISOString().slice(0, 10) + 'T00:00:00Z'

      const [viewsAll, viewsWeek, viewsPrevWeek, viewsDaily, reviewsAll, reviewsWeek, clicks, saved] =
        await Promise.all([
          // Total views
          supabase
            .from('business_views')
            .select('id', { count: 'exact', head: true })
            .eq('business_id', businessId),
          // This week's views
          supabase
            .from('business_views')
            .select('id', { count: 'exact', head: true })
            .eq('business_id', businessId)
            .gte('viewed_at', oneWeekAgo),
          // Last week's views (for trend)
          supabase
            .from('business_views')
            .select('id', { count: 'exact', head: true })
            .eq('business_id', businessId)
            .gte('viewed_at', twoWeeksAgo)
            .lt('viewed_at', oneWeekAgo),
          // Daily views for chart (last 30 days)
          supabase
            .from('business_views')
            .select('viewed_at')
            .eq('business_id', businessId)
            .gte('viewed_at', rangeStart)
            .order('viewed_at', { ascending: true }),
          // Reviews
          supabase.from('reviews').select('rating').eq('business_id', businessId),
          // This week's reviews
          supabase
            .from('reviews')
            .select('id', { count: 'exact', head: true })
            .eq('business_id', businessId)
            .gte('created_at', oneWeekAgo),
          // Click breakdown
          supabase
            .from('business_clicks')
            .select('click_type,clicked_at')
            .eq('business_id', businessId)
            .gte('clicked_at', rangeStart),
          // Saves
          supabase
            .from('saved_businesses')
            .select('id', { count: 'exact', head: true })
            .eq('business_id', businessId),
        ])

      // Build daily view counts — fill in zeros for missing days
      const dailyMap: Record<string, number> = {}
      for (let i = days - 1; i >= 0; i--) {
        const d = new Date(now)
        d.setUTCDate(d.getUTCDate() - i)
        dailyMap[d.toISOString().slice(0, 10)] = 0
      }
      ;(viewsDaily.data ?? []).forEach((v: { viewed_at: string }) => {
        const day = v.viewed_at.slice(0, 10)
        if (dailyMap[day] !== undefined) dailyMap[day]++
      })
      const viewsByDay: DayCount[] = Object.entries(dailyMap)
        .map(([date, count]) => ({ date, count }))
        .sort((a, b) => a.date.localeCompare(b.date))

      // Click type counts
      const clickData = clicks.data ?? []
      const countClicks = (type: string) =>
        clickData.filter((c: { click_type: string }) => c.click_type === type).length

      // Reviews
      const reviews = reviewsAll.data ?? []
      const avg = reviews.length
        ? reviews.reduce((s: number, r: { rating: number }) => s + r.rating, 0) / reviews.length
        : 0

      if (cancelled) return
      setStats({
        totalViews: viewsAll.count ?? 0,
        weekViews: viewsWeek.count ?? 0,
        prevWeekViews: viewsPrevWeek.count ?? 0,
        viewsByDay,
        contacts: viewsByDay.map(
          (d) => clickData.filter((c: { clicked_at: string }) => c.clicked_at.startsWith(d.date)).length,
        ),
        ratings: [5, 4, 3, 2, 1].map((n) => reviews.filter((r: { rating: number }) => r.rating === n).length),
        totalReviews: reviews.length,
        avgRating: avg,
        weekReviews: reviewsWeek.count ?? 0,
        waClicks: countClicks('whatsapp'),
        phoneClicks: countClicks('phone') + countClicks('call'),
        websiteClicks: countClicks('website'),
        dirClicks: countClicks('directions'),
        savedCount: saved.count ?? 0,
      })
      setLoading(false)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [businessId, days])

  if (loading)
    return (
      <div role="status" aria-label={ui("Loading analytics")} className="space-y-5">
        <Metrics />
        <div className="skeleton-card hidden lg:block p-6">
          <Block className="h-64" />
        </div>
      </div>
    )

  if (!stats) return null
  if (overview) {
    const peak = Math.max(1, ...stats.viewsByDay.map((day) => day.count))
    return (
      <>
        <div className="metrics grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            ['Profile views', stats.totalViews],
            ['Calls', stats.phoneClicks],
            ['Directions', stats.dirClicks],
            ['Saves', stats.savedCount],
          ].map(([label, value]) => (
            <div className="bg-white p-5" key={label}>
              <p className="font-bold">{value}</p>
              <p>{ui(label)}</p>
            </div>
          ))}
        </div>
        <section className="bg-white p-6 hidden lg:block">
          <h2>{ui("Profile views")}</h2>
          <p>{ui("Last 30 days")}</p>
          <svg
            viewBox="0 0 620 200"
            className="mt-6 w-full max-h-72"
            role="img"
            aria-label={'Daily profile views, peak ' + Math.max(0, ...stats.viewsByDay.map((day) => day.count))}
          >
            {[0, 1, 2, 3, 4].map((i) => (
              <path key={i} stroke="#cbdad4" d={'M20 ' + (10 + i * 45) + 'h580'} />
            ))}
            <polyline
              fill="none"
              stroke="#099f79"
              strokeWidth="4"
              points={stats.viewsByDay
                .map((d, i) => [20 + i * 20, 190 - (d.count / peak) * 180].join(','))
                .join(' ')}
            />
            {stats.viewsByDay.map((day, i) => (
              <circle key={day.date} cx={20 + i * 20} cy={190 - (day.count / peak) * 180} r="4" fill="#099f79">
                <title>
                  {day.date} · {day.count} {ui("views")}
                </title>
              </circle>
            ))}
          </svg>
          <div className="flex justify-between text-sm">
            {stats.viewsByDay
              .filter((_, i) => i % 7 === 0)
              .map((day) => (
                <span key={day.date}>{day.date.slice(5)}</span>
              ))}
          </div>
        </section>
      </>
    )
  }

  const views = stats.viewsByDay.map((d) => d.count)
  const peak = Math.max(1, ...views, ...stats.contacts)
  const counts = [stats.phoneClicks, stats.waClicks, stats.dirClicks, stats.websiteClicks]
  const sum = counts.reduce((a, b) => a + b, 0)
  const colors = ['#096451', '#099f79', '#69c8a6', '#b6e0cf']
  const stops = counts.map((n, i) => {
    const start = counts.slice(0, i).reduce((a, b) => a + b, 0)
    return colors[i] + ' ' + (100 * start) / sum + '% ' + (100 * (start + n)) / sum + '%'
  })
  const busiest = views.indexOf(Math.max(1, ...views))
  return (
    <div className="space-y-6">
      <select
        aria-label={ui("Date range")}
        className="block ml-auto px-6 py-3 bg-white rounded-full"
        value={days}
        onChange={(e) => range(Number(e.target.value))}
      >
        {[7, 30, 90].map((n) => (
          <option key={n} value={n}>
            {ui("Last")} {n} {ui("days")}
          </option>
        ))}
      </select>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        {['Profile views', 'Phone calls', 'WhatsApp chats', 'Directions'].map((title, i) => (
          <div key={title} className="bg-white p-6">
            {ui(title)}
            <strong className="block mt-3 text-4xl">{[views.reduce((a, b) => a + b, 0), ...counts][i]}</strong>
          </div>
        ))}
      </div>
      <div className="grid lg:grid-cols-[2fr_1fr] gap-6">
        <section className="bg-white p-6">
          <h2>{ui("Views and contacts")}</h2>
          <p className="text-center my-6">
            <span className="text-emerald-700">{ui("● Profile views")}</span>　{ui("● Contact clicks")}
          </p>
          <svg
            role="img"
            aria-label={ui("Daily profile views and contact clicks")}
            viewBox="0 0 600 270"
            className="w-full"
          >
            {[0, 1, 2, 3, 4].map((i) => (
              <g key={i}>
                <path stroke="#cbdad4" d={'M44 ' + (10 + i * 55) + 'h540'} />
                <text x="0" y={15 + i * 55} fontSize="13">
                  {(peak * (4 - i)) / 4}
                </text>
              </g>
            ))}
            {[views, stats.contacts].map((series, j) => (
              <g key={j} fill={j ? '#18392f' : '#099f79'}>
                <polyline
                  fill="none"
                  stroke={j ? '#18392f' : '#099f79'}
                  strokeWidth="4"
                  points={series
                    .map((v, i) => [44 + (i * 540) / (days - 1), 230 - (v * 220) / peak].join(','))
                    .join(' ')}
                />
                {series.map((v, i) => (
                  <circle key={i} cx={44 + (i * 540) / (days - 1)} cy={230 - (v * 220) / peak} r="4">
                    <title>
                      {stats.viewsByDay[i].date} · {v}
                    </title>
                  </circle>
                ))}
              </g>
            ))}
            {[0, 1, 2, 3, 4].map((i) => (
              <text key={i} x={44 + i * 132} y="256" textAnchor="middle" fontSize="13">
                {stats.viewsByDay[Math.round((i * (days - 1)) / 4)].date.slice(5)}
              </text>
            ))}
          </svg>
        </section>
        <section className="bg-white p-6">
          <h2>{ui("Contact methods")}</h2>
          <div className="my-6 flex flex-wrap gap-3">
            {counts.map((v, i) => (
              <span key={i}>
                <b style={{ color: colors[i] }}>●</b> {['Phone', 'WhatsApp', 'Directions', 'Website'][i]} {v}
              </span>
            ))}
          </div>
          <div
            className="mx-auto size-48 rounded-full grid place-items-center"
            style={{ background: sum ? 'conic-gradient(' + stops.join(',') + ')' : '#dce8e2' }}
          >
            <strong className="grid place-items-center rounded-full bg-white size-24">{sum}</strong>
          </div>
        </section>
      </div>
      {busiest >= 0 && (
        <section className="bg-[#d6eee5] p-8">
          <h2>{ui("Your busiest day was")} {stats.viewsByDay[busiest].date}</h2>
          {views[busiest]} {ui("profile views")}
        </section>
      )}
      <section className="bg-white p-6 grid md:grid-cols-[1fr_2fr] gap-5">
        <div>
          <h2>{ui("Review summary")}</h2>
          <strong className="block my-4 text-5xl text-emerald-800">{stats.avgRating.toFixed(1)}</strong>
          {stats.totalReviews} {ui("reviews ·")} {stats.weekReviews} {ui("new this week ·")} {stats.savedCount} {ui("saves")}
        </div>
        <div>
          {stats.ratings.map((v, i) => (
            <div key={i} className="flex items-center gap-5 my-2">
              {5 - i}
              <div className="bg-[#d5e2db] flex-1 rounded-full">
                <div
                  className="h-3 rounded-full bg-[#099f79]"
                  style={{ width: (100 * v) / Math.max(stats.totalReviews, 1) + '%' }}
                />
              </div>
              {v}
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
