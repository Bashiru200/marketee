import { cookies, headers } from 'next/headers'
import { cache } from 'react'
import type { Locale } from '@/i18n'
import { translator } from './translate'

export const requestLocale = cache(async (): Promise<Locale> => {
  const saved = (await cookies()).get('markeetee-locale')?.value
  if (saved === 'en' || saved === 'fr') return saved
  const preferences = ((await headers()).get('accept-language') || '')
    .split(',')
    .map((part) => {
      const [tag, weight = '1'] = part.trim().toLowerCase().split(';q=')
      return { language: tag.split('-')[0], weight: Number(weight) }
    })
    .filter((item) => item.weight > 0)
    .sort((a, b) => b.weight - a.weight)
  return preferences.find((item) => ['en', 'fr'].includes(item.language))
    ?.language === 'fr'
    ? 'fr'
    : 'en'
})
export async function requestTranslator() {
  return translator(await requestLocale())
}
