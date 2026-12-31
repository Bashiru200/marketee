import { Page, Heading, Pills, Block, Copy, Cards } from '@/components/ui/Skeletons'

export default function Loading() {
  return <Page label="journal">
    <Heading/><Pills/>
    <div className="grid lg:grid-cols-[3fr_2fr] gap-8 items-center"><Block className="aspect-[5/3]"/><Copy/></div>
    <Cards/>
  </Page>
}
