import { Page, Heading, Block, Copy } from '@/components/ui/Skeletons'

export default function Loading() {
  return <Page label="article">
    <div className="mx-auto max-w-3xl space-y-6"><Heading/><Copy/></div>
    <Block className="mx-auto max-w-6xl aspect-[28/13]"/>
    <div className="mx-auto max-w-3xl"><Copy/></div>
  </Page>
}
