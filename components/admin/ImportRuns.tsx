'use client'
import { useTranslator } from '@/lib/useLocale'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

type Result = {
  label: string
  candidates: number
  published: number
  duplicates: number
  enriched: number
  failed: number
  filters: Record<string, number>
}
type Run = { id: string; started_at: string; finished_at: string | null; results: Result[] }
const metrics = ['candidates', 'published', 'duplicates', 'enriched', 'failed'] as const

export default function ImportRuns() {
  const ui = useTranslator()

  const [runs, setRuns] = useState<Run[]>([])
  const [message, setMessage] = useState('Loading import history…')
  const [refresh, setRefresh] = useState(0)
  useEffect(() => {
    let active = true
    createClient().from('business_import_runs').select('id,started_at,finished_at,results')
      .order('started_at', { ascending: false }).limit(30).then(({ data, error }: { data: Run[] | null; error: unknown }) => {
        if (!active) return
        setRuns(data ?? [])
        setMessage(error ? 'Unable to load imports. Check database access and the import history migration.'
          : data?.length ? '' : 'No recorded imports yet. History begins with the next scheduled run.')
      })
    return () => { active = false }
  }, [refresh])

  return <section className="space-y-4">
    <div className="flex items-center justify-between">
      <h2 className="text-xl font-semibold">{ui("Business imports")}</h2>
      <button className="rounded-lg border px-3 py-2 text-sm" onClick={() => setRefresh(n => n + 1)}>{ui("Refresh")}</button>
    </div>
    <p className="text-sm text-gray-500">{ui("Latest 30 runs. Duplicates include previously processed records. Enrichment can also apply to those records.")}</p>
    {message && <p role="status">{ui(message)}</p>}
    {runs.map((run, i) => <details key={run.id} open={i === 0} className="rounded-xl border p-4">
      <summary className="cursor-pointer font-medium">
        {new Date(run.started_at).toLocaleString()} · {!run.finished_at ? ui('Unfinished') :
          run.results.some(r => r.failed) ? ui('Completed with errors') : ui('Completed')}
      </summary>
      <div className="my-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {metrics.map(key => <div key={key} className="rounded-lg bg-emerald-50 p-3 text-emerald-950">
          <div className="text-xs capitalize">{key}</div>
          <strong className="text-xl">{run.results.reduce((total, r) => total + r[key], 0)}</strong>
        </div>)}
      </div>
      <div className="overflow-x-auto"><table className="w-full text-right text-sm">
        <thead><tr><th className="text-left">{ui("Import area")}</th>{metrics.map(key => <th className="px-2 capitalize" key={key}>{key}</th>)}</tr></thead>
        <tbody>{run.results.map(row => <tr key={row.label} className="border-t">
          <td className="py-2 text-left"><details><summary className="cursor-pointer">{ui(row.label)}</summary>
            {Object.entries(row.filters).map(([key, count]) => <div key={key}>{key.replaceAll('_', ' ')} · {count}</div>)}
          </details></td>
          {metrics.map(key => <td key={key} className="px-2">{row[key]}</td>)}
        </tr>)}</tbody>
      </table></div>
    </details>)}
  </section>
}
