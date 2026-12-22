import { Badge } from '@fluentui/react-components'
import { ChatRegular, PersonAlertRegular } from '@fluentui/react-icons'

import type { AppOverview } from '../../../types'
import { splitPrefix } from '../../../src/views/text'

export const RunCard = ({ run, isShown }: { run: AppOverview['runs'][number]; isShown: boolean }) => {
  const { prefix, rest } = splitPrefix(run.title)
  return (
    <a className="run-card card" href={`#/runs/${encodeURIComponent(run.key)}`} aria-current={isShown ? 'page' : undefined}>
      <span className="run-card-line">
        <span className="muted push">{run.key}</span>
        {run.isLive && <ChatRegular fontSize={20} className="node-icon good" aria-label="Chat open" title="Chat open" />}
        {run.needsYou > 0 && <Badge size="large" appearance="tint" color="warning" icon={<PersonAlertRegular />} aria-label={`${run.needsYou} waiting on you`} title={`${run.needsYou} waiting on you`}>{run.needsYou}</Badge>}
      </span>
      <strong>{rest || 'No title yet'}</strong>
      {(prefix || run.count) && <span className="run-card-line muted"><span className="push">{prefix}</span>{run.count && <span>{run.count}</span>}</span>}
    </a>
  )
}
