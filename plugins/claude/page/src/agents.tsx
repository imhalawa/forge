import type { ViewProps } from '@imhalawa/forge-web/ui'

import { nestedUnder } from './domain/nesting'
import { useChoice } from './hooks/use-choice'
import { SessionRows } from './molecules/session-rows'

const Agents = ({ shell }: ViewProps) => {
  const { ofTask, everyone, session, pick } = useChoice(shell)
  const agents = nestedUnder(ofTask, everyone)
  const open = (address: string) => {
    pick(address)
    shell.reveal('claude:chat')
  }
  if (agents.length === 0) return <p className="muted panel-words">No agent works on this.</p>
  return (
    <div className="claude">
      <SessionRows agents={agents} chosen={session?.address} onPick={open} />
    </div>
  )
}

export default Agents
