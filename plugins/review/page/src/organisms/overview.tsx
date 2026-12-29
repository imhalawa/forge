import { Button, Link } from '@fluentui/react-components'
import { BotSparkleRegular, WarningRegular } from '@fluentui/react-icons'

import { namePartOf } from '../domain/file-groups'
import type { Group } from '../domain/reading-order'
import type { Summary } from '../domain/review'

type Props = {
  summary?: Summary
  groups: Group[]
  isBusy: boolean
  onShow: (path: string) => void
  onAsk: () => void
}

const AskButton = ({ isBusy, onAsk, label }: { isBusy: boolean; onAsk: () => void; label: string }) => (
  <Button size="small" icon={<BotSparkleRegular />} disabled={isBusy} onClick={onAsk}>{label}</Button>
)

export const Overview = ({ summary, groups, isBusy, onShow, onAsk }: Props) => {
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
      <h2>What changed</h2>
      <p>{summary.what}</p>
      <h2>Why</h2>
      <p>{summary.why}</p>
      {groups.map(group => (
        <div key={group.name} className="review-overview">
          <h3>{group.name}</h3>
          <ul>
            {group.rows.map(({ path, line }) => (
              <li key={path}>
                <Link as="button" title={path} onClick={() => onShow(path)}>{namePartOf(path)}</Link>
                {line && <span>{line}</span>}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}
