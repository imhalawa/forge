import { BotRegular } from '@fluentui/react-icons'

import { Standing } from '../atoms/standing'
import { type Session, timeSince } from '../domain/session'

type Props = {
  sessions: Session[]
  chosen?: string
  onPick: (address: string) => void
}

export const SessionRows = ({ sessions, chosen, onPick }: Props) => (
  <>
    <div className="row sessions-grid row-head">
      <span>Agent</span><span>What it does now</span><span>Status</span><span>For</span>
    </div>
    {sessions.map(({ address, node, standing, since }) => (
      <button key={address} type="button" className="row sessions-grid" aria-current={address === chosen}
        onClick={() => onPick(address)}>
        <span className="with-icon">
          <BotRegular className="muted" fontSize={16} aria-hidden="true" />
          <span className="cut" title={node.label}>{node.label}</span>
        </span>
        <span className="muted wrap">{node.note ?? 'It did not say'}</span>
        <Standing standing={standing} words={node.state} />
        <span className="muted">{timeSince(since)}</span>
      </button>
    ))}
  </>
)
