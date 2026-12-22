import type { AppOverview } from '../../../types'
import { splitPrefix } from '../../../src/views/text'
import { type RunSummary, statusOf } from '../library/runs'

const NOTHING_DONE = '0 of '

export const RunCard = ({ run, overview, isShown }: { run: RunSummary; overview: AppOverview; isShown: boolean }) => {
  const { prefix, rest } = splitPrefix(run.title)
  const status = statusOf(run, overview)
  const hasProgress = !run.isDone && run.count && !run.count.startsWith(NOTHING_DONE)
  return (
    <a className="run-card card" href={`#/runs/${encodeURIComponent(run.key)}`} aria-current={isShown ? 'page' : undefined}>
      <strong>{rest || run.key}</strong>
      {(rest || status) && (
        <span className="run-card-line muted">
          {rest && <span>{run.key}</span>}<span className="push one-line">{prefix}</span>{hasProgress && <span>{run.count}</span>}
          {status && <span className={`run-status ${status.tone}`}>{status.text}</span>}
        </span>
      )}
    </a>
  )
}
