import { Block, Heading, Rows } from '@/components/ui/Skeletons'

export default function Loading() {
  return <div role="status" aria-label="Loading map" className="loading-page grid lg:grid-cols-[1fr_2fr]">
    <div className="loading-rail hidden lg:block space-y-6 p-8"><Heading/><Block className="h-14 rounded-full"/><Rows compact/></div>
    <Block className="min-h-[calc(100dvh-6rem)]"/>
  </div>
}
