'use client'

import { useState, type FormEvent } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { Minus, Plus } from 'lucide-react'

const groups = [
  ['Discover','Découvrir',[
    ['/map','Explore the map','Explorer la carte'],
    ['/search','Categories','Catégories'],
    ['/search?rating=4&sort=rating','Top rated','Les mieux notés'],
    ['/search?sort=newest','Newest listings','Nouveautés'],
  ]],
  ['For business','Entreprises',[
    ['/auth/signup?role=owner','Add a listing','Ajouter une fiche'],
    ['/faq','Claim your business','Revendiquer une fiche'],
    ['/contact','Advertise','Publicité'],
    ['/dashboard','Owner dashboard','Tableau de bord'],
  ]],
  ['Company','Entreprise',[
    ['/about','About','À propos'],
    ['/how-it-works','How it works','Mode d’emploi'],
    ['/contact','Contact','Contact'],
    ['/blog','Blog','Blog'],
  ]],
  ['Help','Aide',[
    ['/faq','FAQ','FAQ'],
    ['/contact','Report a problem','Signaler un problème'],
    ['/terms','Terms','Conditions'],
    ['/privacy','Privacy','Confidentialité'],
  ]],
] as const

export default function NewsletterFooter({journal=false}:{journal?:boolean}) {
  const [open,setOpen] = useState(0)
  const [locale,setLocale] = useState(() => typeof document !== 'undefined' && document.cookie.split('; ').includes('markeetee-locale=fr') ? 'fr' : 'en')
  const [status,setStatus] = useState<'idle'|'pending'|'success'|'error'>('idle')
  const fr = locale === 'fr'
  async function subscribe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const email = new FormData(form).get('email')
    setStatus('pending')
    try {
      const response = await fetch('/api/newsletter', {
        method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({email,locale}),
      })
      if (!response.ok) throw new Error()
      form.reset()
      setStatus('success')
    } catch {
      setStatus('error')
    }
  }
  return <footer data-journal={journal} className="bg-[#122820] text-white px-5 lg:px-[5.55%] pt-10 lg:pt-14 pb-6 lg:pb-10">
    <div className="max-w-7xl mx-auto">
      <div className="grid lg:grid-cols-2 lg:min-h-[344px]">
        <section className="lg:pr-14 mb-7">
          <h2 className="font-bold tracking-tight text-2xl lg:text-[32px] leading-[1.05] max-w-[430px]">
            {journal ? 'Get the Journal in your inbox.' : fr ? 'Le meilleur de votre quartier, chaque semaine.' : <>Get the best of your<br/>neighborhood, weekly.</>}
          </h2>
          <p className="hidden lg:block mt-6 text-white/75">{fr ? 'Nouveautés, bonnes adresses et offres locales.' : 'New openings, top-rated spots and local deals. No spam.'}</p>
          <form onSubmit={subscribe} className="grid lg:grid-cols-[1fr_auto] gap-3 mt-10 lg:mt-6 max-w-[532px]">
            <input name="email" required type="email" maxLength={254} autoComplete="email" aria-label={fr ? 'Adresse e-mail' : 'Email address'}
              placeholder={fr ? 'Votre adresse e-mail' : 'Your email address'} disabled={status === 'pending'}
              className="min-w-0 bg-[#2c443b] rounded-full px-6 h-[52px] lg:h-14 placeholder:text-white/60"/>
            <button disabled={status === 'pending'} className="rounded-full bg-[#099f79] px-7 h-[52px] lg:h-14 font-semibold hover:bg-[#087d61] disabled:opacity-60">
              {status === 'pending' ? '…' : fr ? 'S’abonner' : 'Subscribe'}
            </button>
          </form>
          <div role="status" className="text-sm mt-2">
            {status === 'success' && (fr ? 'Merci pour votre inscription.' : 'Thanks for signing up!')}
            {status === 'error' && (fr ? 'Inscription impossible. Réessayez plus tard.' : 'We couldn’t save your email. Please try again later.')}
          </div>
        </section>
        <div className="lg:grid lg:grid-cols-4 lg:gap-4">
          {groups.map(([title,translation,links],i) => {
            const Icon = open === i ? Minus : Plus
            return <section key={title} className="border-t border-white/15 lg:border-0">
              <h3 className="hidden lg:block font-semibold text-sm tracking-widest uppercase">{fr ? translation : title}</h3>
              <button aria-expanded={open === i} aria-controls={'footer-group-'+i} onClick={() => setOpen(open === i ? -1 : i)}
                className="flex lg:hidden w-full items-center justify-between h-[60px] font-semibold text-lg">{fr ? translation : title}<Icon size={19}/></button>
              <div id={'footer-group-'+i} className={`${open === i ? 'grid' : 'hidden'} lg:grid lg:mt-4 gap-3 pb-6 text-white/75`}>
                {links.map(([url,en,label]) => <Link key={url} href={url} className="hover:underline">{fr ? label : en}</Link>)}
              </div>
            </section>
          })}
        </div>
      </div>
      <div className="grid lg:grid-cols-2 gap-y-6 border-t border-white/15 pt-7 lg:pt-10">
        <Link href="/" className="flex items-center gap-3 text-xl font-bold"><Image src="/logo.png" alt="" width={34} height={34}/>Markeetee</Link>
        <div className="flex flex-wrap items-center gap-4 justify-between text-white/75 text-sm lg:text-base">
          <a href="https://www.instagram.com/markeetee_/">Instagram</a>
          <a href="https://www.facebook.com/people/Markeetee/61590491052666/">Facebook</a>
          <a href="https://wa.me/17043904207">WhatsApp</a>
          <select className="bg-[#122820]" value={locale} aria-label="Language" onChange={event => {
            const value = event.target.value
            document.cookie = 'markeetee-locale='+value+'; Path=/; Max-Age=31536000; SameSite=Lax'
            setLocale(value)
          }}>
            <option value="en">English (US)</option><option value="fr">Français</option>
          </select>
        </div>
        <small className="text-white/60">© {new Date().getFullYear()} Markeetee</small>
      </div>
    </div>
  </footer>
}
