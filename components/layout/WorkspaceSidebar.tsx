'use client'
import { useTranslator } from '@/lib/useLocale'
import { useAuth } from '@/lib/auth'
import { LogOut } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'

export function WorkspaceBrand({label}:{label:string}) {
  const ui = useTranslator()

  return <Link href="/" className="flex items-center gap-3 py-7 px-3">
    <Image src="/logo.png" alt="" width={40} height={40}/>
    <span><strong className="block text-xl leading-tight tracking-tight">Markeetee</strong>
      <span className="text-sm text-[#a8bfb6]">{ui(label)}</span>
    </span>
  </Link>
}

export function WorkspaceIdentity({name,role}:{name:string;role:string}) {
  const ui = useTranslator()

  const {signOut} = useAuth()
  return <div className="flex gap-2 items-center border-t border-white/15 mx-2 py-6">
    <Link href="/account/profile" className="flex flex-1 gap-3 items-center min-w-0">
    <span className="grid place-items-center rounded-full size-12 shrink-0 bg-[#d6eee5] text-[#096451] font-bold">
      {name.trim().split(/\s+/).slice(0,2).map(word => word[0]).join('').toUpperCase()}
    </span>
    <span className="min-w-0"><strong className="block truncate">{name}</strong><span className="text-sm text-[#a8bfb6]">{ui(role)}</span></span>
  </Link>
    <button aria-label={ui("Sign out")} title={ui("Sign out")} className="p-1 text-white/75 hover:text-white"
      onClick={async () => { await signOut(); window.location.assign('/') }}>
      <LogOut size={17}/>
    </button>
  </div>
}
