import { Page, Block, Pills, Rows } from '@/components/ui/Skeletons'

export default function Loading() {
  return <div className="loading-page">
    <div className="hidden lg:block bg-[#096451] px-[5.5%] py-7"><Block className="h-16 w-2/3 rounded-full"/></div>
    <Page label="search">
      <Pills/>
      <div className="grid lg:grid-cols-[1fr_3fr] gap-6 items-start">
        <div className="loading-rail hidden lg:block px-6 py-7 space-y-8">
          {[1,2,3,4,5,6].map(i=><Block key={i} className="h-12 rounded-full"/>)}
        </div>
        <Rows/>
      </div>
    </Page>
  </div>
}
