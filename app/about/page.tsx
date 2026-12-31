import Image from 'next/image'
import { createClient } from '@/lib/supabase/server'
import styles from '../info.module.css'
import Link from 'next/link'
import ListBusinessButton from '@/components/ui/ListBusinessButton'

export const metadata = {
  title: 'About Markeetee',
  description:
    'Markeetee connects the African diaspora with African-owned businesses, products, services, and culture across the United States.',
}

export default async function AboutPage() {
  const db = await createClient()
  const counts = await Promise.all([
    db.from('businesses').select('id', {count:'exact', head:true}).eq('status','active').eq('verified',true),
    db.from('reviews').select('id', {count:'exact', head:true}),
    db.from('businesses').select('id', {count:'exact', head:true}).eq('status','active'),
  ])
  return <div className={styles.page}>
    <section className={styles.hero}>
      <div>
        <h1>We built the<br/>directory we wished<br/>existed.</h1>
        <p>Finding a barber, a tailor or a grocery store that carries the ingredients you grew up with often meant asking around. We built Markeetee to make those recommendations easier to share.</p>
      </div>
      <div className={styles.photo}><Image fill priority sizes="(max-width:900px) 100vw,43vw" src="/images/categories/beauty.jpeg" alt="Beauty services"/></div>
    </section>
    <div className={styles.wrap}>
      <section className={styles.story}>
        <div><h2>Our story</h2><p>Markeetee connects the African diaspora with African-owned businesses across the United States. Shop owners share what they offer, and customers help their neighbors decide where to go.</p></div>
        <div className={styles.photo}><Image fill sizes="50vw" src="/images/slideshow/slideshow4.jpeg" alt="Inside a local shop"/></div>
      </section>
      <h2 className={styles.values}>What we stand for</h2>
      <section className={styles.columns}>
        <article><h3>Verified businesses</h3><p>Look for the verification badge on business profiles.</p></article>
        <article><h3>Honest reviews</h3><p>Customers can write one review per business and update it after another visit.</p></article>
        <article><h3>Local first</h3><p>Independent shops can list their services and reach customers in their neighborhood.</p></article>
      </section>
    </div>
    {counts.every(row => row.count != null) && <section className={styles.green}>
      <div className={styles.wrap}><div className={styles.stats}>
        {['verified businesses','community reviews','local listings'].map((label,i) => <div key={label}><strong>{counts[i].count?.toLocaleString('en-US')}</strong>{label}</div>)}
      </div></div>
    </section>}
    <section className={styles.mint}><div className={styles.wrap}>
      <h2 className={styles.cta}>Help us put every good local business on the map.</h2>
      <div className={styles.actions}><ListBusinessButton className={styles.pill}>Add your business</ListBusinessButton><Link href="/contact" className={styles.pill}>Contact us</Link></div>
    </div></section>
  </div>
}
