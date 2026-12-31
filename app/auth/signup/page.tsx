'use client'
import { useTranslator } from '@/lib/useLocale'

import {
  useMemo,
  useState,
  type FormEvent,
} from 'react'
import AccessLayout from '../AccessLayout'
import s from '../access.module.css'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  ArrowRight,
  Check,
  ChevronLeft,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  MapPin,
  ShieldCheck,
  User,
} from 'lucide-react'

import { createClient } from '@/lib/supabase/client'
import { AFRICAN_FLAGS } from '@/lib/africanFlags'

import FieldError from '@/components/ui/FieldError'
import BusinessDetailsForm, {
  type BusinessFormValues,
  EMPTY_BUSINESS_FORM,
} from '@/components/business/BusinessDetailsForm'

type Role = 'customer' | 'owner'
type Step = 1 | 2 | 3

type AccountForm = {
  name: string
  email: string
  password: string
  gender: string
  origin: string
  country: string
  city: string
  coverImage: string
}

type FieldErrors = Partial<
  Record<
    'name' | 'email' | 'password',
    string
  >
>

const BRAND = {
  dark: '#053528',
  primary: '#085041',
  green: '#1D9E75',
  mint: '#E1F5EE',
  lightMint: '#F4FBF8',
}

const INITIAL_FORM: AccountForm = {
  name: '',
  email: '',
  password: '',
  gender: '',
  origin: '',
  country: '',
  city: '',
  coverImage: '',
}

const INTERESTS = [
  {
    icon: '🍲',
    label: 'Food & Groceries',
  },
  {
    icon: '🍽️',
    label: 'Restaurants',
  },
  {
    icon: '👗',
    label: 'Fashion & Fabric',
  },
  {
    icon: '💆🏾',
    label: 'Beauty & Hair',
  },
  {
    icon: '🌿',
    label: 'Herbs & Wellness',
  },
  {
    icon: '🎵',
    label: 'Music & Arts',
  },
  {
    icon: '🏺',
    label: 'Crafts & Decor',
  },
  {
    icon: '🧰',
    label: 'Services',
  },
]

