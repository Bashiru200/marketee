'use client'
import { useTranslator } from '@/lib/useLocale'

import * as React from 'react'
import Link from 'next/link'
import Image from 'next/image'
import {
  ArrowRight,
  BriefcaseBusiness,
  Building2,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Globe2,
  Heart,
  LockKeyhole,
  Mail,
  MapPin,
  Phone,
  Store,
  Tag,
  TrendingUp,
  UserRound,
  UsersRound,
  Loader2,
  AlertCircle,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth'
import { AFRICAN_FLAGS } from '@/lib/africanFlags'
import ImageUpload from '@/components/ui/ImageUpload'

// ── Types ─────────────────────────────────────────────────────────────────
type LocationType = 'physical' | 'online' | 'both'

interface BusinessFormData {
  businessName: string
  category: string
  locationType: LocationType
  country: string
  city: string
  state: string
  zipCode: string
  address: string
  addressLine2: string
  phone: string
  businessEmail: string
  website: string
  onlineOrderingUrl: string
  serviceArea: string
  description: string
  ownerName: string
  ownerRole: string
  accountEmail: string
  password: string
  confirmPassword: string
  agreed: boolean
}

const INITIAL_FORM: BusinessFormData = {
  businessName: '',
  category: '',
  locationType: 'physical',
  country: '',
  city: '',
  state: '',
  zipCode: '',
  address: '',
  addressLine2: '',
  phone: '',
  businessEmail: '',
  website: '',
  onlineOrderingUrl: '',
  serviceArea: '',
  description: '',
  ownerName: '',
  ownerRole: 'Owner',
  accountEmail: '',
  password: '',
  confirmPassword: '',
  agreed: false,
}

// Match your existing category IDs from africanFlags.ts / dashboard
const CATEGORIES = [
  { id: 'food', label: 'Food & Groceries' },
  { id: 'restaurant', label: 'Restaurants' },
  { id: 'fashion', label: 'Fashion & Fabric' },
  { id: 'beauty', label: 'Beauty & Hair' },
  { id: 'herbs', label: 'Herbs & Wellness' },
  { id: 'music', label: 'Music & Arts' },
  { id: 'crafts', label: 'Crafts & Decor' },
  { id: 'services', label: 'Professional Services' },
  { id: 'nightlife', label: 'Bars & Nightlife' },
]

const US_STATES = [
  'AL',
  'AK',
  'AZ',
  'AR',
  'CA',
  'CO',
  'CT',
  'DE',
  'FL',
  'GA',
  'HI',
  'ID',
  'IL',
  'IN',
  'IA',
  'KS',
  'KY',
  'LA',
  'ME',
  'MD',
  'MA',
  'MI',
  'MN',
  'MS',
  'MO',
  'MT',
  'NE',
  'NV',
  'NH',
  'NJ',
  'NM',
  'NY',
  'NC',
  'ND',
  'OH',
  'OK',
  'OR',
  'PA',
  'RI',
  'SC',
  'SD',
  'TN',
  'TX',
  'UT',
  'VT',
  'VA',
  'WA',
  'WV',
  'WI',
  'WY',
]

const BRAND = {
  dark: '#053528',
  primary: '#085041',
  green: '#1D9E75',
  mint: '#E1F5EE',
  lightMint: '#F4FBF8',
}

// ── Main component ────────────────────────────────────────────────────────
export default function BusinessNewPage() {
  const ui = useTranslator()

  const supabase = createClient()
  const { user, isLoggedIn } = useAuth()

  const [form, setForm] = React.useState<BusinessFormData>(INITIAL_FORM)
  const [showPassword, setShowPassword] = React.useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false)
  const [coverUrl, setCoverUrl] = React.useState<string | null>(null)
  const [logoUrl, setLogoUrl] = React.useState<string | null>(null)
  const [submitting, setSubmitting] = React.useState(false)
  const [error, setError] = React.useState('')
  const [success, setSuccess] = React.useState(false)

  const [step, go] = React.useState(0)
  const [hours, setHours] = React.useState('')
  const key = 'listing:' + (user?.id || 'guest')
  const steps = ['Business details', 'Location', 'Hours and photos', 'Review and submit']
  function move(i: number) {
    go(i)
    setError('')
    window.scrollTo(0, 0)
  }

  // Pre-fill for logged-in users
  React.useEffect(() => {
    if (isLoggedIn && user) {
      const metadata = user.user_metadata as { name?: string } | null
      queueMicrotask(() => {
        setForm((f) => ({
          ...f,
          accountEmail: user.email ?? '',
          ownerName: metadata?.name ?? '',
        }))
      })
    }
  }, [isLoggedIn, user])

  const hasPhysicalLocation = form.locationType === 'physical' || form.locationType === 'both'
  const hasOnlineLocation = form.locationType === 'online' || form.locationType === 'both'

  function updateField<K extends keyof BusinessFormData>(field: K, value: BusinessFormData[K]) {
    setForm((current) => ({ ...current, [field]: value }))
    setError('')
  }

  function selectLocationType(type: LocationType) {
    setForm((current) => ({ ...current, locationType: type }))
  }

  function validateForm(): string | null {
    if (!form.businessName.trim()) return 'Enter your business name.'
    if (!form.category) return 'Select a business category.'
    if (hasPhysicalLocation) {
      if (!form.city.trim()) return 'Enter the business city.'
      if (!form.state) return 'Select the business state.'
    }
    if (!form.phone.trim() && !form.businessEmail.trim() && !form.website.trim()) {
      return 'Add at least one contact method: phone, business email, or website.'
    }
    if (!form.ownerName.trim()) return 'Enter your full name.'
    if (!isLoggedIn) {
      if (!form.accountEmail.trim()) return 'Enter the email you will use to sign in.'
      if (form.password.length < 8) return 'Your password must contain at least 8 characters.'
      if (form.password !== form.confirmPassword) return 'The passwords do not match.'
    }
    if (!form.agreed) return 'You must agree to the Terms of Service and Privacy Policy.'
    return null
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (step < 3) {
      if (
        step === 0 &&
        (!form.businessName.trim() ||
          !form.category ||
          !(form.phone.trim() || form.businessEmail.trim() || form.website.trim()))
      )
        return setError('Add a name, category and at least one contact method.')
      if (step === 1 && hasPhysicalLocation && (!form.city.trim() || !form.state))
        return setError('Enter your city and state.')
      return move(step + 1)
    }

    const validationError = validateForm()
    if (validationError) {
      setError(validationError)
      return
    }

    setSubmitting(true)
    setError('')

    try {
      let userId = user?.id

      // ── Step 1: Create auth account if not logged in ─────────────────────
      if (!isLoggedIn) {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: form.accountEmail,
          password: form.password,
          options: {
            data: { name: form.ownerName, role: 'owner' },
            emailRedirectTo: `${location.origin}/auth/callback`,
          },
        })
        if (signUpError) throw new Error(signUpError.message)
        userId = data.user?.id
      }

      if (!userId) throw new Error('Could not create user account.')

      // ── Step 2: Geocode address (best effort) ────────────────────────────
      let lat: number | null = null
      let lng: number | null = null
      if (hasPhysicalLocation && process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY) {
        try {
          const addr = encodeURIComponent(`${form.address}, ${form.city}, ${form.state}, USA`)
          const geoRes = await fetch(
            `https://maps.googleapis.com/maps/api/geocode/json?address=${addr}&key=${process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY}`,
          )
          const geo = await geoRes.json()
          if (geo.results?.[0]?.geometry?.location) {
            lat = geo.results[0].geometry.location.lat
            lng = geo.results[0].geometry.location.lng
          }
        } catch {}
      }

      // ── Step 3: Create business row ──────────────────────────────────────
      const { data: biz, error: bizError } = await supabase
        .from('businesses')
        .insert({
          owner_id: userId,
          name: form.businessName,
          category: form.category,
          description: form.description,
          street: hasPhysicalLocation ? form.address : null,
          address: hasPhysicalLocation ? form.address : null,
          city: hasPhysicalLocation ? form.city : null,
          state: hasPhysicalLocation ? form.state : null,
          zip: hasPhysicalLocation ? form.zipCode : null,
          country: form.country || null,
          phone: form.phone || null,
          hours_open: hours || null,
          email: form.businessEmail || null,
          website: form.website || null,
          cover_image: coverUrl,
          logo_url: logoUrl,
          lat,
          lng,
        })
        .select('id')
        .single()

      if (bizError) throw new Error(bizError.message)

      // ── Step 4: Link profile to business ─────────────────────────────────
      await supabase
        .from('profiles')
        .update({ business_id: biz.id, role: 'owner', name: form.ownerName })
        .eq('id', userId)

      // ── Step 5: Fire welcome email (fire-and-forget) ─────────────────────
      fetch('/api/send-welcome', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, role: 'owner' }),
      }).catch(() => {})

      setSuccess(true)
      try {
        localStorage.removeItem(key)
      } catch {}
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Your business account could not be created.')
    } finally {
      setSubmitting(false)
    }
  }

  // ── Success screen ────────────────────────────────────────────────────
  if (success) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f3f7f5] px-4 py-12">
        <div className="state-panel text-center">
          <div
            className="mx-auto flex h-20 w-20 items-center justify-center rounded-full"
            style={{ backgroundColor: BRAND.mint }}
          >
            <Check size={34} style={{ color: BRAND.green }} />
          </div>
          <h1 className="mt-6 text-2xl font-extrabold text-gray-950">{ui("Your listing is live! 🎉")}</h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-gray-500">
            {ui("Welcome to Markeetee. Check your email to confirm your address and finish setting up your listing.")}
          </p>
          <Link
            href="/dashboard"
            className="mt-8 inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-bold text-white"
            style={{ backgroundColor: BRAND.primary }}
          >
            {ui("Continue to dashboard")} <ArrowRight size={16} />
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="paper workshop py-10">
      <strong className="text-emerald-700">{ui("Add your business")}</strong>
      <h1 className="mt-3 mb-12">{ui("Tell us about your business")}</h1>
      <div className="grid items-start gap-10 lg:grid-cols-[300px_1fr]">
        <ol className="bg-white p-6 grid grid-cols-4 lg:grid-cols-1">
          {steps.map((s, i) => (
            <li key={s} className="flex items-center gap-4 lg:h-18">
              <b
                className={
                  'grid size-9 place-items-center rounded-full border ' +
                  (i <= step ? 'bg-[#099f79] text-white' : 'border-[#b9ccc3]')
                }
              >
                {i + 1}
              </b>
              <span className="hidden lg:block">{ui(s)}</span>
            </li>
          ))}
        </ol>
        <form onSubmit={handleSubmit} className="bg-white p-5 sm:p-8 space-y-7">
          {step === 0 && (
            <FormSection
              icon={Store}
              title={ui("Business details")}
              description={ui("Step 1 of 4. You can save and finish later.")}
            >
              <FormField label={ui("Business name")} required className="sm:col-span-2">
                <TextInput
                  value={form.businessName}
                  onChange={(v) => updateField('businessName', v)}
                  placeholder={ui("e.g. Oga Suya CLT")}
                  icon={BriefcaseBusiness}
                  required
                />
              </FormField>

              <FormField label={ui("Category")} required>
                <SelectInput
                  value={form.category}
                  onChange={(v) => updateField('category', v)}
                  options={CATEGORIES.map((c) => c.label)}
                  values={CATEGORIES.map((c) => c.id)}
                  placeholder={ui("Select category")}
                  icon={Tag}
                  required
                />
              </FormField>

              <FormField label={ui("Business type")}>
                <select
                  value={form.locationType}
                  onChange={(e) => selectLocationType(e.target.value as LocationType)}
                >
                  <option value="physical">{ui("Physical store")}</option>
                  <option value="online">{ui("Online only")}</option>
                  <option value="both">{ui("Both")}</option>
                </select>
              </FormField>
              <FormField label={ui("Description")} className="sm:col-span-2" hint={`${form.description.length}/500`}>
                <textarea
                  value={form.description}
                  onChange={(e) => updateField('description', e.target.value)}
                  placeholder={ui("What makes your business special? What do customers love about you?")}
                  rows={4}
                  maxLength={500}
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 resize-none"
                />
              </FormField>
              <FormField label={ui("Phone number")} hint={ui("Phone, email, or website required")}>
                <TextInput
                  value={form.phone}
                  onChange={(v) => updateField('phone', v)}
                  placeholder="(704) 555-1234"
                  icon={Phone}
                  inputMode="tel"
                  type="tel"
                />
              </FormField>
              <FormField label={ui("Public business email")}>
                <TextInput
                  value={form.businessEmail}
                  onChange={(v) => updateField('businessEmail', v)}
                  placeholder="hello@yourbusiness.com"
                  icon={Mail}
                  type="email"
                />
              </FormField>
              <FormField label={ui("Website URL")} className="sm:col-span-2">
                <TextInput
                  value={form.website}
                  onChange={(v) => updateField('website', v)}
                  placeholder="https://yourbusiness.com"
                  icon={Globe2}
                  type="url"
                />
              </FormField>
            </FormSection>
          )}
          {step === 1 && (
            <FormSection
              icon={MapPin}
              title={ui("Where do you operate?")}
              description={ui("Customers use this to find you on the map and in search.")}
            >
              <FormField label={ui("Country of origin")}>
                <SelectInput
                  value={form.country}
                  onChange={(v) => updateField('country', v)}
                  options={['— None —', ...Object.entries(AFRICAN_FLAGS).map(([n, f]) => `${f} ${n}`)]}
                  values={['', ...Object.keys(AFRICAN_FLAGS)]}
                  placeholder={ui("Where is your business rooted?")}
                  icon={Globe2}
                />
              </FormField>

              {hasPhysicalLocation && (
                <>
                  <FormField label={ui("Street address")} className="sm:col-span-2">
                    <TextInput
                      value={form.address}
                      onChange={(v) => updateField('address', v)}
                      placeholder={ui("123 Main Street")}
                      icon={MapPin}
                    />
                  </FormField>
                  <FormField label={ui("Suite / apt (optional)")} className="sm:col-span-2">
                    <TextInput
                      value={form.addressLine2}
                      onChange={(v) => updateField('addressLine2', v)}
                      placeholder="Suite 200"
                    />
                  </FormField>
                  <FormField label={ui("City")} required>
                    <TextInput
                      value={form.city}
                      onChange={(v) => updateField('city', v)}
                      placeholder="Charlotte"
                      required
                    />
                  </FormField>
                  <FormField label={ui("State")} required>
                    <SelectInput
                      value={form.state}
                      onChange={(v) => updateField('state', v)}
                      options={US_STATES}
                      placeholder={ui("Select state")}
                      required
                    />
                  </FormField>
                  <FormField label={ui("ZIP code")}>
                    <TextInput
                      value={form.zipCode}
                      onChange={(v) => updateField('zipCode', v)}
                      placeholder="28215"
                      inputMode="numeric"
                    />
                  </FormField>
                </>
              )}

              {hasOnlineLocation && (
                <>
                  <FormField label={ui("Website URL")} className="sm:col-span-2">
                    <TextInput
                      value={form.website}
                      onChange={(v) => updateField('website', v)}
                      placeholder="https://yourbusiness.com"
                      icon={Globe2}
                      type="url"
                    />
                  </FormField>
                  <FormField label={ui("Online ordering URL (optional)")} className="sm:col-span-2">
                    <TextInput
                      value={form.onlineOrderingUrl}
                      onChange={(v) => updateField('onlineOrderingUrl', v)}
                      placeholder="e.g. yourbusiness.com/order"
                      type="url"
                    />
                  </FormField>
                </>
              )}
            </FormSection>
          )}
          {step === 2 && (
            <FormSection icon={Heart} title={ui("Hours and photos")} description={ui("Step 3 of 4")}>
              <FormField label={ui("Opening hours")} className="sm:col-span-2">
                <input
                  value={hours}
                  onChange={(e) => setHours(e.target.value)}
                  placeholder={ui("Monday to Friday, 9 am to 5 pm")}
                />
              </FormField>
              <FormField label={ui("Cover photo")} className="sm:col-span-1">
                <ImageUpload
                  bucket="businesses"
                  folder="temp"
                  currentUrl={coverUrl}
                  onUpload={setCoverUrl}
                  onRemove={() => setCoverUrl(null)}
                  label={ui("Upload cover")}
                />
              </FormField>
              <FormField label={ui("Logo (optional)")} className="sm:col-span-1">
                <ImageUpload
                  bucket="businesses"
                  folder="temp"
                  currentUrl={logoUrl}
                  onUpload={setLogoUrl}
                  onRemove={() => setLogoUrl(null)}
                  label={ui("Upload logo")}
                />
              </FormField>
            </FormSection>
          )}
          {step === 3 && (
            <>
              <section>
                <h2>{ui("Review and submit")}</h2>
                <p>
                  {form.businessName} · {form.category} · {form.locationType}
                </p>
                <p>{form.description}</p>
                <p>
                  {[form.address, form.city, form.state, hours, form.phone, form.businessEmail, form.website]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </section>
              {/* ── Owner info ── */}
              <FormSection
                icon={UserRound}
                title={ui("About you")}
                description={
                  isLoggedIn
                    ? ui('Confirm your name for your business listing.')
                    : ui('Use this account to manage the listing.')
                }
              >
                <FormField label={ui("Your full name")} required>
                  <TextInput
                    value={form.ownerName}
                    onChange={(v) => updateField('ownerName', v)}
                    placeholder="Adaeze Okafor"
                    icon={UserRound}
                    required
                  />
                </FormField>
                <FormField label={ui("Your role")}>
                  <TextInput
                    value={form.ownerRole}
                    onChange={(v) => updateField('ownerRole', v)}
                    placeholder={ui("Owner")}
                    icon={UsersRound}
                  />
                </FormField>

                {!isLoggedIn && (
                  <>
                    <Link
                      href={{ pathname: '/auth/login', query: { next: '/businesses/new' } }}
                      className="text-sm font-semibold text-[#085041] sm:col-span-2"
                    >
                      {ui("Already have a Markeetee account? Sign in")}
                    </Link>
                    <FormField label={ui("Account email")} required className="sm:col-span-2">
                      <TextInput
                        value={form.accountEmail}
                        onChange={(v) => updateField('accountEmail', v)}
                        placeholder="you@email.com"
                        icon={Mail}
                        type="email"
                        required
                        autoComplete="email"
                      />
                    </FormField>
                    <FormField label={ui("Password")} required hint={ui("8+ characters")}>
                      <PasswordInput
                        value={form.password}
                        onChange={(v) => updateField('password', v)}
                        visible={showPassword}
                        onToggle={() => setShowPassword((v) => !v)}
                        placeholder={ui("Create a password")}
                        autoComplete="new-password"
                      />
                    </FormField>
                    <FormField label={ui("Confirm password")} required>
                      <PasswordInput
                        value={form.confirmPassword}
                        onChange={(v) => updateField('confirmPassword', v)}
                        visible={showConfirmPassword}
                        onToggle={() => setShowConfirmPassword((v) => !v)}
                        placeholder={ui("Re-enter password")}
                        autoComplete="new-password"
                      />
                    </FormField>
                  </>
                )}
              </FormSection>

              {/* ── Terms ── */}
              <label
                className="flex items-start gap-3 rounded-2xl border border-gray-200 p-4 cursor-pointer"
                style={{ background: BRAND.lightMint }}
              >
                <input
                  type="checkbox"
                  checked={form.agreed}
                  onChange={(e) => updateField('agreed', e.target.checked)}
                  className="mt-0.5 h-5 w-5 flex-shrink-0 rounded accent-emerald-600"
                />
                <span className="text-sm text-gray-700 leading-relaxed">
                  {ui("I agree to Markeetee's")}{' '}
                  <Link href="/terms" className="font-bold underline" style={{ color: BRAND.primary }}>
                    {ui("Terms of Service")}
                  </Link>{' '}
                  {ui("and")}{' '}
                  <Link href="/privacy" className="font-bold underline" style={{ color: BRAND.primary }}>
                    {ui("Privacy Policy")}
                  </Link>
                  .
                </span>
              </label>
            </>
          )}
          {/* ── Error ── */}
          {error === "Draft saved on this device." ? <p role="status" className="text-emerald-700">{ui(error)}</p> : error && (
            <div className="flex items-start gap-2 px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-200">
              <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
              <span>{ui(error)}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-3 items-center">
            {step > 0 && (
              <button type="button" disabled={submitting} onClick={() => move(step - 1)}>
                {ui("Back")}
              </button>
            )}
            <button
              type="button"
              className="bg-[#f3f7f5] rounded-full px-6 py-4"
              onClick={() => {
                try {
                  localStorage.setItem(
                    key,
                    JSON.stringify({
                      form: { ...form, password: '', confirmPassword: '', agreed: false },
                      hours,
                      coverUrl,
                      logoUrl,
                    }),
                  )
                  setError('Draft saved on this device.')
                } catch {
                  setError('Unable to save draft.')
                }
              }}
            >
              {ui("Save draft")}
            </button>
            {step === 0 && (
              <button
                type="button"
                onClick={() => {
                  try {
                    const d = JSON.parse(localStorage.getItem(key) || 'null')
                    if (!d) return setError('No saved draft.')
                    setForm(d.form)
                    setHours(d.hours)
                    setCoverUrl(d.coverUrl)
                    setLogoUrl(d.logoUrl)
                    setError('')
                  } catch {
                    setError('Cannot restore draft.')
                  }
                }}
              >
                {ui("Restore draft")}
              </button>
            )}
            <button disabled={submitting} className="ml-auto rounded-full bg-[#099f79] text-white px-10 py-4">
              {submitting ? ui('Submitting…') : step === 3 ? ui('Submit listing') : ui('Continue')}
            </button>
          </div>
        </form>
      </div>
    </main>
  )
}
function FormSection({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: React.ElementType
  title: string
  description: string
  children: React.ReactNode
}) {
  const ui = useTranslator()

  return (
    <section>
      <div className="mb-5 flex items-start gap-3">
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
          style={{ backgroundColor: BRAND.mint }}
        >
          <Icon size={18} style={{ color: BRAND.primary }} />
        </div>
        <div>
          <h2 className="text-lg font-extrabold text-gray-950">{ui(title)}</h2>
          <p className="mt-1 text-sm leading-6 text-gray-500">{ui(description)}</p>
        </div>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">{children}</div>
    </section>
  )
}

// ── Form field wrapper ────────────────────────────────────────────────────
function FormField({
  label,
  required,
  hint,
  className = '',
  children,
}: {
  label: string
  required?: boolean
  hint?: string
  className?: string
  children: React.ReactNode
}) {
  const ui = useTranslator()

  return (
    <div className={className}>
      <label className="mb-2 block text-sm font-bold text-gray-800">
        {ui(label)}
        {required && <span className="ml-1 text-red-500">*</span>}
        {hint && <span className="ml-2 text-xs font-normal text-gray-400">{ui(hint)}</span>}
      </label>
      {children}
    </div>
  )
}

// ── Text input ────────────────────────────────────────────────────────────
function TextInput({
  value,
  onChange,
  placeholder,
  icon: Icon,
  type = 'text',
  inputMode,
  autoComplete,
  required,
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  icon?: React.ElementType
  type?: React.HTMLInputTypeAttribute
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode']
  autoComplete?: string
  required?: boolean
}) {
  const ui = useTranslator()

  return (
    <div className="relative">
      {Icon && (
        <Icon size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
      )}
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={ui(placeholder)}
        inputMode={inputMode}
        autoComplete={autoComplete}
        required={required}
        className={`w-full rounded-xl border border-gray-200 py-3 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 ${Icon ? 'pl-11 pr-4' : 'px-4'}`}
      />
    </div>
  )
}

// ── Select input (supports label/value pairs) ──────────────────────────────
function SelectInput({
  value,
  onChange,
  options,
  values,
  placeholder,
  icon: Icon,
  required,
}: {
  value: string
  onChange: (value: string) => void
  options: string[]
  values?: string[]
  placeholder?: string
  icon?: React.ElementType
  required?: boolean
}) {
  const ui = useTranslator()

  return (
    <div className="relative">
      {Icon && (
        <Icon
          size={17}
          className="pointer-events-none absolute left-4 top-1/2 z-10 -translate-y-1/2 text-gray-400"
        />
      )}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        className={`w-full appearance-none rounded-xl border border-gray-200 bg-white py-3 text-sm text-gray-900 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 ${Icon ? 'pl-11 pr-10' : 'pl-4 pr-10'}`}
      >
        {placeholder && <option value="">{ui(placeholder)}</option>}
        {options.map((opt, i) => (
          <option key={opt} value={values ? values[i] : opt}>
            {ui(opt)}
          </option>
        ))}
      </select>
      <ChevronDown
        size={17}
        className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-gray-400"
      />
    </div>
  )
}

// ── Password input ────────────────────────────────────────────────────────
function PasswordInput({
  value,
  onChange,
  visible,
  onToggle,
  placeholder,
  autoComplete,
}: {
  value: string
  onChange: (value: string) => void
  visible: boolean
  onToggle: () => void
  placeholder?: string
  autoComplete?: string
}) {
  const ui = useTranslator()

  return (
    <div className="relative">
      <LockKeyhole
        size={17}
        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
      />
      <input
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={ui(placeholder)}
        autoComplete={autoComplete}
        required
        className="w-full rounded-xl border border-gray-200 py-3 pl-11 pr-12 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
      />
      <button
        type="button"
        onClick={onToggle}
        aria-label={visible ? ui('Hide password') : ui('Show password')}
        className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 transition hover:text-gray-700"
      >
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  )
}

// ── Location option card ──────────────────────────────────────────────────
function LocationOption({
  selected,
  icon: Icon,
  title,
  description,
  onClick,
}: {
  selected: boolean
  icon: React.ElementType
  title: string
  description: string
  onClick: () => void
}) {
  const ui = useTranslator()

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className="relative rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 hover:shadow-sm"
      style={{
        borderColor: selected ? BRAND.green : '#E5E7EB',
        backgroundColor: selected ? BRAND.lightMint : '#FFFFFF',
      }}
    >
      {selected && (
        <div
          className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full"
          style={{ backgroundColor: BRAND.green }}
        >
          <Check size={12} className="text-white" />
        </div>
      )}
      <div
        className="flex h-10 w-10 items-center justify-center rounded-xl"
        style={{ backgroundColor: selected ? BRAND.mint : '#F3F4F6' }}
      >
        <Icon size={18} style={{ color: selected ? BRAND.primary : '#6B7280' }} />
      </div>
      <p className="mt-3 text-sm font-bold text-gray-900">{ui(title)}</p>
      <p className="mt-1 text-xs leading-5 text-gray-500">{ui(description)}</p>
    </button>
  )
}
