'use client'
import { useTranslator } from '@/lib/useLocale'
import { useState, useRef } from 'react'
import { Star, Loader2, LogIn, ImageIcon, X, CheckCircle2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth'
import Link from 'next/link'
import { REVIEW_MEDIA_COUNT, REVIEW_MEDIA_LIMIT, reviewMediaExtensions } from '@/lib/reviewMedia'
import { uploadReviewMedia } from '@/lib/uploadReviewMedia'

interface Props {
  businessId: string
  hasReviewed: boolean
  onSubmitted: () => void
}

export default function ReviewForm({ businessId, hasReviewed, onSubmitted }: Props) {
  const ui = useTranslator()

  const supabase = createClient()
  const { user, isLoggedIn } = useAuth()
  const fileRef = useRef<HTMLInputElement>(null)

  const [rating, setRating] = useState(0)
  const [hover, setHover] = useState(0)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [photos, setPhotos] = useState<File[]>([])
  const [previews, setPreviews] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const draft = 'review:' + user?.id + ':' + businessId
  const [tags, tag] = useState<string[]>([])
  const [notice, tell] = useState('')
  const [done, setDone] = useState(false)

  // ── Add photos ────────────────────────────────────────────────────────
  function handleFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (files.some((file) => !Object.hasOwn(reviewMediaExtensions, file.type) || file.size > REVIEW_MEDIA_LIMIT)) {
      setError('Choose a supported photo or video up to 20 MB per file.')
      return
    }
    setError('')
    const selected = files.slice(0, REVIEW_MEDIA_COUNT - photos.length)
    setPhotos((current) => [...current, ...selected])
    setPreviews((current) => [...current, ...selected.map((file) => URL.createObjectURL(file))])
  }

  function removePhoto(index: number) {
    URL.revokeObjectURL(previews[index])
    setPhotos((current) => current.filter((_, i) => i !== index))
    setPreviews((current) => current.filter((_, i) => i !== index))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!user || loading) return
    if (!rating) {
      setError('Please select a star rating')
      return
    }
    if (body.length + tags.join(' · ').length + 2 > 1000 && tags.length)
      return setError('Shorten your review to include your highlights.')
    if (!body.trim()) {
      setError('Please write a review')
      return
    }
    setLoading(true)
    setError('')

    let attachments: Awaited<ReturnType<typeof uploadReviewMedia>> | undefined
    try {
      attachments = await uploadReviewMedia(supabase, user.id, photos)
      const { error } = await supabase.from('reviews').insert({
        business_id: businessId,
        user_id: user.id,
        rating,
        title: title.trim() || null,
        body: [body.trim(), tags.join(' · ')].filter(Boolean).join('\n\n'),
        verified: false,
        helpful: 0,
        images: attachments.urls,
      })
      if (error) {
        throw new Error(error.code === '23505' ? 'You have already reviewed this business.' : error.message)
      }
    } catch (error) {
      await attachments?.remove()
      setError(error instanceof Error ? error.message : 'Couldn’t submit your review.')
      setLoading(false)
      return
    }
    previews.forEach((url) => URL.revokeObjectURL(url))
    try {
      localStorage.removeItem(draft)
    } catch {}
    setDone(true)
    setLoading(false)
    onSubmitted()
  }

  // ── States ────────────────────────────────────────────────────────────
  if (!isLoggedIn)
    return (
      <div className="border border-gray-100 rounded-2xl p-6 text-center bg-gray-50">
        <LogIn size={24} className="mx-auto mb-3 text-gray-400" />
        <p className="font-medium text-gray-700 mb-1">{ui("Sign in to leave a review")}</p>
        <p className="text-sm text-gray-400 mb-4">{ui("Share your experience with the community")}</p>
        <Link
          href="/auth/login"
          className="inline-block text-sm font-semibold text-white px-5 py-2 rounded-xl"
          style={{ background: '#1D9E75' }}
        >
          {ui("Sign in")}
        </Link>
      </div>
    )

  if (done)
    return (
      <div className="border border-gray-100 rounded-2xl p-6 text-center bg-green-50">
        <p className="text-3xl mb-2">🎉</p>
        <p className="font-semibold text-green-800 mb-1">{ui("Thank you for your review!")}</p>
        <p className="text-sm text-gray-500">{ui("Your review helps the community find great African businesses.")}</p>
      </div>
    )

  if (hasReviewed)
    return (
      <div className="border border-gray-100 rounded-2xl p-6 text-center bg-gray-50">
        <CheckCircle2 size={28} className="mx-auto mb-3" style={{ color: '#1D9E75' }} />
        <p className="font-medium text-gray-700 mb-1">{ui("You've already reviewed this business")}</p>
        <p className="text-sm text-gray-400">{ui("Thank you for helping the community!")}</p>
      </div>
    )

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <h3 className="font-bold text-gray-900">{ui("How was your experience?")}</h3>

      {/* Star picker */}
      <div>
        <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">
          {ui("Your rating *")}
        </label>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((i) => (
            <button
              key={i}
              type="button"
              aria-label={i + ' stars'}
              aria-pressed={rating === i}
              onClick={() => setRating(i)}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(0)}
              className="transition-transform hover:scale-110"
            >
              <Star
                size={44}
                className={i <= (hover || rating) ? 'text-[#099f79] fill-current' : 'text-gray-200'}
              />
            </button>
          ))}
        </div>
        {rating > 0 && (
          <p className="text-xs text-gray-400 mt-1 font-medium">
            {['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'][rating]}
          </p>
        )}
      </div>

      <p>{ui("What stood out?")}</p>
      <div className="chips">
        {['Quality', 'Friendly staff', 'Value', 'Cleanliness', 'Speed'].map((t) => (
          <button
            type="button"
            key={t}
            aria-pressed={tags.includes(t)}
            onClick={() => tag(tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t])}
          >
            {ui(t)}
          </button>
        ))}
      </div>

      <div>
        <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1.5">
          {ui("Headline")} <span className="font-normal normal-case text-gray-400">{ui("(optional)")}</span>
        </label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={ui("Summarise your experience")}
          maxLength={100}
          className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:border-transparent transition-all"
        />
      </div>

      {/* Body */}
      <div>
        <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1.5">
          {ui("Your review *")}
        </label>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={ui("Write your review here…")}
          rows={4}
          minLength={10}
          maxLength={1000}
          className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:border-transparent resize-none transition-all"
        />
        <p className="text-xs text-gray-400 text-right mt-1">{body.length}/1000</p>
      </div>

      {/* Photo upload */}
      <div>
        <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">
          {ui("Add photos or videos")}{' '}
          <span className="font-normal normal-case text-gray-400">{ui("(up to")} {REVIEW_MEDIA_COUNT}{ui(", 20 MB each)")}</span>
        </label>
        <div className="flex flex-wrap gap-2">
          {/* Previews */}
          {previews.map((src, i) => (
            <div key={src} className="relative w-20 h-20 rounded-xl overflow-hidden group flex-shrink-0">
              {photos[i].type.startsWith('video/') ? (
                <video src={src} muted preload="metadata" className="w-full h-full object-cover" />
              ) : (
                <img src={src} alt="" className="w-full h-full object-cover" />
              )}
              <button
                type="button"
                onClick={() => removePhoto(i)}
                disabled={loading}
                aria-label={`Remove attachment ${i + 1}`}
                className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <X size={16} className="text-white" />
              </button>
            </div>
          ))}

          {/* Add more button */}
          {photos.length < REVIEW_MEDIA_COUNT && (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={loading}
              className="w-20 h-20 rounded-xl border-2 border-dashed border-gray-200 flex flex-col items-center justify-center gap-1 hover:border-green-300 hover:bg-green-50 transition-colors flex-shrink-0"
            >
              <ImageIcon size={18} className="text-gray-300" />
              <span className="text-[10px] text-gray-400">{ui("Add media")}</span>
            </button>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept={Object.keys(reviewMediaExtensions).join(',')}
          disabled={loading}
          multiple
          className="hidden"
          onChange={handleFiles}
        />
        {photos.length > 0 && (
          <p className="text-xs text-gray-400 mt-1.5">
            {photos.length} {ui("selected · Select an attachment to remove it")}
          </p>
        )}
      </div>

      {error && <p className="text-sm text-red-500 bg-red-50 px-3 py-2 rounded-lg">{ui(error)}</p>}

      <p role="status">{notice}</p>
      <div className="flex flex-wrap gap-4 items-center justify-end">
        <button
          type="button"
          onClick={() => {
            try {
              const d = JSON.parse(localStorage.getItem(draft) || 'null')
              if (!d) return tell('No draft saved.')
              setBody(d.body)
              setRating(d.rating)
              setTitle(d.title)
              tag(d.tags)
              tell('')
            } catch {
              tell('Cannot restore draft.')
            }
          }}
        >
          {ui("Restore draft")}
        </button>
        <button
          type="button"
          className="bg-[#f3f7f5] rounded-full px-6 py-4"
          onClick={() => {
            try {
              localStorage.setItem(draft, JSON.stringify({ body, rating, title, tags }))
              tell('Draft saved on this device without photos.')
            } catch {
              tell('Cannot save draft.')
            }
          }}
        >
          {ui("Save draft")}
        </button>
        <button
          type="submit"
          disabled={loading || !rating || !body.trim()}
          className="px-8 py-4 text-white rounded-full text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          style={{ background: '#1D9E75' }}
        >
          {loading ? (
            <>
              <Loader2 size={15} className="animate-spin" /> {ui("Submitting…")}
            </>
          ) : (
            'Post review'
          )}
        </button>
      </div>
    </form>
  )
}
