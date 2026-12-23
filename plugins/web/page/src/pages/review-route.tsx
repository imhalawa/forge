import { Empty } from '../atoms/empty'
import { useAsked } from '../library/live'
import { addressFor, reviewSources } from '../library/plugin-needs'
import type { PluginOverview } from '../library/types'
import { ProblemNotice } from '../molecules/problem-notice'
import { ReviewPage } from './review-page'

export const ReviewRoute = ({ address }: { address: string }) => {
  const plugins = useAsked<PluginOverview[]>('plugins.list')
  const sources = reviewSources(plugins.value ?? [])

  if (!plugins.value) return <ProblemNotice problem={plugins.problem} />
  if (!sources) {
    return <Empty title="No review here">No running plugin offers both the review and the changed files.</Empty>
  }
  return <ReviewPage review={addressFor(sources.review, address)} code={addressFor(sources.code, address)} />
}
