import countries from 'i18n-iso-countries'
import { parsePhoneNumberFromString, isSupportedCountry, type CountryCode } from 'libphonenumber-js/max'

export function normalizePhone(raw: string | null, country: string | null) {
  const value = raw?.trim()
  if (!value || !/^\+?[0-9().\s-]+$/.test(value)) return null
  const region = country?.trim().toUpperCase() || ''
  const code = region.length === 2 ? region : countries.getAlpha2Code(region, 'en')
  const defaultCountry = code && isSupportedCountry(code) ? code as CountryCode : undefined
  const phone = parsePhoneNumberFromString(value, { defaultCountry, extract: false })
  return phone?.isValid() ? phone.number : null
}

type Preference = { business_id: string | null; consented_at: string | null; opted_out_at: string | null }
export function smsStatus(id: string, preference?: Preference) {
  if (preference?.opted_out_at) return 'Opted out'
  if (preference?.business_id === id && preference.consented_at &&
      Date.parse(preference.consented_at) <= Date.now()) return 'Eligible'
  return 'No consent'
}