export default function SignupPage() {
  const ui = useTranslator()

  const router = useRouter()
  const searchParams = useSearchParams()
  const supabase = useMemo(() => createClient(), [])
  const initialRole = searchParams.get('role') === 'owner' ? 'owner' : 'customer'
  const claimBusinessId = searchParams.get('claimBusinessId')

  const [role, setRole] = useState<Role>(initialRole)
  const [step, setStep] = useState<Step>(1)

  const [form, setForm] =
    useState<AccountForm>(INITIAL_FORM)

  const [interests, setInterests] = useState<string[]>([])
  const [fieldErrors, setFieldErrors] =
    useState<FieldErrors>({})

  const [showPassword, setShowPassword] =
    useState(false)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [confirmationSent, setConfirmationSent] =
    useState(false)

  function updateForm<K extends keyof AccountForm>(
    key: K,
    value: AccountForm[K],
  ) {
    setForm((current) => ({
      ...current,
      [key]: value,
    }))

    setError('')

    if (
      key === 'name' ||
      key === 'email' ||
      key === 'password'
    ) {
      clearFieldError(key)
    }
  }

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

  function validateField(
    field: keyof FieldErrors,
    rawValue: string,
  ) {
    const value = rawValue.trim()

    if (field === 'name') {
      if (!value) {
        setFieldError('name', 'Enter your full name.')
        return false
      }

      if (value.length < 2) {
        setFieldError(
          'name',
          'Your name must contain at least 2 characters.',
        )
        return false
      }
    }

    if (field === 'email') {
      if (!value) {
        setFieldError('email', 'Enter your email address.')
        return false
      }

      if (
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
      ) {
        setFieldError(
          'email',
          'Enter a valid email address.',
        )
        return false
      }
    }

    if (field === 'password') {
      if (!value) {
        setFieldError('password', 'Create a password.')
        return false
      }

      if (value.length < 8) {
        setFieldError(
          'password',
          'Your password must contain at least 8 characters.',
        )
        return false
      }
    }

    clearFieldError(field)
    return true
  }

  function validateAccountForm() {
    const results = [
      validateField('name', form.name),
      validateField('email', form.email),
      validateField('password', form.password),
    ]

    return results.every(Boolean)
  }

  function toggleInterest(label: string) {
    setInterests((current) =>
      current.includes(label)
        ? current.filter((item) => item !== label)
        : [...current, label],
    )
  }

  async function logAuthEvent(
    userId: string,
    eventType: string,
    metadata?: Record<string, unknown>,
  ) {
    try {
      await fetch('/api/auth-event', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId,
          eventType,
          metadata,
        }),
      })
    } catch {
      // Analytics must never interrupt signup.
    }
  }

  async function handleGoogleSignup() {
    setError('')

    const selectedRole = role ?? 'customer'

    const callbackUrl = new URL(
      '/auth/callback',
      window.location.origin,
    )

    callbackUrl.searchParams.set('intent', 'signup')
    callbackUrl.searchParams.set('role', selectedRole)
    if (claimBusinessId) {
      callbackUrl.searchParams.set('next', `/businesses/${claimBusinessId}?claim=1`)
    }

    const { error: oauthError } =
      await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: callbackUrl.toString(),
        },
      })

    if (oauthError) {
      setError(oauthError.message)
    }
  }

  async function handleCreateAccount(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    if (!role) {
      setError('Select how you will use Markeetee.')
      return
    }

    setError('')

    if (!validateAccountForm()) {
      return
    }

    if (loading) {
      return
    }

    setLoading(true)

    try {
      const callbackUrl = new URL(
        '/auth/callback',
        window.location.origin,
      )

      callbackUrl.searchParams.set('intent', 'signup')
      callbackUrl.searchParams.set('role', role)
      if (claimBusinessId) {
        callbackUrl.searchParams.set('next', `/businesses/${claimBusinessId}?claim=1`)
      }

      const {
        data,
        error: signUpError,
      } = await supabase.auth.signUp({
        email: form.email.trim().toLowerCase(),
        password: form.password,
        options: {
          emailRedirectTo: callbackUrl.toString(),

          data: {
            name: form.name.trim(),
            role,
            gender: form.gender || null,
            origin: form.origin || null,
            country: form.country || null,
          },
        },
      })

      if (signUpError) {
        throw signUpError
      }

      if (!data.user) {
        throw new Error(
          'The account could not be created. Please try again.',
        )
      }

      await logAuthEvent(data.user.id, 'signup', {
        role,
        gender: form.gender || null,
        origin: form.origin || null,
        country: form.country || null,
        requiresConfirmation: !data.session,
      })

      if (!data.session) {
        setConfirmationSent(true)
        setStep(2)
        return
      }

      const { error: profileError } =
        await supabase.from('profiles').upsert({
          id: data.user.id,
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
          role,
          gender: form.gender || null,
          origin: form.origin || null,
          country: form.country || null,
        })

      if (profileError) {
        console.error(
          'Profile creation failed:',
          profileError,
        )
      }

      if (claimBusinessId) {
        router.push(`/businesses/${claimBusinessId}?claim=1`)
        return
      }

      setStep(2)
    } catch (signupError) {
      setError(
        signupError instanceof Error
          ? signupError.message
          : 'Your account could not be created.',
      )
    } finally {
      setLoading(false)
    }
  }

  async function handleSaveBusiness(
    values: BusinessFormValues,
  ) {
    if (loading) {
      return
    }

    setLoading(true)
    setError('')

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser()

      if (userError || !user) {
        throw new Error(
          'Your session could not be verified. Please sign in again.',
        )
      }

      const coordinates =
        await geocodeBusinessAddress(values)

      const tags = values.tags
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean)

      const {
        data: business,
        error: businessError,
      } = await supabase
        .from('businesses')
        .insert({
          owner_id: user.id,
          name: values.name.trim(),
          category: values.category,
          subcategory:
            values.subcategory?.trim() || null,
          description:
            values.description?.trim() || null,

          country: values.country || null,

          address: values.street?.trim() || null,
          street: values.street?.trim() || null,
          city: values.city?.trim() || null,
          state: values.state?.trim() || null,
          zip: values.zip?.trim() || null,

          phone: values.phone?.trim() || null,
          email: values.email?.trim() || null,
          website: values.website?.trim() || null,

          price_range: values.price_range || null,
          tags: tags.length ? tags : null,

          days_open: values.days_open.length
            ? values.days_open
            : null,

          hours_open: values.hours_open || null,
          cover_image: values.cover_image || null,
          logo_url: values.logo_url || null,

          lat: coordinates.lat,
          lng: coordinates.lng,

          verified: false,
          premium: false,
          featured: false,
          plan: 'starter',
          status: 'active',
        })
        .select('id')
        .single()

      if (businessError) {
        throw businessError
      }

      const { error: profileUpdateError } =
        await supabase
          .from('profiles')
          .update({
            business_id: business.id,
            role: 'owner',
          })
          .eq('id', user.id)

      if (profileUpdateError) {
        throw profileUpdateError
      }

      await logAuthEvent(
        user.id,
        'business_created',
        {
          businessId: business.id,
          category: values.category,
          city: values.city || null,
        },
      )

      setStep(3)
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : 'Your business could not be saved.',
      )
    } finally {
      setLoading(false)
    }
  }

  async function handleSavePreferences() {
    if (loading) {
      return
    }

    setLoading(true)
    setError('')

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser()

      if (userError || !user) {
        throw new Error(
          'Your session could not be verified. Please sign in again.',
        )
      }

      const { error: updateError } =
        await supabase
          .from('profiles')
          .update({
            interests,
            city: form.city.trim() || null,
          })
          .eq('id', user.id)

      if (updateError) {
        throw updateError
      }

      await logAuthEvent(
        user.id,
        'preferences_completed',
        {
          interests,
          city: form.city.trim() || null,
        },
      )

      setStep(3)
    } catch (preferencesError) {
      setError(
        preferencesError instanceof Error
          ? preferencesError.message
          : 'Your preferences could not be saved.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <AccessLayout wide={step === 2 && role === 'owner' && !confirmationSent}>
              {error ? (
                <ErrorAlert
                  message={error}
                  onDismiss={() => setError('')}
                />
              ) : null}

      {step === 1 && <>
        <h1>{ui("Create your account")}</h1>
        <p className={s.sub}>{ui("Already a member?")} <Link href="/auth/login">{ui("Log in")}</Link></p>
        <button type="button" className={s.alt} onClick={handleGoogleSignup} disabled={loading}>{ui("Sign up with Google")}</button>
        <div className={s.divider}>{ui("or")}</div>
        <form className={s.fields} onSubmit={handleCreateAccount}>
          <fieldset>
            <legend className={s.desktop}>{ui("I’m joining as")}</legend>
            <div className={s.roles}>
              <button type="button" aria-pressed={role === 'customer'} onClick={() => setRole('customer')}>{ui("A customer")}</button>
              <button type="button" aria-pressed={role === 'owner'} onClick={() => setRole('owner')}>{ui("A business owner")}</button>
            </div>
          </fieldset>
          <FormField label={ui("Full name")} error={fieldErrors.name}>
            <InputWithIcon icon={User} type="text" value={form.name} placeholder="Jane Smith" autoComplete="name"
              onChange={value => updateForm('name',value)} onBlur={() => validateField('name',form.name)} />
          </FormField>
          <FormField label={ui("Email address")} error={fieldErrors.email}>
            <InputWithIcon icon={Mail} type="email" value={form.email} placeholder="jane@email.com" autoComplete="email"
              onChange={value => updateForm('email',value)} onBlur={() => validateField('email',form.email)} />
          </FormField>
          <FormField label={ui("Password")} error={fieldErrors.password}>
            <PasswordField value={form.password} visible={showPassword} placeholder={ui("At least 8 characters")} autoComplete="new-password"
              onChange={value => updateForm('password',value)} onBlur={() => validateField('password',form.password)}
              onToggle={() => setShowPassword(current => !current)} />
          </FormField>
          <details><summary>{ui("Optional profile details")}</summary>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label={ui("Country or cultural origin")}
            hint={ui("Optional")}
          >
            <select
              value={form.country}
              onChange={(event) =>
                updateForm(
                  'country',
                  event.target.value,
                )
              }
              className={selectClassName}
            >
              <option value="">
                {ui("Select an option")}
              </option>

              <option value="pan_african">
                {ui("🌍 Pan-African")}
              </option>

              <option value="multiple">
                {ui("Multiple countries")}
              </option>

              {Object.entries(AFRICAN_FLAGS).map(
                ([code, flag]) => (
                  <option key={code} value={code}>
                    {flag} {code}
                  </option>
                ),
              )}

              <option value="other">{ui("Other")}</option>
              <option value="prefer_not_to_say">
                {ui("Prefer not to say")}
              </option>
            </select>
          </FormField>

          <FormField
            label={ui("Background")}
            hint={ui("Optional")}
          >
            <select
              value={form.origin}
              onChange={(event) =>
                updateForm(
                  'origin',
                  event.target.value,
                )
              }
              className={selectClassName}
            >
              <option value="">
                {ui("Select an option")}
              </option>

              <option value="african">
                {ui("African")}
              </option>

              <option value="diaspora">
                {ui("African diaspora")}
              </option>

              <option value="non_african">
                {ui("Friend of the community")}
              </option>

              <option value="prefer_not_to_say">
                {ui("Prefer not to say")}
              </option>
            </select>
          </FormField>
        </div>

        <FormField
          label={ui("Gender")}
          hint={ui("Optional")}
        >
          <select
            value={form.gender}
            onChange={(event) =>
              updateForm('gender', event.target.value)
            }
            className={selectClassName}
          >
            <option value="">
              {ui("Prefer not to say")}
            </option>

            <option value="female">{ui("Female")}</option>
            <option value="male">{ui("Male")}</option>
            <option value="non_binary">
              {ui("Non-binary")}
            </option>
            <option value="self_describe">
              {ui("Prefer to self-describe")}
            </option>
          </select>
        </FormField>

          </details>
          <label className={s.check}>
            <input required type="checkbox"/>
            <span>{ui("I agree to the")} <Link href="/terms">{ui("Terms")}</Link> {ui("and")} <Link href="/privacy">{ui("Privacy Policy")}</Link></span>
          </label>
          <button type="submit" className={s.submit} disabled={loading}>{loading ? ui('Creating account…') : ui('Create account')}</button>
        </form>
        <p className={s.note}>{ui("Free forever for customers.")} <span className={s.desktop}>{ui("Basic business listings are free too.")}</span></p>
      </>}
              {step === 2 &&
              confirmationSent ? (
                <ConfirmationStep
                  email={form.email}
                  onBack={() => {
                    setConfirmationSent(false)
                    setStep(1)
                  }}
                />
              ) : null}

              {step === 2 &&
              role === 'owner' &&
              !confirmationSent ? (
                <BusinessSetupStep
                  form={form}
                  loading={loading}
                  onBack={() => setStep(1)}
                  onSubmit={handleSaveBusiness}
                />
              ) : null}

              {step === 2 &&
              role === 'customer' &&
              !confirmationSent ? (
                <CustomerPreferencesStep
                  interests={interests}
                  city={form.city}
                  loading={loading}
                  onToggleInterest={toggleInterest}
                  onCityChange={(value) =>
                    updateForm('city', value)
                  }
                  onBack={() => setStep(1)}
                  onSubmit={handleSavePreferences}
                />
              ) : null}

              {step === 3 ? (
                <SuccessStep
                  role={role}
                  onContinue={() =>
                    router.push(
                      role === 'owner'
                        ? '/dashboard'
                        : '/search',
                    )
                  }
                />
              ) : null}
    </AccessLayout>
  )
}

