import { useEffect } from 'react'
import { Empty, ProblemNotice, type ViewProps } from '@imhalawa/forge-web/ui'

import { useReview } from '../hooks/use-review'
import { Overview } from '../organisms/overview'

const OverviewView = ({ shell, address = '' }: ViewProps) => {
  const { review, problem, isBusy, change } = useReview(shell, address)
  const files = review?.files ?? []
  useEffect(() => shell.title('Overview'), [shell])

  return (
    <div className="review-recap">
      <ProblemNotice problem={problem} />
      {review && files.length === 0 && <Empty title="No changes to review" />}
      {review && files.length > 0 && (
        <Overview summary={review.summary} isBusy={isBusy}
          onAsk={() => { if (!isBusy) void change('ask-agent-review') }} />
      )}
    </div>
  )
}

export default OverviewView
