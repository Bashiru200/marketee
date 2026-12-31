'use client'
import { createContext, useContext } from 'react'
import type { Locale } from '@/i18n'
import { translator } from './translate'
import en from '@/i18n/messages/en.json'
import fr from '@/i18n/messages/fr.json'

export const LocaleContext = createContext<{
  locale: Locale
  setLocale: (value: Locale) => void
}>({ locale: 'en', setLocale: () => {} })
export function useLocale() {
  const context = useContext(LocaleContext)
  const t = (key: string, vars?: Record<string, string>) => {
    const [section, id] = key.split('.')
    const messages: Record<string, Record<string, string>> = context.locale ===
    'fr'
      ? fr
      : en
    return (messages[section]?.[id] ?? key).replace(
      /\{(\w+)\}/g,
      (_, name) => vars?.[name] ?? '{' + name + '}',
    )
  }
  return { ...context, t, loading: false }
}
const translations = { en: translator('en'), fr: translator('fr') }
export function useTranslator() {
  return translations[useContext(LocaleContext).locale]
}