function BusinessSetupStep({
  form,
  loading,
  onBack,
  onSubmit,
}: {
  form: AccountForm
  loading: boolean
  onBack: () => void
  onSubmit: (values: BusinessFormValues) => void
}) {
  const ui = useTranslator()

  return (
    <>
      <BackButton onClick={onBack} />

      <FormHeading
        eyebrow="Business profile"
        title={ui("Tell us about your business")}
        description={ui("Add the details customers need to discover, understand, and contact your business. You can update everything later.")}
      />

      <div className="mt-7">
        <BusinessDetailsForm
          initialValues={{
            ...EMPTY_BUSINESS_FORM,
            country: form.country,
            cover_image: form.coverImage,
            email: form.email,
          }}
          onSubmit={onSubmit}
          loading={loading}
          submitLabel="Create my business listing"
          imageFolder={form.email.replace(
            /[^a-zA-Z0-9]/g,
            '_',
          )}
        />
      </div>
    </>
  )
}

function CustomerPreferencesStep({
  interests,
  city,
  loading,
  onToggleInterest,
  onCityChange,
  onBack,
  onSubmit,
}: {
  interests: string[]
  city: string
  loading: boolean
  onToggleInterest: (label: string) => void
  onCityChange: (value: string) => void
  onBack: () => void
  onSubmit: () => void
}) {
  const ui = useTranslator()

  return (
    <>
      <BackButton onClick={onBack} />

      <FormHeading
        eyebrow="Personalize your experience"
        title={ui("What are you interested in?")}
        description={ui("Select the categories you want to discover. You can change these preferences later.")}
      />

      <div className="mt-7 grid grid-cols-2 gap-3">
        {INTERESTS.map((interest) => {
          const selected = interests.includes(
            interest.label,
          )

          return (
            <button
              key={interest.label}
              type="button"
              aria-pressed={selected}
              onClick={() =>
                onToggleInterest(interest.label)
              }
              className="relative rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 hover:shadow-sm"
              style={{
                borderColor: selected
                  ? BRAND.green
                  : '#E5E7EB',
                backgroundColor: selected
                  ? BRAND.lightMint
                  : '#FFFFFF',
              }}
            >
              {selected ? (
                <span
                  className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full text-white"
                  style={{
                    backgroundColor: BRAND.green,
                  }}
                >
                  <Check size={12} />
                </span>
              ) : null}

              <span className="text-2xl">
                {interest.icon}
              </span>

              <p className="mt-3 pr-5 text-xs font-bold leading-5 text-gray-800">
                {ui(interest.label)}
              </p>
            </button>
          )
        })}
      </div>

      <div className="mt-6">
        <FormField
          label={ui("Your city")}
          hint={ui("Optional")}
        >
          <InputWithIcon
            icon={MapPin}
            type="text"
            value={city}
            placeholder={ui("e.g. Houston")}
            onChange={onCityChange}
          />
        </FormField>
      </div>

      <button
        type="button"
        disabled={loading}
        onClick={onSubmit}
        className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-bold text-white transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
        style={{ backgroundColor: BRAND.primary }}
      >
        {loading ? (
          <>
            <Loader2
              size={16}
              className="animate-spin"
            />
            {ui("Saving preferences…")}
          </>
        ) : (
          <>
            {ui("Finish creating my account")}
            <ArrowRight size={16} />
          </>
        )}
      </button>

      <button
        type="button"
        disabled={loading}
        onClick={onSubmit}
        className="mt-3 w-full text-center text-xs font-semibold text-gray-400 hover:text-gray-600"
      >
        {ui("Skip for now")}
      </button>
    </>
  )
}

