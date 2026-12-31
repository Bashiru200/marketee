'use client'
import { useTranslator } from '@/lib/useLocale'

import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react'
import { sessionFlag } from '@/lib/supabase/sessionPreference'
import AccessLayout from '../AccessLayout'
import s from '../access.module.css'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowRight,
  BadgeCheck,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Sparkles,
} from 'lucide-react'

import { createClient } from '@/lib/supabase/client'
import FieldError from '@/components/ui/FieldError'

type LoginMode = 'password' | 'magic'

type FieldErrors = Partial<
  Record<'email' | 'password' | 'magicEmail', string>
>

const BRAND = {
  dark: '#053528',
  primary: '#085041',
  green: '#1D9E75',
  mint: '#E1F5EE',
  lightMint: '#F4FBF8',
}

export default function LoginPage() {
  const ui = useTranslator()

  const router = useRouter()
  const supabase = useMemo(() => createClient(), [])

  function ownerDestination() {
    const params = new URLSearchParams(window.location.search)
    const next = params.get('next')
    if (next && /^\/(?:businesses\/new|dashboard\?business=[\w-]+|businesses\/[\w-]+\?claim=1)$/.test(next)) return next
    const business = params.get('business')
    return params.get('redirectTo') === '/dashboard' && business && /^[\w-]+$/.test(business)
      ? `/dashboard?business=${business}`
      : null
  }

  const [mode, setMode] =
    useState<LoginMode>('password')

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] =
    useState(false)

  const [magicEmail, setMagicEmail] = useState('')
  const [magicSent, setMagicSent] =
    useState(false)

  const [fieldErrors, setFieldErrors] =
    useState<FieldErrors>({})

  const [error, setError] = useState('')
  const [magicError, setMagicError] = useState('')

  const [loading, setLoading] = useState(false)
  const [providerLoading, setProviderLoading] = useState<'google' | 'apple' | null>(null)
  const [appleEnabled, setAppleEnabled] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! },
      signal: controller.signal,
    }).then(response => response.json()).then(settings => {
      if (!controller.signal.aborted) setAppleEnabled(settings.external?.apple === true)
    }).catch(() => {})
    return () => controller.abort()
  }, [])
  const [magicLoading, setMagicLoading] =
    useState(false)

  function setFieldError(
    field: keyof FieldErrors,
    message: string,
  ) {
    setFieldErrors((current) => ({
      ...current,
      [field]: message,
    }))
  }

  function clearFieldError(field: keyof FieldErrors) {
    setFieldErrors((current) => {
      const next = { ...current }
      delete next[field]
      return next
    })
  }

  function validateEmail(
    value: string,
    field: 'email' | 'magicEmail',
  ) {
    const normalizedValue = value.trim()

    if (!normalizedValue) {
      setFieldError(field, 'Enter your email address.')
      return false
    }

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        normalizedValue,
      )
    ) {
      setFieldError(
        field,
        'Enter a valid email address.',
      )
      return false
    }

    clearFieldError(field)
    return true
  }

  function validatePassword(value: string) {
    if (!value) {
      setFieldError(
        'password',
        'Enter your password.',
      )
      return false
    }

    clearFieldError('password')
    return true
  }

  function changeMode(nextMode: LoginMode) {
    setMode(nextMode)
    setError('')
    setMagicError('')
    setFieldErrors({})
  }

  async function handlePasswordLogin(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    setError('')

    const emailValid = validateEmail(
      email,
      'email',
    )

    const passwordValid =
      validatePassword(password)

    if (!emailValid || !passwordValid) {
      return
    }

    if (loading) {
      return
    }

    const remember = new FormData(event.currentTarget).has('remember')
    document.cookie = sessionFlag + (remember ? '=; Max-Age=0' : '=1') + '; Path=/; SameSite=Lax'
    setLoading(true)

    try {
      const {
        data,
        error: signInError,
      } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      })

      if (signInError) {
        throw signInError
      }

      if (!data.user) {
        throw new Error(
          'Your account could not be verified. Please try again.',
        )
      }

      const {
        data: profile,
        error: profileError,
      } = await supabase
        .from('profiles')
        .select('role, business_id')
        .eq('id', data.user.id)
        .maybeSingle()

      if (profileError) {
        console.error(
          'Profile lookup failed:',
          profileError,
        )
      }

      const destination =
        profile?.role === 'owner'
          ? '/dashboard'
          : profile?.role === 'admin'
            ? '/admin'
            : '/search'

      router.replace(ownerDestination() ?? destination)
      router.refresh()
    } catch (loginError) {
      setError(getFriendlyAuthError(loginError))
    } finally {
      setLoading(false)
    }
  }

  async function handleOAuth(provider: 'google' | 'apple') {
    if (providerLoading) {
      return
    }

    setProviderLoading(provider)
    setError('')
    setMagicError('')

    try {
      const callbackUrl = new URL(
        '/auth/callback',
        window.location.origin,
      )

      callbackUrl.searchParams.set(
        'intent',
        'login',
      )
      const next = ownerDestination()
      if (next) callbackUrl.searchParams.set('next', next)

      const { error: oauthError } =
        await supabase.auth.signInWithOAuth({
          provider,
          options: {
            redirectTo: callbackUrl.toString(),
          },
        })

      if (oauthError) {
        throw oauthError
      }
    } catch (oauthError) {
      if (mode === 'magic') setMagicError(getFriendlyAuthError(oauthError))
      else setError(getFriendlyAuthError(oauthError))
      setProviderLoading(null)
    }
  }

  async function handleMagicLink(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    setMagicError('')

    if (
      !validateEmail(
        magicEmail,
        'magicEmail',
      )
    ) {
      return
    }

    if (magicLoading) {
      return
    }

    setMagicLoading(true)

    try {
      const callbackUrl = new URL(
        '/auth/callback',
        window.location.origin,
      )

      callbackUrl.searchParams.set(
        'intent',
        'login',
      )
      const next = ownerDestination()
      if (next) callbackUrl.searchParams.set('next', next)

      const { error: otpError } =
        await supabase.auth.signInWithOtp({
          email: magicEmail
            .trim()
            .toLowerCase(),

          options: {
            emailRedirectTo:
              callbackUrl.toString(),

            shouldCreateUser: false,
          },
        })

      if (otpError) {
        throw otpError
      }

      setMagicSent(true)
    } catch (otpError) {
      setMagicError(
        getFriendlyAuthError(otpError),
      )
    } finally {
      setMagicLoading(false)
    }
  }

  return (
    <AccessLayout>
      <h1 className={s.welcome}><span className={s.desktop}>{ui("Log in")}</span><span className={s.mobile}>{ui("Welcome back")}</span></h1>
      <p className={s.sub}>
        <span className={s.desktop}>{ui("New here?")} <Link href="/auth/signup">{ui("Create an account")}</Link></span>
        <span className={s.mobile}>{ui("Log in to see your saved places and reviews.")}</span>
      </p>
      <button type="button" className={s.alt} disabled={!!providerLoading} onClick={() => handleOAuth('google')}>
        {providerLoading === 'google' ? ui('Connecting…') : ui('Continue with Google')}
      </button>
      {appleEnabled && <button type="button" className={s.alt} disabled={!!providerLoading} onClick={() => handleOAuth('apple')}>
        {providerLoading === 'apple' ? ui('Connecting…') : ui('Continue with Apple')}
      </button>}
      <button type="button" className={s.alt} onClick={() => changeMode(mode === 'magic' ? 'password' : 'magic')}>
        {mode === 'magic' ? ui('Use a password') : ui('Email me a sign-in link')}
      </button>
      <div className={s.divider}>{ui("or")}</div>
      <div className={s.fields}>
              {mode === 'password' ? (
                <PasswordLoginForm
                  email={email}
                  password={password}
                  showPassword={showPassword}
                  fieldErrors={fieldErrors}
                  error={error}
                  loading={loading}
                  onEmailChange={(value) => {
                    setEmail(value)
                    clearFieldError('email')
                    setError('')
                  }}
                  onPasswordChange={(value) => {
                    setPassword(value)
                    clearFieldError('password')
                    setError('')
                  }}
                  onEmailBlur={() =>
                    validateEmail(email, 'email')
                  }
                  onPasswordBlur={() =>
                    validatePassword(password)
                  }
                  onTogglePassword={() =>
                    setShowPassword(
                      (current) => !current,
                    )
                  }
                  onDismissError={() =>
                    setError('')
                  }
                  onSubmit={handlePasswordLogin}
                />
              ) : (
                <MagicLinkForm
                  email={magicEmail}
                  sent={magicSent}
                  error={magicError}
                  fieldError={
                    fieldErrors.magicEmail
                  }
                  loading={magicLoading}
                  onEmailChange={(value) => {
                    setMagicEmail(value)
                    clearFieldError(
                      'magicEmail',
                    )
                    setMagicError('')
                  }}
                  onEmailBlur={() =>
                    validateEmail(
                      magicEmail,
                      'magicEmail',
                    )
                  }
                  onDismissError={() =>
                    setMagicError('')
                  }
                  onReset={() => {
                    setMagicEmail('')
                    setMagicSent(false)
                    setMagicError('')
                    clearFieldError(
                      'magicEmail',
                    )
                  }}
                  onSubmit={handleMagicLink}
                />
              )}

      </div>
      <div className={s.mobile}><p className="mt-6 text-center font-semibold">{ui("New here?")} <Link href="/auth/signup">{ui("Create an account")}</Link></p></div>
      <p className={s.note}>{ui("By logging in you agree to our")} <Link href="/terms">{ui("Terms")}</Link> {ui("and our")} <Link href="/privacy">{ui("Privacy Policy")}</Link>.</p>
    </AccessLayout>
  )
}

