import { Page, Heading, Copy, Fields } from '@/components/ui/Skeletons'

export default function Loading() {
  return <Page label="contact form">
    <div className="grid lg:grid-cols-[44%_47%] justify-between gap-y-8">
      <div className="space-y-12"><Heading/><Copy/><Copy/></div>
      <div className="skeleton-card p-6"><Fields count={4}/></div>
    </div>
  </Page>
}
