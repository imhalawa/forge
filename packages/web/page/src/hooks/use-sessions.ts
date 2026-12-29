import { useEffect, useMemo, useState } from 'react'
import {
  type Answered, FOLDER_LINKS, type Link, SESSION_LINKS, sessionAddresses, type SessionFacts, sessionsFrom,
} from '@imhalawa/forge-sdk/work/session'
import type { RowNode } from '@imhalawa/forge-sdk/work/tree-node'

import { type SubAgentFacts, subAgentsFrom } from '../domain/nesting'
import type { PluginOverview } from '../domain/plugin'
import { sessionQueriesOf } from '../domain/session-queries'
import { useAsked } from './use-asked'

const NO_LINKS: Link[] = []

const useLastAnswer = <Value>(value: Value | undefined): Value | undefined => {
  const [last, setLast] = useState(value)
  useEffect(() => {
    if (value !== undefined) setLast(value)
  }, [value])
  return value ?? last
}

const useAnswers = <Value>(name: string | undefined, addresses: string[]): Answered<Value>[] | undefined => {
  const method = name && addresses.length > 0 ? 'request' : undefined
  return useLastAnswer(useAsked<Answered<Value>[]>(method, { name, addresses }).value)
}

export const useSessions = () => {
  const linked = useAsked<Link[]>('links', { names: [...SESSION_LINKS, ...FOLDER_LINKS] }).value
  const links = linked ?? NO_LINKS
  const plugins = useAsked<PluginOverview[]>('plugins.list').value
  const queries = sessionQueriesOf(plugins ?? [])
  const addresses = sessionAddresses(links)
  const nodes = useAnswers<RowNode>('read-tree-node', addresses)
  const facts = useAnswers<SessionFacts>(queries?.facts, addresses)
  const sessions = useMemo(() => sessionsFrom(nodes ?? [], facts ?? []), [nodes, facts])

  const isToldAll = nodes !== undefined && (facts !== undefined || !queries)
  const isRead = linked !== undefined && plugins !== undefined && (addresses.length === 0 || isToldAll)
  const awake = sessions.filter(session => !session.isGone).map(({ address }) => address).toSorted()
  const agents = useAnswers<{ agents: SubAgentFacts[] }>(queries?.agents, awake)
  const everyone = useMemo(() => [...sessions, ...subAgentsFrom(agents ?? [])], [sessions, agents])
  return { links, sessions, everyone, isRead }
}