function PasswordLoginForm({
  email,
  password,
  showPassword,
  fieldErrors,
  error,
  loading,
  onEmailChange,
  onPasswordChange,
  onEmailBlur,
  onPasswordBlur,
  onTogglePassword,
  onDismissError,
  onSubmit,
}: {
  email: string
  password: string
  showPassword: boolean
  fieldErrors: FieldErrors
  error: string
  loading: boolean
  onEmailChange: (value: string) => void
  onPasswordChange: (value: string) => void
  onEmailBlur: () => void
  onPasswordBlur: () => void
  onTogglePassword: () => void
  onDismissError: () => void
  onSubmit: (
    event: FormEvent<HTMLFormElement>,
  ) => void
}) {
  const ui = useTranslator()

  return (
    <div className="mt-5">
      {error ? (
        <ErrorAlert
          message={error}
          onDismiss={onDismissError}
        />
      ) : null}

      <form
        onSubmit={onSubmit}
        noValidate
        className="space-y-5"
      >
        <FormField
          label={ui("Email address")}
          error={fieldErrors.email}
        >
          <InputWithIcon
            icon={Mail}
            type="email"
            value={email}
            placeholder="you@example.com"
            autoComplete="email"
            onChange={onEmailChange}
            onBlur={onEmailBlur}
          />
        </FormField>

        <FormField
          label={ui("Password")}
          error={fieldErrors.password}
        >
          <PasswordField
            value={password}
            visible={showPassword}
            onChange={onPasswordChange}
            onBlur={onPasswordBlur}
            onToggle={onTogglePassword}
          />
        </FormField>

        <label className={s.check}>
          <input type="checkbox" name="remember" defaultChecked />
          {ui("Keep me logged in")}
        </label>

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-bold text-white transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
          style={{
            backgroundColor: BRAND.primary,
          }}
        >
          {loading ? (
            <>
              <Loader2
                size={16}
                className="animate-spin"
              />
              {ui("Signing in…")}
            </>
          ) : (
            <>
              {ui("Log in")}
              <ArrowRight size={16} />
            </>
          )}
        </button>
      </form>
    </div>
  )
}

