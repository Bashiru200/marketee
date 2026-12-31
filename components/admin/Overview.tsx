'use client'
import { useTranslator } from '@/lib/useLocale'
import { useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

type Listing = {created_at:string; category:string|null}
type Claim = {id:string;created_at:string;businesses:{name:string;category:string|null}|null;profiles:{name:string|null}|null}
type Props = {
  businesses: Listing[]
  analytics:boolean
  moderate:boolean
  review:(name:string)=>void
  listings:()=>void
  flagged:()=>void
}
const colors = ['#096451','#099f79','#68c8a9','#b5e0d0','#193b30','#729287']
const format = (date:Date) => date.toLocaleDateString('en-US',{month:'short',day:'numeric'})

function weekDates() {
  const start = new Date()
  start.setHours(0,0,0,0)
  start.setDate(start.getDate() - (start.getDay()+6)%7 - 49)
  return Array.from({length:9},(_,i) => {
    const date = new Date(start)
    date.setDate(date.getDate()+7*i)
    return date
  })
}

function Trend({dates,counts,views}:{dates:Date[];counts:number[];views:number[]|null}) {
  const ui = useTranslator()

  const max = Math.max(1,...counts,...(views ?? []))
  const power = 10 ** Math.floor(Math.log10(max))
  const ceiling = Math.max(5,Math.ceil(max/power)*power)
  const x = (i:number) => 65+i*74
  const y = (n:number) => 240-n/ceiling*210
  const series = [{label:'New listings',values:counts,color:'#193b30'}]
  if (views) series.unshift({label:'Views',values:views,color:'#099f79'})
  return <section className="bg-white p-5 lg:p-6 min-w-0">
    <h2 className="text-xl font-bold">{views ? ui('Page views and new listings') : ui('New listings')}</h2>
    <p className="mt-1 text-[#50645a]">{ui("Last 8 weeks")}</p>
    <div className="flex justify-center gap-6 text-sm mt-5">
      {series.map(row => <span className="flex items-center gap-2" key={row.label}><i className="size-3 rounded-full" style={{background:row.color}}/>{ui(row.label)}</span>)}
    </div>
    <div className="overflow-x-auto">
      <svg viewBox="0 0 630 276" className="min-w-[490px] w-full" role="img" aria-label={ui("Weekly activity")} fontSize="13" fill="currentColor">
        {Array.from({length:6},(_,i) => <g key={i}>
          <line x1="48" x2="624" y1={y(ceiling*i/5)} y2={y(ceiling*i/5)} stroke="#cbd8d2"/>
          <text x="43" textAnchor="end" y={y(ceiling*i/5)+4}>{Intl.NumberFormat('en',{notation:'compact'}).format(ceiling*i/5)}</text>
        </g>)}
        {counts.map((_,i) => <text key={i} x={x(i)} y="263" textAnchor="middle">{format(dates[i])}</text>)}
        {series.map(({values,color,label}) => <g key={label}>
          <polyline fill="none" stroke={color} strokeWidth="4" points={values.map((n,i)=>x(i)+','+y(n)).join(' ')}/>
          {values.map((n,i)=><circle key={i} cx={x(i)} cy={y(n)} r="5" fill={color}><title>{format(dates[i]) + " · " + label + " " + n}</title></circle>)}
        </g>)}
      </svg>
    </div>
  </section>
}

export default function Overview({businesses,analytics,moderate,review,listings,flagged}:Props) {
  const ui = useTranslator()

  const [dates] = useState(weekDates)
  const [claims,setClaims] = useState<Claim[]>([])
  const [pending,setPending] = useState<number|null>()
  const [flags,setFlags] = useState<number|null>()
  const [views,setViews] = useState<number[]|null>()
  useEffect(() => {
    const db = createClient()
    const controller = new AbortController()
    const {signal} = controller
    void db.from('business_claims').select('id,created_at,businesses(name,category),profiles(name)',{count:'exact'})
      .eq('status','pending').order('created_at').limit(5).abortSignal(signal).then(({data,count}: {data:unknown;count:number|null}) => {
        if (!signal.aborted) {
          setPending(count)
          setClaims((data ?? []) as unknown as Claim[])
        }
      })
    if (moderate) void db.from('reviews').select('id',{count:'exact',head:true}).eq('flagged',true)
      .abortSignal(signal).then(({count}: {count:number|null}) => { if (!signal.aborted) setFlags(count) })
    if (analytics) void Promise.all(dates.slice(0,8).map((date,i) =>
      db.from('business_views').select('id',{count:'exact',head:true})
        .gte('viewed_at',date.toISOString()).lt('viewed_at',dates[i+1].toISOString()).abortSignal(signal)
    )).then(rows => {
      if (!signal.aborted) setViews(rows.every(r=>r.count != null) ? rows.map(r=>r.count!) : null)
    })
    return () => controller.abort()
  },[analytics,moderate,dates])

  const {counts,categories} = useMemo(() => {
    const counts = Array<number>(8).fill(0)
    const totals = new Map<string,number>()
    for (const row of businesses) {
      const time = Date.parse(row.created_at)
      const week = dates.findIndex(date=>date.getTime()>time)-1
      if (week>=0) counts[week]++
      const name = row.category || 'Uncategorized'
      totals.set(name,(totals.get(name) ?? 0)+1)
    }
    const sorted = [...totals].sort((a,b)=>b[1]-a[1])
    const groups = sorted.slice(0,5)
    if (sorted.length>5) groups.push(['Other categories',sorted.slice(5).reduce((sum,row)=>sum+row[1],0)])
    const categories = groups.map(([name,n],i)=>{
      const start = groups.slice(0,i).reduce((sum,row)=>sum+row[1],0)/businesses.length*100
      const percent = n/businesses.length*100
      const end = start + percent
      return {name,percent,color:colors[i],stop:colors[i]+' '+start+'% '+end+'%'}
    })
    return {counts,categories}
  },[businesses,dates])

  const metrics = [
    {label:'Total listings',value:businesses.length,hint:'View listings',action:listings},
    {label:'New this week',value:counts[7],hint:counts[6]+' last week',action:listings},
    {label:'Pending approval',value:pending,hint:claims.length ? 'Oldest · '+format(new Date(claims[0].created_at)) : 'Business claims',action:()=>review('')},
    ...(moderate ? [{label:'Flagged reviews',value:flags,hint:'Review queue',action:flagged}] : []),
  ]
  return <div className="space-y-6">
    <p className="text-[#50645a]">{new Date().toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric'})} {ui("· Here’s what needs your attention today.")}</p>
    <div className={`grid grid-cols-2 gap-3 xl:gap-6 ${moderate ? 'xl:grid-cols-4' : 'lg:grid-cols-3'}`}>
      {metrics.map(({label,value,hint,action},i) => <button key={label} onClick={action} className="text-left bg-white p-4 xl:p-6 hover:shadow-sm">
        <span className="text-[#50645a]">{ui(label)}</span>
        <strong className="block text-3xl xl:text-[42px] tracking-tight my-3">{value?.toLocaleString() ?? '—'}</strong>
        <span className={`text-sm font-semibold ${i===2?'text-amber-700':i===3?'text-red-700':'text-[#007358]'}`}>{value===null?ui('Unavailable'):ui(hint)}</span>
      </button>)}
    </div>
    <div className="grid xl:grid-cols-[1.9fr_1fr] gap-6">
      <Trend counts={counts} dates={dates} views={views ?? null}/>
      <section className="bg-white p-6">
        <h2 className="text-xl font-bold">{ui("Listings by category")}</h2>
        <div className="grid gap-2 my-5 text-sm">
          {!categories.length && ui('No listings yet')}
          {categories.map(row=><div key={row.name} className="flex gap-2 items-center capitalize">
            <i className="size-3 rounded-full" style={{background:row.color}}/>{row.name}
            <span className="ml-auto">{row.percent.toFixed(1)}%</span>
          </div>)}
        </div>
        {!!categories.length && <div aria-hidden className="size-32 mx-auto rounded-full grid place-items-center" style={{background:'conic-gradient('+categories.map(c=>c.stop).join(',')+')'}}><div className="size-16 rounded-full bg-white"/></div>}
      </section>
    </div>
    {views===null && <p>{ui("Page views unavailable.")}</p>}
    <section className="bg-white p-5 xl:p-6">
      <div className="flex justify-between items-center gap-3 mb-5"><h2 className="font-bold text-xl">{ui("Pending approvals")}</h2>
        <button className="text-[#007358] font-semibold" onClick={()=>review('')}>{ui("View all")} {pending}</button>
      </div>
      <div className="overflow-x-auto"><table className="w-full text-left whitespace-nowrap">
        <thead className="bg-[#f3f7f5] text-[#50645a] text-sm"><tr>{['Business','Category','Owner','Submitted','Status','Action'].map(label=><th className="p-4" key={label}>{ui(label)}</th>)}</tr></thead>
        <tbody>{claims.map(row=><tr className="border-b border-[#d4ded9] [&>td]:p-4" key={row.id}>
          <td className="font-semibold">{row.businesses?.name ?? '—'}</td><td className="capitalize">{row.businesses?.category ?? '—'}</td>
          <td>{row.profiles?.name ?? '—'}</td><td>{new Date(row.created_at).toLocaleString()}</td>
          <td className="text-[#007358]">{ui("Pending")}</td><td><button className="text-[#007358] font-semibold" onClick={()=>review(row.businesses?.name ?? '')}>{ui("Review ›")}</button></td>
        </tr>)}</tbody>
      </table></div>
      {!claims.length && <p className="py-5">{pending===undefined?ui('Loading claims…'):pending===null?ui('Claims unavailable.'):ui('No pending claims.')}</p>}
    </section>
  </div>
}
