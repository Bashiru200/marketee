import { Page, Heading, Pills, Rows, Rail } from '@/components/ui/Skeletons'

export default function Loading() {
  return <Page label="reviews">
    <Heading/><Pills/>
    <div className="grid lg:grid-cols-[73fr_24fr] gap-8"><Rows/><Rail/></div>
  </Page>
}
