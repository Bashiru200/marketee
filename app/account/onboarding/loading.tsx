import { Page, Heading, Pills, Fields } from '@/components/ui/Skeletons'

export default function Loading() {
  return <Page label="onboarding">
    <Heading/><Pills/><Pills/><Pills/><Fields count={1}/>
  </Page>
}
