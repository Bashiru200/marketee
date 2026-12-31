import { Page, Block, Pills, Rows, Rail } from '@/components/ui/Skeletons'

export default function Loading() {
  return <Page label="profile">
    <Block className="h-72"/>
    <Pills/>
    <div className="grid lg:grid-cols-[62fr_34fr] gap-8"><Rows compact/><Rail/></div>
  </Page>
}
