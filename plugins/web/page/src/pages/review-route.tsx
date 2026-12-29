import { lazy, Suspense } from 'react'

import { Empty } from '../atoms/empty'
import { reviewerIn } from '../domain/plugin-needs'
import type { PluginOverview } from '../domain/plugin'
type Props = Parameters<typeof import('./review-page').ReviewPage>[0] & { plugins?: PluginOverview[] }

const Outdated = () => <Empty title="Forge was rebuilt">Reload this page to open the review.</Empty>

const ReviewPage = lazy(async () => {
  const page = await import('./review-page').catch(() => undefined)
  return { default: page?.ReviewPage ?? Outdated }
})

export const ReviewRoute = ({ address, layout, onLayout, plugins }: Props) => {
  if (!plugins) return null
  if (!reviewerIn(plugins)) return <Empty title="No review here">No running plugin offers a review.</Empty>
  return (
    <Suspense fallback={<Empty title="Reading the change" />}>
      <ReviewPage key={address} address={address} layout={layout} onLayout={onLayout} />
    </Suspense>
  )
}
