'use client'
import { useTranslator } from '@/lib/useLocale'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Lock, Eye, EyeOff, Loader2, CheckCircle2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'

export default function ResetPasswordPage() {
  const ui = useTranslator()

  const router   = useRouter()
  const supabase = createClient()

  const [password,  setPassword]  = useState('')
  const [confirm,   setConfirm]   = useState('')
  const [showPass,  setShowPass]  = useState(false)
  const [loading,   setLoading]   = useState(false)
  const [error,     setError]     = useState('')
  const [done,      setDone]      = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (password !== confirm) { setError('Passwords do not match'); return }
    if (password.length < 8)  { setError('Password must be at least 8 characters'); return }
    setLoading(true); setError('')

    const { error: err } = await supabase.auth.updateUser({ password })
    if (err) { setError(err.message); setLoading(false); return }

    setDone(true)
    setTimeout(() => router.push('/'), 3000)
  }

  if (done) return (
    <div className="recovery min-h-screen flex items-center justify-center bg-[#FBF7EF] p-4">
      <div className="bg-white rounded-2xl border border-gray-100 p-10 max-w-md w-full text-center">
        <CheckCircle2 size={40} className="mx-auto mb-4" style={{ color: '#1D9E75' }} />
        <h1 className="text-xl font-bold text-gray-900 mb-2">{ui("Password updated!")}</h1>
        <p className="text-sm text-gray-500">{ui("Redirecting you to the home page…")}</p>
      </div>
    </div>
  )

  return (
    <div className="recovery min-h-screen flex items-center justify-center bg-[#FBF7EF] p-4">
      <div className="bg-white rounded-2xl border border-gray-100 p-8 max-w-md w-full">

        <div className="flex items-center gap-2 mb-8">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-bold text-sm"
            style={{ background: '#1D9E75' }}>M</div>
          <span className="font-bold text-xl text-gray-900">Markeetee</span>
        </div>

        <h1 className="text-xl font-semibold text-gray-900 mb-1">{ui("Choose a new password")}</h1>
        <p className="text-sm text-gray-500 mb-6">{ui("Choose a strong password for your account.")}</p>

        {error && (
          <div className="mb-4 px-4 py-3 rounded-xl text-sm text-red-700 bg-red-50 border border-red-100">{ui(error)}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1.5">{ui("New password")}</label>
            <div className="relative">
              <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              <input type={showPass ? 'text' : 'password'} value={password}
                onChange={e => setPassword(e.target.value)} placeholder={ui("Min. 8 characters")}
                required minLength={8}
                className="w-full pl-9 pr-10 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:border-transparent" />
              <button type="button" onClick={() => setShowPass(!showPass)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1.5">{ui("Confirm password")}</label>
            <div className="relative">
              <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              <input type="password" value={confirm}
                onChange={e => setConfirm(e.target.value)} placeholder={ui("Repeat your password")}
                required
                className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:border-transparent" />
            </div>
          </div>
          <meter aria-label={ui("Password suggestions met")} className="w-full" max={3} value={[password.length>=8,/\d/.test(password),/[^a-zA-Z0-9]/.test(password)].filter(Boolean).length}/>
          {['8 or more characters','One number','One symbol'].map((label,i)=><p className="text-sm" key={label}>{[password.length>=8,/\d/.test(password),/[^a-zA-Z0-9]/.test(password)][i]?'✓':'○'} {ui(label)}</p>)}
          <button type="submit" disabled={loading}
            className="w-full py-2.5 text-white rounded-xl text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
            style={{ background: '#1D9E75' }}>
            {loading ? <><Loader2 size={15} className="animate-spin" />{ui("Updating…")}</> : ui('Update password')}
          </button>
        </form>

        <p className="text-center text-sm text-gray-400 mt-5">
          <Link href="/auth/login" className="hover:text-green-600 transition-colors">{ui("Back to sign in")}</Link>
        </p>
      </div>
    </div>
  )
}