function ConfirmationStep({
  email,
  onBack,
}: {
  email: string
  onBack: () => void
}) {
  const ui = useTranslator()

  return (
    <div className="py-8 text-center">
      <div
        className="mx-auto flex h-20 w-20 items-center justify-center rounded-full"
        style={{ backgroundColor: BRAND.mint }}
      >
        <Mail
          size={32}
          style={{ color: BRAND.primary }}
        />
      </div>

      <h1 className="mt-6 text-2xl font-extrabold text-gray-950">
        {ui("Check your email")}
      </h1>

      <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-gray-500">
        {ui("We sent a confirmation link to")}{' '}
        <strong className="text-gray-800">
          {email}
        </strong>
        {ui(". Open the message and confirm your email address to activate your account.")}
      </p>

      <div
        className="mx-auto mt-7 max-w-sm rounded-2xl border p-4 text-left"
        style={{
          backgroundColor: BRAND.lightMint,
          borderColor: '#C7E9DD',
        }}
      >
        <p
          className="flex items-center gap-2 text-sm font-bold"
          style={{ color: BRAND.primary }}
        >
          <ShieldCheck size={17} />
          {ui("Didn't receive it?")}
        </p>

        <p className="mt-2 text-xs leading-5 text-gray-500">
          {ui("Check your spam or promotions folder. Make sure the email address above is correct before trying again.")}
        </p>
      </div>

      <button
        type="button"
        onClick={onBack}
        className="mt-6 text-sm font-bold hover:underline"
        style={{ color: BRAND.primary }}
      >
        {ui("Change email address")}
      </button>
    </div>
  )
}

