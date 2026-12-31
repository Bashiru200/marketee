import { Page, Heading, Block, Cards } from '@/components/ui/Skeletons'

export default function Loading() {
  return <div className="loading-page">
    <div className="grid lg:grid-cols-2"><Block className="h-80 lg:h-[520px]"/><Block className="hidden lg:block opacity-70"/></div>
    <Page label="city guide"><Heading/><Cards/></Page>
  </div>
}
