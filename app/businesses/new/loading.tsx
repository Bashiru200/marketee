import { Page, Fields, Rail } from '@/components/ui/Skeletons'

export default function Loading() {
  return <Page label="listing form">
    <div className="grid lg:grid-cols-[320px_1fr] gap-10 items-start">
      <Rail/>
      <div className="skeleton-card p-7"><Fields count={6}/></div>
    </div>
  </Page>
}
