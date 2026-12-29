import { Tab, TabList } from '@fluentui/react-components'
import { useState } from 'react'
import { ProblemNotice, type ViewProps } from '@imhalawa/forge-web/ui'

import { nestedUnder } from './domain/nesting'
import { useChoice } from './hooks/use-choice'
import { AllSessions, type SessionGroup } from './molecules/all-sessions'
import { SessionRows } from './molecules/session-rows'

const Agents = ({ shell }: ViewProps) => {
  const { ofTask, everyone, session, pick } = useChoice(shell)
  const [scope, setScope] = useState('work')
  const all = shell.useAsk<{ groups: SessionGroup[] }>(scope === 'all' ? 'list-all-sessions' : undefined)
  const agents = nestedUnder(ofTask, everyone)
  const open = (address: string) => {
    pick(address)
    shell.reveal('claude:chat')
  }
  return (
    <div className="claude">
      <TabList size="small" aria-label="Which agents" selectedValue={scope}
        onTabSelect={(_event, data) => setScope(String(data.value))}>
        <Tab value="work">This work</Tab>
        <Tab value="all">All agents</Tab>
      </TabList>
      {scope === 'work' && agents.length === 0 && <p className="muted panel-words">No agent works on this.</p>}
      {scope === 'work' && agents.length > 0 && (
        <SessionRows agents={agents} chosen={session?.address} onPick={open} />
      )}
      {scope === 'all' && <ProblemNotice problem={all.problem} />}
      {scope === 'all' && all.value?.groups.length === 0 && <p className="muted panel-words">No agent yet.</p>}
      {scope === 'all' && <AllSessions groups={all.value?.groups ?? []} onPick={open} />}
    </div>
  )
}

export default Agents
