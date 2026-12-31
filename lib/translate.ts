import type { Locale } from '@/i18n'
import french from '@/i18n/messages/interface.fr.json'

const translations: Record<string, string> = french

export function translator(locale: Locale) {
  function translate<T>(value: T): T extends string ? string : T {
    if (locale === 'fr' && typeof value === 'string') {
      const key = value.trim().replace(/\s+/g, ' ')
      const hours = key.match(
        /^(Open until|Closed · Opens|Closing soon ·) (.+?)( tomorrow)?$/,
      )
      if (hours)
        return (translations[hours[1]] +
          ' ' +
          hours[2] +
          (hours[3] ? ' demain' : '')) as T extends string ? string : T
      if (Object.hasOwn(translations, key)) {
        return value.replace(
          value.trim(),
          () => translations[key],
        ) as T extends string ? string : T
      }
    }
    return value as T extends string ? string : T
  }
  return Object.assign(translate, {
    locale,
    formatLocale: locale === 'fr' ? 'fr-FR' : 'en-US',
  })
}
