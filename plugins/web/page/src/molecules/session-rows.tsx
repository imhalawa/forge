import { ArrowTurnDownRightRegular, BotRegular } from '@fluentui/react-icons'
import { useState } from 'react'

import { PressButton } from '../atoms/press-button'
import { Standing } from '../atoms/standing'
import { isOver, type Nested } from '../domain/nesting'
import { timeSince } from '../domain/session'

type Props = {
  agents: Nested[]
  chosen?: string
  onPick: (address: string) => void
}

const LEVEL_PIXELS = 24
const MARKS = /\*\*|`|^#+ /gmu

const AgentRow = ({ session, level, isChosen, onPick }: Nested & { isChosen: boolean; onPick: () => void }) => {
  const { node, standing, since, isSubAgent } = session
  const Icon = level > 0 ? ArrowTurnDownRightRegular : BotRegular
  return (
    <button type="button" className="row sessions-grid" aria-current={isChosen} onClick={onPick}>
      <span className="with-icon" style={{ paddingLeft: level * LEVEL_PIXELS }}>
        <Icon className="muted" fontSize={16} aria-label={level > 0 ? 'Part of the agent above' : undefined}
          aria-hidden={level === 0} />
        <span className="cut" title={node.label}>{node.label}</span>
      </span>
      <span className="muted">{isSubAgent ? 'Sub-agent' : 'Session'}</span>
      <span className="muted wrap two-lines-at-most">{node.note?.replace(MARKS, '') ?? 'Nothing yet'}</span>
      <Standing standing={standing} words={node.state} />
      <span className="muted">{timeSince(since)}</span>
    </button>
  )
}

export const SessionRows = ({ agents, chosen, onPick }: Props) => {
  const [showsOver, setShowsOver] = useState(false)
  const over = agents.filter(isOver).length
  const shown = agents.filter(agent => showsOver || !isOver(agent) || agent.session.address === chosen)

  return (
    <>
      <div className="row sessions-grid row-head">
        <span>Agent</span><span>Kind</span><span>What it does now</span><span>Status</span><span>For</span>
      </div>
      {shown.map(({ session, level }) => (
        <AgentRow key={session.address} session={session} level={level} isChosen={session.address === chosen}
          onPick={() => onPick(session.address)} />
      ))}
      {over > 0 && (
        <div className="row">
          <span className="buttons">
            <PressButton onPress={() => setShowsOver(!showsOver)}>
              {showsOver ? 'Hide what is done' : `Show what is done (${over})`}
            </PressButton>
          </span>
        </div>
      )}
    </>
  )
}