function MagicLinkForm({
  email,
  sent,
  error,
  fieldError,
  loading,
  onEmailChange,
  onEmailBlur,
  onDismissError,
  onReset,
  onSubmit,
}: {
  email: string
  sent: boolean
  error: string
  fieldError?: string
  loading: boolean
  onEmailChange: (value: string) => void
  onEmailBlur: () => void
  onDismissError: () => void
  onReset: () => void
  onSubmit: (
    event: FormEvent<HTMLFormElement>,
  ) => void
}) {
  const ui = useTranslator()

  if (sent) {
    return (
      <div className="mt-6 rounded-3xl border border-emerald-100 bg-[#F4FBF8] px-6 py-8 text-center">
        <div
          className="mx-auto flex h-16 w-16 items-center justify-center rounded-full"
          style={{ backgroundColor: BRAND.mint }}
        >
          <Mail
            size={27}
            style={{ color: BRAND.primary }}
          />
        </div>

        <h2 className="mt-5 text-xl font-extrabold text-gray-950">
          {ui("Check your email")}
        </h2>

        <p className="mt-3 text-sm leading-7 text-gray-500">
          {ui("We sent a secure sign-in link to")}{' '}
          <strong className="break-all text-gray-800">
            {email}
          </strong>
          {ui(". Open the message and click the link to access your account.")}
        </p>

        <div className="mt-5 flex items-start gap-3 rounded-2xl bg-white p-4 text-left">
          <BadgeCheck
            size={18}
            className="mt-0.5 shrink-0"
            style={{ color: BRAND.green }}
          />

          <p className="text-xs leading-5 text-gray-500">
            {ui("The link expires after a limited period. Check your spam or promotions folder if it does not appear.")}
          </p>
        </div>

        <button
          type="button"
          onClick={onReset}
          className="mt-6 text-sm font-bold hover:underline"
          style={{ color: BRAND.primary }}
        >
          {ui("Use a different email")}
        </button>
      </div>
    )
  }

  return (
    <div className="mt-5">
      {error ? (
        <ErrorAlert
          message={error}
          onDismiss={onDismissError}
        />
      ) : null}

      <form
        onSubmit={onSubmit}
        noValidate
        className="space-y-5"
      >
        <FormField
          label={ui("Email address")}
          error={fieldError}
        >
          <InputWithIcon
            icon={Mail}
            type="email"
            value={email}
            placeholder="you@example.com"
            autoComplete="email"
            onChange={onEmailChange}
            onBlur={onEmailBlur}
          />
        </FormField>

        <div
          className="rounded-2xl border p-4"
          style={{
            backgroundColor: BRAND.lightMint,
            borderColor: '#C7E9DD',
          }}
        >
          <div className="flex items-start gap-3">
            <Sparkles
              size={18}
              className="mt-0.5 shrink-0"
              style={{ color: BRAND.green }}
            />

            <div>
              <p
                className="text-sm font-bold"
                style={{
                  color: BRAND.primary,
                }}
              >
                {ui("Sign in without a password")}
              </p>

              <p className="mt-1 text-xs leading-5 text-gray-500">
                {ui("We will email you a secure, one-time link that signs you into your existing account.")}
              </p>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-bold text-white transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
          style={{
            backgroundColor: BRAND.primary,
          }}
        >
          {loading ? (
            <>
              <Loader2
                size={16}
                className="animate-spin"
              />
              {ui("Sending sign-in link…")}
            </>
          ) : (
            <>
              <Sparkles size={16} />
              {ui("Send magic link")}
            </>
          )}
        </button>
      </form>
    </div>
  )
}

