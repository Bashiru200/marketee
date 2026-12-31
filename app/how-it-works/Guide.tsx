'use client'
import { useTranslator } from '@/lib/useLocale'
import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import ListBusinessButton from '@/components/ui/ListBusinessButton'
import s from '../info.module.css'

const customers = [
  ['Search or browse the map', 'Type what you need, pick a category or drag the map to any neighborhood.', 'slideshow/slideshow4'],
  ['Compare with confidence', 'Check ratings, prices and opening hours where available. Filter to places open now.', 'categories/wellness'],
  ['Read honest reviews', 'Read what customers enjoyed and what they wish they knew before their visit.', 'categories/restaurants'],
  ['Go, call or book', 'Get directions, call the shop or visit its website to ask about appointments.', 'categories/beauty'],
]
const owners = [
  ['Find your business', 'Search for your shop first. Claim its profile or add a free listing if it’s missing.', 'categories/beauty'],
  ['Complete your profile', 'Add your address, contact details and opening hours so customers can plan their visit.', 'slideshow/slideshow4'],
  ['Show what you offer', 'Upload photos and describe your products and services in your dashboard.', 'categories/restaurants'],
  ['Connect with customers', 'Read reviews, respond to feedback and keep your listing up to date.', 'categories/wellness'],
]

export default function Guide() {
  const ui = useTranslator()

  const [business, setBusiness] = useState(false)
  return <div className={s.page}>
    <div className={s.wrap}><div className={s.steps}>
      <h1>{ui("Find it. Compare it. Go.")}</h1>
      <p>{ui("Using Markeetee takes about a minute.")}<span className="hidden lg:inline"> {ui("Here’s how it works for customers and for businesses.")}</span></p>
      <div className={s.tabs}>
        <button aria-pressed={!business} onClick={() => setBusiness(false)}>{ui("For customers")}</button>
        <button aria-pressed={business} onClick={() => setBusiness(true)}>{ui("For businesses")}</button>
      </div>
      <div>{(business ? owners : customers).map(([title,body,image],i) => <section className={s.step} key={title}>
        <div className={s.photo}><Image fill sizes="(max-width:900px) 90vw,40vw" src={`/images/${image}.jpeg`} alt=""/></div>
        <div><span>{ui("Step")} {i+1}</span><h2>{ui(title)}</h2><p>{ui(body)}</p></div>
      </section>)}</div>
    </div></div>
    <section className={s.green}><div className={s.wrap}>
      <h2 className={s.cta}>{business ? ui('Ready to put your business on the map?') : ui('Ready to find your next favorite local?')}</h2>
      <div className={s.actions}>{business ? <ListBusinessButton className={s.pill}>{ui("Add your business")}</ListBusinessButton> : <Link className={s.pill} href="/map">{ui("Explore the map")}</Link>}</div>
    </div></section>
  </div>
}
