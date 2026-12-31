import type { ReactNode } from 'react'

export function Block({className = ''}: {className?: string}) {
  return <div aria-hidden="true" className={'skeleton ' + className} />
}

export function Copy() {
  return <div className="min-w-0 flex-1 space-y-3">
    <Block className="h-5 w-3/4 rounded-full" />
    <Block className="h-3 w-full rounded-full" />
    <Block className="h-3 w-1/2 rounded-full" />
  </div>
}

export function Page({children, label}: {children: ReactNode; label: string}) {
  return <div role="status" aria-label={'Loading ' + label} className="loading-page min-h-screen">
    <div className="mx-auto max-w-7xl w-[89%] space-y-7 py-8 lg:py-12">{children}</div>
  </div>
}

export function Heading() {
  return <Block className="h-8 lg:h-12 w-96 max-w-[85%] rounded-lg" />
}

export function Pills() {
  return <div className="flex gap-3">
    {[1,2,3,4].map(i=><Block key={i} className="w-24 h-10 rounded-full" />)}
  </div>
}

export function Cards() {
  return <div role="status" aria-label="Loading cards" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
    {[1,2,3,4,5,6].map(i=><div key={i} className="skeleton-card">
      <Block className="aspect-[8/5]" />
      <div className="p-5"><Copy /></div>
    </div>)}
  </div>
}

export function Rows({compact=false}: {compact?:boolean}) {
  return <div role="status" aria-label="Loading listings" className="grid gap-4 lg:gap-6">
    {[1,2,3,4].map(i=><div key={i} className="skeleton-card flex items-center">
      <Block className={compact?'size-24 lg:size-32':'w-[34%] h-[118px] lg:h-[232px]'} />
      <div className="flex-1 p-4 lg:p-6">
        <Copy />
        {!compact&&<Block className="hidden lg:block mt-5 rounded-full h-10 w-32" />}
      </div>
    </div>)}
  </div>
}

export function Rail() {
  return <div className="skeleton-card p-6 space-y-8 hidden lg:block">
    <Block className="h-11 rounded-xl" />
    {[1,2,3,4,5].map(i=><Block key={i} className="h-4 rounded-full w-4/5" />)}
  </div>
}

export function Fields({count=3}: {count?:number}) {
  return <div className="space-y-5">
    {Array.from({length:count},(_,i)=><div key={i} className="space-y-2">
      <Block className="w-28 h-4 rounded-full" />
      <Block className="h-[52px] lg:h-14 rounded-xl" />
    </div>)}
    <Block className="h-14 rounded-full" />
  </div>
}

export function AuthSkeleton({signup=false,recovery=false}: {signup?:boolean;recovery?:boolean}) {
  return <div role="status" aria-label="Loading account form" className="loading-page min-h-screen grid place-items-center py-10 px-5">
    <div className={recovery?'skeleton-card w-full max-w-[405px] p-7 space-y-8':'w-full max-w-[520px] space-y-7'}>
      <Block className="h-9 w-40 rounded-lg" />
      <Heading />
      {!recovery&&<>
        <Block className="h-14 rounded-full" />
        {signup?<Pills/>:<Block className="h-14 rounded-full" />}
      </>}
      <Fields count={signup?3:2} />
    </div>
  </div>
}

export function BusinessSkeleton({store=false}: {store?:boolean}) {
  return <div role="status" aria-label="Loading business" className="loading-page min-h-screen">
    <div className="mx-auto max-w-7xl px-5 2xl:px-0">
      {!store&&<Block className="hidden md:block my-5 h-4 w-1/3 rounded-full" />}
      <div className={store?'h-[150px] md:h-[260px] lg:h-[300px] -mx-5':'grid h-[260px] -mx-5 md:mx-0 md:h-[440px] md:grid-cols-[58fr_42fr] gap-4'}>
        <Block className="h-full" />
        {!store&&<div className="hidden md:grid grid-rows-2 gap-4"><Block/><Block/></div>}
      </div>
      <div className="py-7 flex flex-wrap gap-6 justify-between">
        <div className="w-full lg:w-1/2 space-y-4"><Heading/><Copy/></div>
        <Pills/>
      </div>
      {store?<div className="store-loading"><Cards/></div>:<div className="grid lg:grid-cols-[58fr_36fr] gap-8 lg:gap-[6%]">
        <div className="space-y-10 py-6"><Copy/><Copy/><Copy/></div>
        <div className="skeleton-card p-7"><Fields count={2}/></div>
      </div>}
    </div>
  </div>
}

export function Metrics() {
  return <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-6">
    {[1,2,3,4].map(i=><div key={i} className="skeleton-card p-5 space-y-4">
      <Block className="h-4 w-3/4 rounded-full"/>
      <Block className="h-9 w-1/2 rounded"/>
      <Block className="h-3 w-2/3 rounded-full"/>
    </div>)}
  </div>
}

export function WorkspaceSkeleton({owner=false}: {owner?:boolean}) {
  return <div role="status" aria-label="Loading dashboard" className="loading-page min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
    <div className="loading-rail hidden lg:block p-4 space-y-8">
      <Block className="w-44 h-10 mt-5 mb-16 mx-auto rounded-lg"/>
      <Block className="h-12 rounded-xl"/>
      {[1,2,3,4,5,6].map(i=><Block key={i} className="h-4 w-28 ml-6 rounded-full"/>)}
    </div>
    <div className="min-w-0">
      <div className="skeleton-card h-20 lg:h-24 flex items-center justify-between px-5 lg:px-10">
        <Block className="h-8 w-1/3 rounded-lg"/><Block className="h-12 w-1/5 rounded-full"/>
      </div>
      <div className="p-5 lg:px-10 lg:py-8 space-y-6">
        {owner&&<Block className="h-40"/>}
        <Metrics/>
        <div className="grid lg:grid-cols-[5fr_3fr] gap-6">
          <div className="skeleton-card p-6 space-y-6"><Copy/><Block className="h-48 lg:h-64"/></div>
          <div className="skeleton-card p-6 space-y-10"><Copy/><Copy/><Copy/></div>
        </div>
        <div className="skeleton-card p-6 space-y-8"><Copy/><Copy/></div>
      </div>
    </div>
  </div>
}
