'use client'
import { useTranslator } from '@/lib/useLocale'

import { useState } from 'react'
import { Plus, Minus } from 'lucide-react'
import Link from 'next/link'

export const dynamic = 'force-dynamic'

const FAQS = [
  {
    section: 'Getting started',
    icon: '🌍',
    items: [
      {
        q: 'What is Markeetee?',
        a: 'Markeetee is a discovery platform that helps people find African-owned restaurants, grocery stores, fashion shops, beauty salons, wellness brands, services, and more in one place.',
      },
      {
        q: 'Who is Markeetee for?',
        a: 'Markeetee is for customers looking to discover African businesses and for business owners who want more visibility, reviews, and customer connections.',
      },
      {
        q: 'Is Markeetee free to use?',
        a: 'Yes. Customers can browse, search, view businesses, and use the map for free. A free account may be required for actions like saving businesses or leaving reviews.',
      },
      {
        q: 'Where is Markeetee available?',
        a: 'Markeetee is focused on African-owned businesses across the United States, with plans to grow into more cities and communities over time.',
      },
    ],
  },
  {
    section: 'Finding businesses',
    icon: '🔍',
    items: [
      {
        q: 'How do I find businesses near me?',
        a: 'Use the search bar, category filters, or map view to find businesses by city, category, country of origin, or keywords like jollof, braiding, Ankara, or African grocery.',
      },
      {
        q: 'Can I search by category?',
        a: 'Yes. You can browse categories such as Food & Groceries, Restaurants, Fashion & Fabric, Beauty & Hair, Herbs & Wellness, Music & Arts, Crafts & Decor, Services, and Bars & Nightlife.',
      },
      {
        q: 'Can I save a business?',
        a: 'Yes. Signed-in users can save businesses to their account and return to them later from their saved list.',
      },
      {
        q: 'How does the map work?',
        a: 'The map shows listed businesses based on their location. You can search by area, filter by category, and get directions to businesses near you.',
      },
    ],
  },
  {
    section: 'Reviews and trust',
    icon: '⭐',
    items: [
      {
        q: 'Can I leave a review?',
        a: 'Yes. Signed-in users can leave reviews for businesses they have visited or interacted with.',
      },
      {
        q: 'Can businesses delete bad reviews?',
        a: 'Businesses cannot simply remove reviews because they disagree with them. Reviews may be moderated if they violate Markeetee guidelines, contain spam, harassment, false information, or inappropriate content.',
      },
      {
        q: 'How do I report an incorrect listing or review?',
        a: 'Use the Contact page to report incorrect business details, suspicious reviews, or inappropriate content. Markeetee reviews reports and may update or remove content when necessary.',
      },
      {
        q: 'What does a verified business mean?',
        a: 'A verified business means Markeetee has taken steps to confirm that the listing is connected to a real business or authorized owner.',
      },
    ],
  },
  {
    section: 'For business owners',
    icon: '🏪',
    items: [
      {
        q: 'How do I list my business?',
        a: 'Click “List your business,” create an owner account, and enter your business details such as name, category, location, phone number, website, hours, and photos.',
      },
      {
        q: 'How do I claim my business?',
        a: 'Search for your business, select “Claim this business” and follow the prompts to verify ownership by phone or email.',
      },
      {
        q: 'Can I add photos, products, or a menu?',
        a: 'Yes. Depending on your plan, you can upload a cover image, logo, gallery photos, products, services, or menu items from your business dashboard.',
      },
      {
        q: 'Can I update my business hours?',
        a: 'Yes. Business owners can update opening hours and days open from the dashboard under the listing section.',
      },
      {
        q: 'Can I manage multiple locations?',
        a: 'Multiple-location tools are available for higher-tier business plans such as Pro Store.',
      },
    ],
  },
  {
    section: 'Plans and pricing',
    icon: '💳',
    items: [
      {
        q: 'Is listing really free?',
        a: 'Yes. The Starter plan is free and helps businesses get discovered with a basic listing, contact details, map visibility, and reviews.',
      },
      {
        q: 'What is included in the Growth plan?',
        a: 'Growth is designed for businesses that want more visibility. It includes features such as photo galleries, products or menu, analytics, featured search placement, and a verified badge.',
      },
      {
        q: 'What is included in the Pro Store plan?',
        a: 'Pro Store is designed for businesses that want a full digital storefront. It includes a custom store URL, multi-photo products, promotions, enquiry forms, product reviews, and advanced tools.',
      },
      {
        q: 'Can I change or cancel my plan?',
        a: 'Yes. Business owners can upgrade, downgrade, or cancel their subscription from the dashboard or by contacting Markeetee support.',
      },
    ],
  },
  {
    section: 'Account and security',
    icon: '🛡️',
    items: [
      {
        q: 'How do I sign in?',
        a: 'You can sign in using email and password. If enabled, you may also sign in using Google authentication.',
      },
      {
        q: 'I forgot my password. What should I do?',
        a: 'Use the password reset option on the login page. You will receive an email with instructions to reset your password.',
      },
      {
        q: 'Is my information secure?',
        a: 'Markeetee uses secure authentication, encrypted connections, and trusted service providers to help protect user and business information.',
      },
      {
        q: 'How do I delete my account?',
        a: 'Contact Markeetee support through the Contact page or email support to request account deletion.',
      },
    ],
  },
  {
    section: 'Support',
    icon: '📞',
    items: [
      {
        q: 'How do I contact Markeetee?',
        a: 'You can contact Markeetee through the Contact page for support, business questions, partnership requests, or reporting issues.',
      },
      {
        q: 'Can I suggest a new category or feature?',
        a: 'Yes. Markeetee welcomes feedback from customers and business owners as the platform grows.',
      },
      {
        q: 'Can I advertise or promote my business?',
        a: 'Promotional tools such as featured listings, special offers, and business announcements may be available depending on your business plan.',
      },
    ],
  },
]

