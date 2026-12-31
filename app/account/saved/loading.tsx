import { Page, Heading, Pills, Cards, Rail } from '@/components/ui/Skeletons'

export default function Loading() {
  return <Page label="saved">
    <Heading/>
    <div className="grid items-start lg:grid-cols-[260px_1fr] gap-8">
      <Rail/><div className="space-y-5"><Pills/><Cards/></div>
    </div>
  </Page>
}
