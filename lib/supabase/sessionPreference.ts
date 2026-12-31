import type { CookieOptions } from '@supabase/ssr'

export const sessionFlag = 'markeetee-session-only'

export function authCookieOptions(options: CookieOptions, sessionOnly: boolean) {
  if (!sessionOnly || options.maxAge === 0) return options
  const result = { ...options }
  delete result.maxAge
  delete result.expires
  return result
}
