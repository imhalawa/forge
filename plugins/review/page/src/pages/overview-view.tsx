import { useEffect } from 'react'
import { Empty, ProblemNotice, type ViewProps } from '@imhalawa/forge-web/ui'

import { inReadingOrder } from '../domain/reading-order'
import type { Picking } from '../domain/review'
import { useReview } from '../hooks/use-review'
import { Overview } from '../organisms/overview'

const OverviewView = ({ shell, address = '' }: ViewProps) => {
  const { review, problem, isBusy, change } = useReview(shell, address)
  const { files, groups } = inReadingOrder(review?.files ?? [], review?.summary)
  const [pick, setPick] = shell.useContext<Picking>('review:pick')
  useEffect(() => shell.title('Overview'), [shell])

  return (
    <div className="review-recap">
      <ProblemNotice problem={problem} />
      {review && files.length === 0 && <Empty title="No changes to review" />}
      {review && files.length > 0 && (
        <Overview summary={review.summary} groups={groups} isBusy={isBusy}
          onShow={path => setPick({ address, path, at: (pick?.at ?? 0) + 1 })}
          onAsk={() => { if (!isBusy) void change('ask-agent-review') }} />
      )}
    </div>
  )
}

export default OverviewView
