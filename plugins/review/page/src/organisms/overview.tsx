import { Button } from '@fluentui/react-components'
import { BotSparkleRegular, WarningRegular } from '@fluentui/react-icons'

import type { Summary } from '../domain/review'
import { Flowchart } from '../molecules/flowchart'

type Props = {
  summary?: Summary
  isBusy: boolean
  onAsk: () => void
}

const AskButton = ({ isBusy, onAsk, label }: { isBusy: boolean; onAsk: () => void; label: string }) => (
  <Button size="small" icon={<BotSparkleRegular />} disabled={isBusy} onClick={onAsk}>{label}</Button>
)

export const Overview = ({ summary, isBusy, onAsk }: Props) => {
  if (!summary) {
    return (
      <section className="review-overview" aria-label="Overview">
        <div className="row">
          <p>No overview of this change yet.</p>
          <AskButton isBusy={isBusy} onAsk={onAsk} label="Ask an agent to review" />
        </div>
      </section>
    )
  }
  return (
    <section className="review-overview" aria-label="Overview">
      {summary.isOutdated && (
        <div className="row">
          <p><WarningRegular aria-hidden="true" /> The files changed since this was written.</p>
          <AskButton isBusy={isBusy} onAsk={onAsk} label="Ask for a new one" />
        </div>
      )}
      {summary.flow
        ? <Flowchart flow={summary.flow} />
        : (
          <div className="row">
            <p>No flowchart yet.</p>
            <AskButton isBusy={isBusy} onAsk={onAsk} label="Ask for one" />
          </div>
        )}
      <h2>How it works now</h2>
      <p>{summary.what}</p>
      <h2>Why</h2>
      <p>{summary.why}</p>
    </section>
  )
}
