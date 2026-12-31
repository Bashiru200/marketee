'use client'
import { useTranslator } from '@/lib/useLocale'
import { useState } from 'react'
import s from '../info.module.css'
import { Loader2 } from 'lucide-react'

export default function ContactPage() {
  const ui = useTranslator()

  const [form,    setForm]    = useState({ name:'', email:'', subject:'', message:'' })
  const [loading, setLoading] = useState(false)
  const [done,    setDone]    = useState(false)
  const [error,   setError]   = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true); setError('')
    try {
      const res = await fetch('/api/contact', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(form),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Something went wrong')
      setDone(true)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to send message. Please try again.')
    }
    setLoading(false)
  }

  return <div className={s.page}><div className={s.wrap}>
    <div className={s.contact}>
      <section>
        <h1>{ui("Questions? We’re quick to reply.")}</h1>
        <p><span className="hidden lg:inline">{ui("Whether you’re a customer, business owner or journalist, send us a note.")} </span>{ui("We aim to reply within one business day.")}</p>
        <dl>
          <div><dt>{ui("Email")}</dt><dd><a href="mailto:markeetee0@gmail.com">markeetee0@gmail.com</a></dd></div>
          <div><dt>{ui("WhatsApp")}</dt><dd><a href="https://wa.me/17043904207">+1 (704) 390-4207</a></dd></div>
          <div><dt>{ui("Based in")}</dt><dd>Charlotte, NC, USA</dd></div>
          <div><dt>{ui("Response time")}</dt><dd>{ui("One business day")}</dd></div>
        </dl>
      </section>
      <div className={s.form}>
        {done ? <div role="status"><h2>{ui("Message sent!")}</h2><p>{ui("Thanks for getting in touch. We’ll reply by email.")}</p></div> :
        <form onSubmit={handleSubmit}>
          <h2>{ui("Send us a message")}</h2>
          <label htmlFor="name">{ui("Your name")}</label>
          <input id="name" autoComplete="name" required placeholder="Jane Smith" value={form.name} onChange={e => setForm({...form,name:e.target.value})}/>
          <label htmlFor="email">{ui("Email address")}</label>
          <input id="email" type="email" autoComplete="email" required placeholder="jane@email.com" value={form.email} onChange={e => setForm({...form,email:e.target.value})}/>
          <label htmlFor="topic">{ui("Topic")}</label>
          <select id="topic" required value={form.subject} onChange={e => setForm({...form,subject:e.target.value})}>
            <option value="">{ui("Choose a topic")}</option>
            <option value="Business listing enquiry">{ui("Business listing enquiry")}</option><option value="Report a problem">{ui("Report a problem")}</option>
            <option value="Partnership or press">{ui("Partnership or press")}</option><option value="General question">{ui("General question")}</option><option value="Other">{ui("Other")}</option>
          </select>
          <label htmlFor="message">Message</label>
          <textarea id="message" required minLength={10} placeholder={ui("How can we help?")} value={form.message} onChange={e => setForm({...form,message:e.target.value})}/>
          {error && <div role="alert" className="text-red-600 mt-3">{ui(error)}</div>}
          <button className={s.pill} disabled={loading} type="submit">{loading ? <><Loader2 className="animate-spin"/> {ui("Sending…")}</> : ui('Send message')}</button>
          <p>{ui("We aim to reply within one working day.")}</p>
        </form>}
      </div>
    </div>
    <section className={s.faq}><h2>{ui("Common questions")}</h2>
      <div className={s.columns}>
        <article><h3>{ui("How do I claim my business?")}</h3><p>{ui("Find your listing, select Claim this business and follow the verification steps.")}</p></article>
        <article><h3>{ui("Is listing really free?")}</h3><p>{ui("Yes. You can add a basic listing for free.")}</p></article>
        <article><h3>{ui("How do I report a review?")}</h3><p>{ui("Choose “Report a problem” above and include the business name and review details.")}</p></article>
      </div>
    </section>
  </div></div>
}
