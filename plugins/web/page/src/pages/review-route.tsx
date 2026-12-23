import { Empty } from '../atoms/empty'
import { useAsked } from '../hooks/use-asked'
import { reviewerIn } from '../domain/plugin-needs'
import type { PluginOverview } from '../domain/plugin'
import { ProblemNotice } from '../molecules/problem-notice'
import { ReviewPage } from './review-page'

export const ReviewRoute = ({ address }: { address: string }) => {
  const plugins = useAsked<PluginOverview[]>('plugins.list')

  if (!plugins.value) return <ProblemNotice problem={plugins.problem} />
  if (!reviewerIn(plugins.value)) return <Empty title="No review here">No running plugin offers a review.</Empty>
  return <ReviewPage address={address} />
}