function FormField({
  label,
  error,
  children,
}: {
  label: string
  error?: string
  children: React.ReactNode
}) {
  const ui = useTranslator()

  return (
    <div>
      <label className="mb-2 block text-sm font-bold text-gray-800">
        {ui(label)}
        {label === ui('Password') && <Link className="float-right text-[#008566] text-sm" href="/auth/forgot-password">{ui("Forgot?")}</Link>}
      </label>

      {children}

      {error ? (
        <FieldError message={error} />
      ) : null}
    </div>
  )
}

function InputWithIcon({
  icon: Icon,
  value,
  type,
  placeholder,
  autoComplete,
  onChange,
  onBlur,
}: {
  icon: React.ElementType
  value: string
  type: React.HTMLInputTypeAttribute
  placeholder: string
  autoComplete?: string
  onChange: (value: string) => void
  onBlur?: () => void
}) {
  const ui = useTranslator()

  return (
    <div className="relative">
      <Icon
        size={17}
        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
      />

      <input
        type={type}
        value={value}
        placeholder={ui(placeholder)}
        autoComplete={autoComplete}
        onChange={(event) =>
          onChange(event.target.value)
        }
        onBlur={onBlur}
        className={`${inputClassName} pl-11`}
      />
    </div>
  )
}

function PasswordField({
  value,
  visible,
  onChange,
  onBlur,
  onToggle,
}: {
  value: string
  visible: boolean
  onChange: (value: string) => void
  onBlur: () => void
  onToggle: () => void
}) {
  const ui = useTranslator()

  return (
    <div className="relative">
      <Lock
        size={17}
        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
      />

      <input
        type={visible ? 'text' : 'password'}
        value={value}
        placeholder="••••••••"
        autoComplete="current-password"
        onChange={(event) =>
          onChange(event.target.value)
        }
        onBlur={onBlur}
        className={`${inputClassName} pl-11 pr-12`}
      />

      <button
        type="button"
        onClick={onToggle}
        aria-label={
          visible
            ? ui('Hide password')
            : ui('Show password')
        }
        className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 transition hover:text-gray-700"
      >
        {visible ? (
          <EyeOff size={18} />
        ) : (
          <Eye size={18} />
        )}
      </button>
    </div>
  )
}

