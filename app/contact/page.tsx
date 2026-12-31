'use client'
import { useState } from 'react'
import s from '../info.module.css'
import { Loader2 } from 'lucide-react'

export default function ContactPage() {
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
        <h1>Questions? We’re quick to reply.</h1>
        <p><span className="hidden lg:inline">Whether you’re a customer, business owner or journalist, send us a note. </span>We aim to reply within one business day.</p>
        <dl>
          <div><dt>Email</dt><dd><a href="mailto:markeetee0@gmail.com">markeetee0@gmail.com</a></dd></div>
          <div><dt>WhatsApp</dt><dd><a href="https://wa.me/17043904207">+1 (704) 390-4207</a></dd></div>
          <div><dt>Based in</dt><dd>Charlotte, NC, USA</dd></div>
          <div><dt>Response time</dt><dd>One business day</dd></div>
        </dl>
      </section>
      <div className={s.form}>
        {done ? <div role="status"><h2>Message sent!</h2><p>Thanks for getting in touch. We’ll reply by email.</p></div> :
        <form onSubmit={handleSubmit}>
          <h2>Send us a message</h2>
          <label htmlFor="name">Your name</label>
          <input id="name" autoComplete="name" required placeholder="Jane Smith" value={form.name} onChange={e => setForm({...form,name:e.target.value})}/>
          <label htmlFor="email">Email address</label>
          <input id="email" type="email" autoComplete="email" required placeholder="jane@email.com" value={form.email} onChange={e => setForm({...form,email:e.target.value})}/>
          <label htmlFor="topic">Topic</label>
          <select id="topic" required value={form.subject} onChange={e => setForm({...form,subject:e.target.value})}>
            <option value="">Choose a topic</option>
            <option>Business listing enquiry</option><option>Report a problem</option>
            <option>Partnership or press</option><option>General question</option><option>Other</option>
          </select>
          <label htmlFor="message">Message</label>
          <textarea id="message" required minLength={10} placeholder="How can we help?" value={form.message} onChange={e => setForm({...form,message:e.target.value})}/>
          {error && <div role="alert" className="text-red-600 mt-3">{error}</div>}
          <button className={s.pill} disabled={loading} type="submit">{loading ? <><Loader2 className="animate-spin"/> Sending…</> : 'Send message'}</button>
          <p>We aim to reply within one working day.</p>
        </form>}
      </div>
    </div>
    <section className={s.faq}><h2>Common questions</h2>
      <div className={s.columns}>
        <article><h3>How do I claim my business?</h3><p>Find your listing, select Claim this business and follow the verification steps.</p></article>
        <article><h3>Is listing really free?</h3><p>Yes. You can add a basic listing for free.</p></article>
        <article><h3>How do I report a review?</h3><p>Choose “Report a problem” above and include the business name and review details.</p></article>
      </div>
    </section>
  </div></div>
}
