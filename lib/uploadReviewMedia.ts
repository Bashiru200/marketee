import type { SupabaseClient } from '@supabase/supabase-js'
import { REVIEW_MEDIA_BUCKET, reviewMediaExtensions } from './reviewMedia'

export async function uploadReviewMedia(supabase: SupabaseClient, userId: string, files: File[]) {
  const bucket = supabase.storage.from(REVIEW_MEDIA_BUCKET)
  const paths: string[] = []
  try {
    for (const file of files) {
      const path = `${userId}/${crypto.randomUUID()}.${reviewMediaExtensions[file.type]}`
      const { error } = await bucket.upload(path, file)
      if (error) throw error
      paths.push(path)
    }
  } catch {
    if (paths.length) await bucket.remove(paths)
    throw new Error('Couldn’t upload your media. Please try again.')
  }
  return {
    urls: paths.map(path => bucket.getPublicUrl(path).data.publicUrl),
    remove: async () => { if (paths.length) await bucket.remove(paths) },
  }
}
