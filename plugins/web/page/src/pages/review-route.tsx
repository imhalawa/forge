import { lazy, Suspense } from 'react'

import { Empty } from '../atoms/empty'
import { useAsked } from '../hooks/use-asked'
import { reviewerIn } from '../domain/plugin-needs'
import type { PluginOverview } from '../domain/plugin'
import { ProblemNotice } from '../molecules/problem-notice'
type Props = Parameters<typeof import('./review-page').ReviewPage>[0]

const Outdated = () => <Empty title="Forge was rebuilt">Reload this page to open the review.</Empty>

const ReviewPage = lazy(async () => {
  const page = await import('./review-page').catch(() => undefined)
  return { default: page?.ReviewPage ?? Outdated }
})

export const ReviewRoute = ({ address, layout, onLayout }: Props) => {
  const plugins = useAsked<PluginOverview[]>('plugins.list')

  if (!plugins.value) return <ProblemNotice problem={plugins.problem} />
  if (!reviewerIn(plugins.value)) return <Empty title="No review here">No running plugin offers a review.</Empty>
  return (
    <Suspense fallback={<Empty title="Reading the change" />}>
      <ReviewPage key={address} address={address} layout={layout} onLayout={onLayout} />
    </Suspense>
  )
}
