import { Empty } from '../atoms/empty'
import { useAsked } from '../library/live'
import { reviewerIn } from '../library/plugin-needs'
import type { PluginOverview } from '../library/types'
import { ProblemNotice } from '../molecules/problem-notice'
import { ReviewPage } from './review-page'

export const ReviewRoute = ({ address }: { address: string }) => {
  const plugins = useAsked<PluginOverview[]>('plugins.list')

  if (!plugins.value) return <ProblemNotice problem={plugins.problem} />
  if (!reviewerIn(plugins.value)) return <Empty title="No review here">No running plugin offers a review.</Empty>
  return <ReviewPage address={address} />
}