const groups: Record<string,string> = {
  'For business owners': 'Businesses',
  'Plans and pricing': 'Businesses',
  'Reviews and trust': 'Reviews',
  'Account and security': 'Account',
}
const questions = FAQS.flatMap(({section,items}) =>
  items.map(item => ({...item, category:groups[section] ?? 'Customers', section}))
)
const featured = [
  questions.find(item => item.q === 'How do I claim my business?')!,
  questions.find(item => item.q === 'Is listing really free?')!,
  {category:'Reviews', section:'Reviews', q:'How do you check reviews?', a:'Customers sign in to write reviews. You can report spam, harassment or misleading content to our team for review.'},
  {category:'Reviews', section:'Reviews', q:'Can I edit or delete my review?', a:'Open the business listing while signed in to edit your review. For help removing a review, contact us with the business name.'},
  {category:'Customers', section:'Support', q:'How do I report a problem listing?', a:'Select “Report a problem” on our contact form. Include the listing link and tell us which information needs correcting.'},
]
const all = [...featured, ...questions.filter(item => !featured.includes(item))]

export default function FAQPage() {
  const ui = useTranslator()

  const [search,setSearch] = useState('')
  const [category,setCategory] = useState('All')
  const [expanded,setExpanded] = useState<string | null>(featured[0].q)
  const [more,setMore] = useState(false)
  const term = search.trim().toLowerCase()
  const results = all.filter(item => (category === 'All' || item.category === category)
    && [item.q,item.a,item.section].some(value => ui(value).toLowerCase().includes(term)))
  const limited = !more && !term && category === 'All'
  return <div className="bg-[#f3f7f5] text-[#132820] dark:bg-[#081913] dark:text-white">
    <div className="max-w-7xl mx-auto w-[calc(100%-40px)] lg:w-[89%] pt-8 lg:pt-14 pb-10 lg:pb-16">
      <h1 className="font-bold tracking-tight text-[30px] leading-[1.06] lg:text-[56px]">{ui("Frequently asked questions")}</h1>
      <input type="search" aria-label={ui("Search the help center")} placeholder={ui("Search the help center")}
        className="mt-8 w-full max-w-[640px] bg-white dark:bg-[#17372c] rounded-full h-[52px] lg:h-16 px-6 lg:px-9 lg:text-lg placeholder:text-[#50645a] dark:placeholder:text-gray-300"
        value={search} onChange={e => {setSearch(e.target.value); setExpanded(null)}}/>
      <div className="mt-5 lg:mt-6 flex gap-2 lg:gap-3 overflow-auto text-sm lg:text-base font-medium">
        {['All','Customers','Businesses','Account','Reviews'].map(name =>
          <button key={name} aria-pressed={category === name}
            onClick={() => {setCategory(name);setMore(false);setExpanded(name === 'All' ? featured[0].q : null)}}
            className="rounded-full bg-white dark:bg-[#17372c] px-5 h-10 lg:h-[46px] aria-pressed:bg-[#099f79] dark:aria-pressed:bg-[#099f79] aria-pressed:text-white cursor-pointer">{ui(name)}</button>)}
      </div>
      <div className="mt-8 lg:mt-[54px] grid lg:grid-cols-[minmax(0,1fr)_260px] gap-7 lg:gap-[7vw] items-start">
        <section aria-label="Questions">
          <div className="border-b-2">
            {(limited ? featured : results).map(({q,a}) => {
              const open = expanded === q
              const Icon = open ? Minus : Plus
              return <article key={q} className="border-t-2">
                <h2><button aria-expanded={open} onClick={() => setExpanded(open ? null : q)}
                  className="flex w-full items-start lg:items-center justify-between gap-2 min-h-[74px] lg:min-h-[88px] py-4 text-left font-bold tracking-tight text-[17px] lg:text-[26px] leading-tight cursor-pointer">
                  {ui(q)}<Icon aria-hidden className="shrink-0 text-[#099f79] size-5 lg:size-7"/>
                </button></h2>
                {open && <p className="pb-11 lg:pb-14 text-[15px] lg:text-[19px] leading-[1.45] max-w-[760px] text-[#50645a] dark:text-gray-300">{ui(a)}</p>}
              </article>
            })}
          </div>
          {!results.length && <p role="status" className="py-6">{ui("No matches. Try another keyword or category.")}</p>}
          {!term && category === 'All' && <button className="mt-4 text-sm font-semibold text-emerald-700 dark:text-emerald-300 hover:underline" onClick={() => setMore(!more)}>{more ? ui('Show fewer questions') : ui('See all questions')}</button>}
        </section>
        <aside className="directory-sidebar p-5 lg:p-6 lg:min-h-[330px]">
          <h2 className="text-[22px] lg:text-[26px] font-bold tracking-tight">{ui("Still need help?")}</h2>
          <p className="mt-2 lg:mt-10 text-[#bed0c9]">{ui("We aim to reply within one working day.")}</p>
          <Link href="/contact" className="mt-6 lg:mt-16 block rounded-full bg-[#099f79] text-white font-semibold text-center py-3 max-w-[212px]">{ui("Contact us")}</Link>
        </aside>
      </div>
    </div>
  </div>
}
