import { requestTranslator } from '@/lib/requestLocale'
import Guide from './Guide'

export async function generateMetadata() {
  return { title: (await requestTranslator())('How Markeetee Works') }
}

export default function HowItWorksPage() {
  return <Guide />
}
