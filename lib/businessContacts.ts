type Contact = {
  id: string; phone: string | null; sms: string; name: string
  city: string | null; category: string | null; owner_id: string | null
}

export async function loadDirectory<T extends Contact & { created_at: string }>(): Promise<T[]> {
  const rows: T[] = []
  let after = ''
  while (true) {
    const response = await fetch('/api/admin/businesses?after=' + encodeURIComponent(after), { cache: 'no-store' })
    if (!response.ok) throw new Error('Could not load business contacts')
    const page: T[] = await response.json()
    if (!page.length) return rows.sort((a,b) => b.created_at.localeCompare(a.created_at))
    rows.push(...page)
    after = page[page.length - 1].id
  }
}

export function eligibleContacts(rows: Contact[]) {
  const numbers = new Set<string>()
  return rows.filter(row => {
    if (!row.phone || row.sms !== 'Eligible' || numbers.has(row.phone)) return false
    numbers.add(row.phone)
    return true
  })
}

export function contactsCSV(rows: Contact[], origin: string) {
  function quote(value: string | null) {
    const text = value || ''
    const safe = /^\s*[=+@-]/.test(text) && !/^\+\d+$/.test(text) ? "'" + text : text
    return '"' + safe.replaceAll('"', '""') + '"'
  }
  return ['Business name,Phone number,City,Category,Claim status,Listing URL',
    ...eligibleContacts(rows).map(row => [
      row.name, row.phone, row.city, row.category, row.owner_id ? 'Claimed' : 'Unclaimed',
      origin + '/businesses/' + encodeURIComponent(row.id)
    ].map(quote).join(','))
  ].join('\r\n')
}

export const defaults = { phone: 'All businesses', sms: 'All SMS statuses', verification: 'All verification', plan: 'All plans', location: '' }

type Listing = Contact & {
  state: string | null; country: string | null; verified: boolean
  profiles: { name: string | null; email: string | null } | null
}

export function groupContacts<T extends Listing>(
  businesses: T[], filters: typeof defaults, query: string, planOf: (row: T) => string
) {
    const q = query.trim().toLowerCase()
    const digits = /^[+().0-9 -]+$/.test(q) ? q.replace(/\D/g, '') : ''
    const matches = businesses.filter(b =>
      (!q || [b.name, b.city, b.profiles?.email, b.profiles?.name].some(v => v?.toLowerCase().includes(q))
        || (digits && b.phone?.includes(digits))) &&
      [b.city, b.state, b.country].join(' ').toLowerCase().includes(filters.location.trim().toLowerCase()) &&
      (filters.verification === 'All verification' || b.verified === (filters.verification === 'Verified')) &&
      (filters.plan === 'All plans' || planOf(b) === filters.plan.toLowerCase().replace(' ', '_')) &&
      (filters.sms === 'All SMS statuses' || (b.phone && filters.sms === b.sms))
    )


  const withPhone = matches.filter(b => b.phone)
  return {
    'All businesses': matches,
    'With phone number': withPhone,
    'Without phone number': matches.filter(b => !b.phone),
    'Unclaimed with phone': withPhone.filter(b => !b.owner_id),
  }
}