function ErrorAlert({
  message,
  onDismiss,
}: {
  message: string
  onDismiss: () => void
}) {
  const ui = useTranslator()

  return (
    <div
      role="alert"
      className="mb-5 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3"
    >
      <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-red-100 text-xs font-bold text-red-600">
        !
      </div>

      <p className="min-w-0 flex-1 text-sm leading-6 text-red-700">
        {ui(message)}
      </p>

      <button
        type="button"
        onClick={onDismiss}
        className="text-xs font-bold text-red-600"
      >
        {ui("Dismiss")}
      </button>
    </div>
  )
}

function getFriendlyAuthError(
  error: unknown,
) {
  const message =
    error instanceof Error
      ? error.message
      : 'Unable to sign in. Please try again.'

  const lowerMessage = message.toLowerCase()

  if (
    lowerMessage.includes(
      'invalid login credentials',
    )
  ) {
    return 'The email or password is incorrect. Check your details and try again.'
  }

  if (
    lowerMessage.includes(
      'email not confirmed',
    )
  ) {
    return 'Confirm your email address before signing in. Check your inbox for the confirmation message.'
  }

  if (
    lowerMessage.includes(
      'user not found',
    )
  ) {
    return 'We could not find an account with that email address.'
  }

  if (
    lowerMessage.includes(
      'rate limit',
    ) ||
    lowerMessage.includes(
      'too many requests',
    )
  ) {
    return 'Too many attempts were made. Wait a few minutes and try again.'
  }

  if (
    lowerMessage.includes(
      'failed to fetch',
    )
  ) {
    return 'Markeetee could not reach the authentication service. Check your connection and try again.'
  }

  return message
}

const inputClassName =
  'w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10'
