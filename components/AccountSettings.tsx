'use client'
import { useTranslator } from '@/lib/useLocale'
import Loading from '@/app/account/settings/loading'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Settings, Loader2, LogOut, Trash2,
  Moon, Sun, Bell, BellOff, Shield, ChevronRight,
  Mail, X, Check
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth'

export default function AccountSettings({profileOnly=false}:{profileOnly?:boolean}) {
  const ui = useTranslator()

  const router   = useRouter()
  const supabase = createClient()
  const { user, profile, isLoggedIn, loading: authLoading, signOut } = useAuth()

  const [saving,        setSaving]        = useState(false)
  const [saved,         setSaved]         = useState(false)
  const [error,         setError]         = useState('')
  const [darkMode,      setDarkMode]      = useState(false)
  const [emailNotifs,   setEmailNotifs]   = useState(true)
  const [reviewNotifs,  setReviewNotifs]  = useState(true)
  const [weeklyDigest,  setWeeklyDigest]  = useState(true)
  const [showDelete,    setShowDelete]    = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState('')
  const [deleting,      setDeleting]      = useState(false)
  const [resetSent,     setResetSent]     = useState(false)
  const [showEmailModal,setShowEmailModal]= useState(false)
  const [newEmail,      setNewEmail]      = useState('')
  const [emailSaving,   setEmailSaving]   = useState(false)
  const [emailSent,     setEmailSent]     = useState(false)
  const [emailError,    setEmailError]    = useState('')

  useEffect(() => {
    if (authLoading) return
    if (!isLoggedIn) { router.replace('/auth/login'); return }
    const preferences=user?.user_metadata?.notifications
    setEmailNotifs(preferences?.account??true)
    setReviewNotifs(preferences?.reviews??true)
    setWeeklyDigest(preferences?.weekly??true)
    // Load dark mode preference from localStorage
    const stored = localStorage.getItem('markeetee-dark-mode')
    if (stored === 'true') {
      setDarkMode(true)
      document.documentElement.classList.add('dark')
    }
  }, [authLoading, isLoggedIn, user])

  function toggleDarkMode() {
    const next = !darkMode
    setDarkMode(next)
    localStorage.setItem('markeetee-dark-mode', String(next))
    if (next) {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
  }

  function restorePreferences() {
    const preferences=user?.user_metadata?.notifications
    setEmailNotifs(preferences?.account??true)
    setReviewNotifs(preferences?.reviews??true)
    setWeeklyDigest(preferences?.weekly??true)
    setError('')
    setSaved(false)
  }

  async function savePreferences(){
    setSaving(true)
    setSaved(false)
    try {
      const result=await supabase.auth.updateUser({data:{notifications:{account:emailNotifs,reviews:reviewNotifs,weekly:weeklyDigest}}})
      setError(result.error?.message||'')
      setSaved(!result.error)
    } catch {setError('Could not save preferences. Please try again.')}
    finally {setSaving(false)}
  }

  async function handlePasswordReset() {
    await supabase.auth.resetPasswordForEmail(user?.email ?? '', {
      redirectTo: `${window.location.origin}/auth/reset-password`,
    })
    setResetSent(true)
    setTimeout(() => setResetSent(false), 5000)
  }

  async function handleChangeEmail(e: React.FormEvent) {
    e.preventDefault()
    setEmailError('')
    if (!newEmail || newEmail === user?.email) {
      setEmailError('Enter a different email address')
      return
    }
    setEmailSaving(true)

    // Supabase sends a confirmation email to the NEW address.
    // The account email only updates once that link is clicked.
    const { error } = await supabase.auth.updateUser(
      { email: newEmail },
      { emailRedirectTo: `${window.location.origin}/auth/callback?next=/account/settings` }
    )

    if (error) {
      setEmailError(error.message)
      setEmailSaving(false)
      return
    }

    setEmailSent(true)
    setEmailSaving(false)
  }

  async function handleDeleteAccount() {
    if (deleteConfirm !== 'DELETE') return
    setDeleting(true)
    try {
      if (profileOnly && user) {
        const {error}=await supabase.from('profiles').delete().eq('id',user.id)
        if(error) throw error
        await supabase.auth.signOut()
        router.push('/')
        return
      }
      const res = await fetch('/api/delete-account', { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) {
        alert(data.error ?? 'Failed to delete account. Please contact support.')
        setDeleting(false)
        return
      }
      // Sign out and redirect
      await supabase.auth.signOut()
      router.push('/?deleted=1')
    } catch {
      alert('Something went wrong. Please try again or contact support.')
      setDeleting(false)
    }
  }

  async function handleSignOut() {
    await signOut()
    router.push('/')
  }

  if (authLoading) return <Loading />

  return (
    <div className="paper settings">
      <div className="flex items-center gap-3 mb-8">
        <Settings size={22} style={{ color: '#1D9E75' }} />
        <h1 className="text-2xl font-bold text-gray-900">{ui("Account settings")}</h1>
      </div>

      <nav className="index"><a href="#personal">{ui("Personal info")}</a><a href="#security">{ui("Password and security")}</a><a href="#notifications">Notifications</a><a href="#appearance">{ui("Appearance")}</a><a href="#account">{ui("Account and deletion")}</a></nav>
      <div className="space-y-4">

        <section className="bg-white p-7" id="personal">
          <h2>{ui("Personal info")}</h2>
          <div className="flex gap-5 items-center my-6">
            <span className="size-20 overflow-hidden rounded-full grid place-items-center bg-[#d6eee5] text-[#096451] text-2xl font-bold">{profile?.avatar_url?<img className="size-full object-cover" src={profile.avatar_url} alt=""/>:profile?.name?.slice(0,2).toUpperCase()}</span>
            <a className="rounded-full bg-[#f3f7f5] px-6 py-3" href="/account/profile">{ui("Edit profile")}</a>
          </div>
          <div className="grid md:grid-cols-2 gap-5"><label>{ui("Full name")}<input readOnly className="mt-2 w-full px-4" value={profile?.name||''}/></label>
          <label>{ui("Email address")}<input readOnly className="mt-2 w-full px-4" value={user?.email||''}/></label></div>
        </section>
        {/* ── Security ── */}
        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100">
            <p id="security" className="text-xl font-bold">{ui("Security")}</p>
          </div>
          <div className="divide-y divide-gray-50">
            <div className="flex items-center justify-between px-5 py-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: '#E1F5EE' }}>
                  <Shield size={15} style={{ color: '#085041' }} />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-900">{ui("Change password")}</p>
                  <p className="text-xs text-gray-400">{ui("We'll send a reset link to")} {user?.email}</p>
                </div>
              </div>
              <button
                onClick={handlePasswordReset}
                className="text-sm font-medium px-4 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:border-green-300 hover:text-green-700 transition-colors"
              >
                {resetSent ? ui('✓ Sent!') : ui('Reset')}
              </button>
            </div>

            {/* Change email */}
            <div className="flex items-center justify-between px-5 py-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: '#E1F5EE' }}>
                  <Mail size={15} style={{ color: '#085041' }} />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-900">{ui("Change email address")}</p>
                  <p className="text-xs text-gray-400">{ui("Current:")} {user?.email}</p>
                </div>
              </div>
              <button
                onClick={() => { setShowEmailModal(true); setEmailSent(false); setNewEmail('') }}
                className="text-sm font-medium px-4 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:border-green-300 hover:text-green-700 transition-colors"
              >
                {ui("Change")}
              </button>
            </div>
          </div>
        </div>

        {/* ── Notifications ── */}
        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100">
            <p id="notifications" className="text-xl font-bold">Notifications</p>
          </div>
          <div className="divide-y divide-gray-50">
            <ToggleRow
              icon={Bell}
              label={ui("Email notifications")}
              description={ui("Receive emails about your account activity")}
              checked={emailNotifs}
              onChange={() => setEmailNotifs(!emailNotifs)}
            />
            <ToggleRow
              icon={Bell}
              label={ui("Review alerts")}
              description={ui("Get notified when someone reviews your business")}
              checked={reviewNotifs}
              onChange={() => setReviewNotifs(!reviewNotifs)}
            />
            <ToggleRow
              icon={Bell}
              label={ui("Weekly summary")}
              description={ui("Receive a weekly email with your business stats")}
              checked={weeklyDigest}
              onChange={() => setWeeklyDigest(!weeklyDigest)}
            />
          </div>
        </div>

        {/* ── Appearance ── */}
        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100">
            <p id="appearance" className="text-xl font-bold">{ui("Appearance")}</p>
          </div>
          <div className="divide-y divide-gray-50">
            <ToggleRow
              icon={darkMode ? Moon : Sun}
              label={ui("Dark mode")}
              description={ui("Switch between light and dark interface")}
              checked={darkMode}
              onChange={toggleDarkMode}
            />
          </div>
        </div>

        {/* ── Account ── */}
        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100">
            <p id="account" className="text-xl font-bold">{ui("Account")}</p>
          </div>
          <div className="divide-y divide-gray-50">
            {/* Sign out */}
            <button onClick={handleSignOut}
              className="w-full flex items-center gap-3 px-5 py-4 hover:bg-gray-50 transition-colors text-left">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-gray-100">
                <LogOut size={15} className="text-gray-500" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium text-gray-900">{ui("Sign out")}</p>
                <p className="text-xs text-gray-400">{ui("Sign out of your account on this device")}</p>
              </div>
              <ChevronRight size={15} className="text-gray-300" />
            </button>

            {/* Delete account */}
            <button onClick={() => setShowDelete(!showDelete)}
              className="w-full flex items-center gap-3 px-5 py-4 hover:bg-red-50 transition-colors text-left">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-red-50">
                <Trash2 size={15} className="text-red-400" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium text-red-500">{ui("Delete account")}</p>
                <p className="text-xs text-gray-400">{profileOnly?ui('Delete your profile and associated data'):ui('Permanently delete your account and all data')}</p>
              </div>
              <ChevronRight size={15} className="text-gray-300" />
            </button>
          </div>

          {/* Delete confirmation */}
          {showDelete && (
            <div className="mx-5 mb-5 p-4 rounded-xl border border-red-200 bg-red-50">
              <p className="text-sm font-semibold text-red-700 mb-1">{ui("Are you absolutely sure?")}</p>
              <p className="text-xs text-red-500 mb-3 leading-relaxed">
                {ui("This will permanently delete your account, all your reviews, and saved businesses. This action")} <strong>{ui("cannot be undone")}</strong>.
              </p>
              <label className="block text-xs font-medium text-red-700 mb-2">
                Type <strong>{ui("DELETE")}</strong> {ui("to confirm")}
              </label>
              <input
                value={deleteConfirm}
                onChange={e => setDeleteConfirm(e.target.value)}
                placeholder={ui("DELETE")}
                className="w-full border border-red-200 rounded-lg px-3 py-2 text-sm mb-3 focus:outline-none focus:ring-2 focus:ring-red-300 bg-white"
              />
              <div className="flex gap-2">
                <button
                  onClick={handleDeleteAccount}
                  disabled={deleteConfirm !== 'DELETE' || deleting}
                  className="flex-1 py-2 rounded-lg text-sm font-semibold text-white bg-red-500 hover:bg-red-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  {deleting ? ui('Deleting…') : ui('Delete my account')}
                </button>
                <button onClick={() => { setShowDelete(false); setDeleteConfirm('') }}
                  className="px-4 py-2 rounded-lg text-sm border border-gray-200 text-gray-600 hover:bg-gray-50">
                  {ui("Cancel")}
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-6">
          <span role="status">{error||(saved?'Notification preferences saved':'')}</span>
          <button disabled={saving} onClick={restorePreferences}>{ui("Cancel")}</button>
          <button disabled={saving} onClick={savePreferences} className="rounded-full bg-[#099f79] px-8 py-4 text-white font-semibold">{saving?ui('Saving…'):ui('Save changes')}</button>
        </div>
        {/* App info */}
        <div className="text-center pt-2">
          <p className="text-xs text-gray-400">Markeetee · Version 1.0.0</p>
          <p className="text-xs text-gray-300 mt-1">{ui("Made with ❤️ for the African diaspora")}</p>
        </div>
      </div>

      {/* ── Change email modal ── */}
      {showEmailModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.5)' }}
          onClick={() => setShowEmailModal(false)}>
          <div className="bg-white rounded-2xl w-full max-w-md shadow-xl overflow-hidden"
            onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: '#E1F5EE' }}>
                  <Mail size={16} style={{ color: '#085041' }} />
                </div>
                <h3 className="font-bold text-gray-900">{ui("Change email address")}</h3>
              </div>
              <button onClick={() => setShowEmailModal(false)} className="text-gray-400 hover:text-gray-600">
                <X size={16} />
              </button>
            </div>

            {emailSent ? (
              <div className="p-8 text-center">
                <div className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-3" style={{ background: '#E1F5EE' }}>
                  <Check size={20} style={{ color: '#1D9E75' }} />
                </div>
                <h4 className="font-bold text-gray-900 mb-2">{ui("Confirmation sent!")}</h4>
                <p className="text-sm text-gray-500 mb-5 leading-relaxed">
                  {ui("We sent a confirmation link to")} <strong>{newEmail}</strong>{ui(". Click it to finish changing your email — your current email stays active until then.")}
                </p>
                <button onClick={() => setShowEmailModal(false)}
                  className="text-sm font-medium text-gray-500 hover:text-gray-700">
                  {ui("Close")}
                </button>
              </div>
            ) : (
              <form onSubmit={handleChangeEmail} className="p-6 space-y-4">
                {emailError && (
                  <div className="px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-100">{emailError}</div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1.5">
                    {ui("Current email")}
                  </label>
                  <p className="text-sm text-gray-500 px-3 py-2.5 bg-gray-50 rounded-xl">{user?.email}</p>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1.5">
                    {ui("New email address")}
                  </label>
                  <input
                    type="email"
                    value={newEmail}
                    onChange={e => setNewEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:border-transparent"
                  />
                </div>
                <button type="submit" disabled={emailSaving}
                  className="w-full py-2.5 text-white rounded-xl text-sm font-semibold disabled:opacity-60"
                  style={{ background: '#1D9E75' }}>
                  {emailSaving ? ui('Sending…') : ui('Send confirmation link')}
                </button>
                <p className="text-xs text-gray-400 text-center">
                  {ui("We'll email a confirmation link to your new address. Your account keeps using")} {user?.email} {ui("until you confirm.")}
                </p>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function ToggleRow({
  icon: Icon, label, description, checked, onChange,
}: {
  icon: React.ElementType
  label: string
  description: string
  checked: boolean
  onChange: () => void
}) {
  const ui = useTranslator()

  return (
    <div className="flex items-center justify-between px-5 py-4">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: '#E1F5EE' }}>
          <Icon size={15} style={{ color: '#085041' }} />
        </div>
        <div>
          <p className="text-sm font-medium text-gray-900">{ui(label)}</p>
          <p className="text-xs text-gray-400">{ui(description)}</p>
        </div>
      </div>
      {/* Toggle switch */}
      <button
        type="button"
        onClick={onChange}
        className="relative inline-flex h-6 w-11 items-center rounded-full transition-colors flex-shrink-0"
        style={{ background: checked ? '#1D9E75' : '#E5E7EB' }}
      >
        <span
          className="inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform"
          style={{ transform: checked ? 'translateX(22px)' : 'translateX(2px)' }}
        />
      </button>
    </div>
  )
}