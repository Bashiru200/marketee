export const REVIEW_MEDIA_BUCKET = 'review-media'
export const REVIEW_MEDIA_LIMIT = 20 * 1024 * 1024
export const REVIEW_MEDIA_COUNT = 4

export const reviewMediaExtensions: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
}

export function isReviewVideo(url: string) {
  return /\.(mp4|webm|mov)(?:[?#]|$)/i.test(url)
}
