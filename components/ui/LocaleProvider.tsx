'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { Locale } from '@/i18n'
import { LocaleContext, useTranslator } from '@/lib/useLocale'

export function LocaleProvider({
  initial,
  children,
}: {
  initial: Locale
  children: React.ReactNode
}) {
  const [locale, update] = useState(initial)
  const router = useRouter()
  function setLocale(value: Locale) {
    document.cookie =
      'markeetee-locale=' + value + '; Path=/; Max-Age=31536000; SameSite=Lax'
    document.documentElement.lang = value
    update(value)
    router.refresh()
  }
  return (
    <LocaleContext.Provider value={{ locale, setLocale }}>
      {children}
    </LocaleContext.Provider>
  )
}
export function Localized({ text }: { text: string }) {
  return useTranslator()(text)
}
