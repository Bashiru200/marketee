'use client'
import { useTranslator } from '@/lib/useLocale'

import { useState } from 'react'

export default function ArticleShare() {
  const ui = useTranslator()

  const [message, setMessage] = useState('Share')
  async function share() {
    try {
      if (navigator.share) await navigator.share({title: document.title, url: location.href})
      else {
        await navigator.clipboard.writeText(location.href)
        setMessage('Link copied')
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) setMessage('Unable to share')
    }
  }
  return <button className="ml-auto bg-white rounded-full px-6 py-3 font-semibold text-sm" onClick={share}>{ui(message)}</button>
}