function SuccessStep({
  role,
  onContinue,
}: {
  role: Role | null
  onContinue: () => void
}) {
  const ui = useTranslator()

  const owner = role === 'owner'

  const ownerBenefits = [
    {
      title: 'Business profile created',
      description:
        'Customers can now discover your listing.',
    },
    {
      title: 'Ready for customer reviews',
      description:
        'Share your profile and build your reputation.',
    },
    {
      title: 'Dashboard access enabled',
      description:
        'Manage your listing, photos, products, and insights.',
    },
  ]

  return (
    <div className="py-6 text-center">
      <div
        className="mx-auto flex h-20 w-20 items-center justify-center rounded-full"
        style={{ backgroundColor: BRAND.mint }}
      >
        <Check
          size={34}
          style={{ color: BRAND.green }}
        />
      </div>

      <h1 className="mt-6 text-2xl font-extrabold text-gray-950">
        {owner
          ? ui('Your business profile is ready')
          : ui('Welcome to Markeetee')}
      </h1>

      <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-gray-500">
        {owner
          ? ui('You can now manage your business information and start building your visibility on Markeetee.')
          : ui('Your account is ready. Start discovering African-owned businesses near you.')}
      </p>

      {owner ? (
        <div className="mt-7 space-y-3 text-left">
          {ownerBenefits.map((benefit) => (
            <div
              key={benefit.title}
              className="flex items-start gap-3 rounded-2xl p-4"
              style={{
                backgroundColor: BRAND.lightMint,
              }}
            >
              <div
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                style={{
                  backgroundColor: BRAND.mint,
                  color: BRAND.primary,
                }}
              >
                <Check size={14} />
              </div>

              <div>
                <p className="text-sm font-bold text-gray-900">
                  {benefit.title}
                </p>

                <p className="mt-1 text-xs leading-5 text-gray-500">
                  {benefit.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      <button
        type="button"
        onClick={onContinue}
        className="mt-8 flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-bold text-white transition hover:opacity-95"
        style={{ backgroundColor: BRAND.primary }}
      >
        {owner
          ? ui('Go to my dashboard')
          : ui('Explore businesses')}

        <ArrowRight size={16} />
      </button>
    </div>
  )
}

function FormHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string
  title: string
  description: string
}) {
  const ui = useTranslator()

  return (
    <div>
      <p
        className="text-xs font-bold uppercase tracking-[0.13em]"
        style={{ color: BRAND.green }}
      >
        {eyebrow}
      </p>

      <h1 className="mt-3 text-2xl font-extrabold leading-tight text-gray-950 sm:text-3xl">
        {ui(title)}
      </h1>

      <p className="mt-3 text-sm leading-7 text-gray-500">
        {ui(description)}
      </p>
    </div>
  )
}

function BackButton({
  onClick,
}: {
  onClick: () => void
}) {
  const ui = useTranslator()

  return (
    <button
      type="button"
      onClick={onClick}
      className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-gray-400 transition hover:text-gray-700"
    >
      <ChevronLeft size={16} />
      {ui("Back")}
    </button>
  )
}

function FormField({
  label,
  hint,
  required,
  error,
  children,
}: {
  label: string
  hint?: string
  required?: boolean
  error?: string
  children: React.ReactNode
}) {
  const ui = useTranslator()

  return (
    <div>
      <label className="mb-2 block text-sm font-bold text-gray-800">
        {ui(label)}

        {required ? (
          <span className="ml-1 text-red-500">
            *
          </span>
        ) : null}

        {hint ? (
          <span className="ml-2 text-xs font-normal text-gray-400">
            {ui(hint)}
          </span>
        ) : null}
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
  placeholder,
  autoComplete,
  onChange,
  onBlur,
  onToggle,
}: {
  value: string
  visible: boolean
  placeholder: string
  autoComplete: string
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
        placeholder={ui(placeholder)}
        autoComplete={autoComplete}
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
      className="mb-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3"
    >
      <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
        !
      </div>

      <p className="flex-1 text-sm leading-6 text-red-700">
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

async function geocodeBusinessAddress(
  values: BusinessFormValues,
): Promise<{
  lat: number | null
  lng: number | null
}> {
  const apiKey =
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY

  const address = [
    values.street,
    values.city,
    values.state,
    values.zip,
    'USA',
  ]
    .filter(Boolean)
    .join(', ')

  if (!apiKey || !address) {
    return {
      lat: null,
      lng: null,
    }
  }

  try {
    const response = await fetch(
      `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
        address,
      )}&key=${apiKey}`,
    )

    if (!response.ok) {
      return {
        lat: null,
        lng: null,
      }
    }

    const result = await response.json()

    const location =
      result.results?.[0]?.geometry?.location

    return {
      lat:
        typeof location?.lat === 'number'
          ? location.lat
          : null,

      lng:
        typeof location?.lng === 'number'
          ? location.lng
          : null,
    }
  } catch {
    return {
      lat: null,
      lng: null,
    }
  }
}

const inputClassName =
  'w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10'

const selectClassName =
  'w-full appearance-none rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10'
