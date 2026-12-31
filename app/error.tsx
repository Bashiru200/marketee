// app/error.tsx — must be a client component, no Supabase
'use client'
import { useTranslator } from '@/lib/useLocale'
import { useEffect,useState } from 'react'
import Link from 'next/link'

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const ui = useTranslator()

  const [offline,setOffline]=useState(false)
  useEffect(()=>{
    const check=()=>setOffline(!navigator.onLine)
    check()
    window.addEventListener('online',check)
    window.addEventListener('offline',check)
    return ()=>{window.removeEventListener('online',check);window.removeEventListener('offline',check)}
  },[])
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="state-panel flex flex-col items-center justify-center text-center px-4">
      <div className="text-5xl rounded-full bg-red-100 text-red-700 p-6 mb-6">!</div>
      <h1 className="text-3xl font-bold text-gray-900 mb-3">{offline?ui("You're offline"):ui("Something went wrong")}</h1>
      <p className="text-gray-500 mb-8">{offline?ui('Check your connection and try again.'):ui('An unexpected error occurred. Please try again.')}</p>
      <div className="flex gap-3">
        <button onClick={reset}
          className="text-sm font-semibold text-white px-6 py-3 rounded-full hover:opacity-90"
          style={{ background: '#1D9E75' }}>
          {ui("Try again")}
        </button>
        <Link href="/"
          className="text-sm font-semibold border-2 px-6 py-3 rounded-full hover:opacity-80"
          style={{ borderColor: '#1D9E75', color: '#1D9E75' }}>
          {ui("Go home")}
        </Link>
      </div>
    </div>
  )
}

