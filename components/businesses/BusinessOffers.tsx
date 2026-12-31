import { Localized } from '@/components/ui/LocaleProvider'
import { Tag } from 'lucide-react'

import type { BusinessOffer } from '@/lib/businessOffers'

export default function BusinessOffers({ offers }: { offers: BusinessOffer[] }) {
  if (!offers.length) return null

  return (
    <section aria-labelledby="business-offers" className="mt-6">
      <h2 id="business-offers" className="mb-3 flex items-center gap-2 text-lg font-bold text-gray-900">
        <Tag size={19} className="text-amber-700" /> <Localized text={"Current offers"} />
      </h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {offers.map(offer => (
          <article key={offer.id} className="rounded-2xl border border-amber-200 border-l-4 border-l-amber-500 bg-amber-50 p-4">
            {offer.discount_pct != null && (
              <p className="mb-1 text-xl font-bold text-amber-900">{offer.discount_pct}<Localized text={"% off"} /></p>
            )}
            <h3 className="font-bold text-gray-900">{offer.title}</h3>
            {offer.description && <p className="mt-1 whitespace-pre-line text-sm text-gray-700">{offer.description}</p>}
            {offer.code && <p className="mt-3 text-sm text-amber-950"><Localized text={"Use code"} /> <code className="rounded border border-dashed border-amber-400 bg-white px-2 py-1 font-bold">{offer.code}</code></p>}
            {offer.ends_at && <p className="mt-3 text-xs text-amber-900"><Localized text={"Ends"} /> {new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(offer.ends_at))}</p>}
          </article>
        ))}
      </div>
    </section>
  )
}
