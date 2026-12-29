import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@fluentui/react-components'
import { ArrowTurnDownRightRegular, BotRegular } from '@fluentui/react-icons'
import { useState } from 'react'
import { timeSince } from '@imhalawa/forge-sdk/work/session'

import { PressButton } from '../atoms/press-button'
import { Standing } from '../atoms/standing'
import { isOver, type Nested } from '../domain/nesting'

type Props = {
  agents: Nested[]
  chosen?: string
  onPick: (address: string) => void
}

const LEVEL_PIXELS = 24
const HEADS = ['Agent', 'What it does now', 'Status', 'For']
const MARKS = /\*\*|`|^#+ /gmu

const AgentRow = ({ session, level, isChosen, onPick }: Nested & { isChosen: boolean; onPick: () => void }) => {
  const { node, standing, since, isSubAgent } = session
  const Icon = level > 0 ? ArrowTurnDownRightRegular : BotRegular
  return (
    <TableRow aria-selected={isChosen} appearance={isChosen ? 'neutral' : 'none'} tabIndex={0} onClick={onPick}
      onKeyDown={event => {
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault()
        onPick()
      }}>
      <TableCell>
        <span className="with-icon" style={{ paddingLeft: level * LEVEL_PIXELS }}>
          <Icon className="muted" fontSize={16} aria-label={level > 0 ? 'Part of the agent above' : undefined}
            aria-hidden={level === 0} />
          <span className="cut" title={node.label}>{node.label}</span>
          {isSubAgent && <span className="muted">Sub-agent</span>}
        </span>
      </TableCell>
      <TableCell>
        <span className="muted wrap two-lines-at-most">{node.note?.replace(MARKS, '') ?? 'Nothing yet'}</span>
      </TableCell>
      <TableCell><Standing standing={standing} words={node.state} /></TableCell>
      <TableCell><span className="muted">{timeSince(since)}</span></TableCell>
    </TableRow>
  )
}

export const SessionRows = ({ agents, chosen, onPick }: Props) => {
  const [showsOver, setShowsOver] = useState(false)
  const over = agents.filter(isOver).length
  const shown = agents.filter(agent => showsOver || !isOver(agent) || agent.session.address === chosen)

  return (
    <>
      <Table size="small" className="sessions-table" aria-label="Agents">
        <TableHeader>
          <TableRow>
            {HEADS.map(head => <TableHeaderCell key={head}>{head}</TableHeaderCell>)}
          </TableRow>
        </TableHeader>
        <TableBody>
          {shown.map(({ session, level }) => (
            <AgentRow key={session.address} session={session} level={level} isChosen={session.address === chosen}
              onPick={() => onPick(session.address)} />
          ))}
        </TableBody>
      </Table>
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
