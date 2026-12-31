import { Page, Block, Heading, Rail, Fields, Copy } from '@/components/ui/Skeletons'

export default function Loading() {
  return <Page label="settings">
    <Heading/>
    <div className="grid items-start lg:grid-cols-[260px_1fr] gap-10">
      <Rail/>
      <div className="space-y-6">
        <div className="skeleton-card p-7 space-y-6"><Block className="size-20 rounded-full"/><Copy/></div>
        <div className="skeleton-card p-7"><Fields count={2}/></div>
        <div className="skeleton-card p-7"><Copy/></div>
      </div>
    </div>
  </Page>
}
