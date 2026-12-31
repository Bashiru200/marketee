import { authCookieOptions, sessionFlag } from '@/lib/supabase/sessionPreference'
import { createBrowserClient, parseCookieHeader, serializeCookieHeader } from '@supabase/ssr'

let client: ReturnType<typeof createBrowserClient> | null = null

export function createClient() {
    if (client) return client
    client = createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        typeof document === 'undefined' ? {} : {
            cookies: {
                getAll: () => parseCookieHeader(document.cookie).map(({name,value}) => ({name,value:value ?? ''})),
                setAll(items) {
                    const sessionOnly = parseCookieHeader(document.cookie).some(c => c.name === sessionFlag && c.value === '1')
                    for (const {name,value,options} of items) {
                        document.cookie = serializeCookieHeader(name,value,authCookieOptions(options,sessionOnly))
                    }
                },
            },
        }
    )
    return client
}