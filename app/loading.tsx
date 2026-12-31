import { Block, Cards, Copy, Heading, Pills } from '@/components/ui/Skeletons'

export default function Loading() {
  return <div role="status" aria-label="Loading directory" className="loading-page min-h-screen">
    <div className="hidden lg:grid grid-cols-[57fr_43fr]">
      <div className="px-[5.55vw] py-20 space-y-10">
        <Block className="h-44 w-5/6 rounded-lg"/>
        <Copy/>
        <Block className="h-20 rounded-full"/>
        <Block className="h-4 w-3/4 rounded-full"/>
      </div>
      <Block/>
    </div>
    <div className="mx-auto w-[89%] max-w-7xl space-y-7 py-8 lg:pt-14">
      <div className="lg:hidden space-y-6">
        <Heading/><Block className="h-14 rounded-full"/><Pills/>
      </div>
      <div className="hidden lg:grid grid-cols-6 gap-5">
        {[1,2,3,4,5,6].map(i=><Block key={i} className="h-[120px]"/>)}
      </div>
      <Heading/><Cards/>
    </div>
  </div>
}
