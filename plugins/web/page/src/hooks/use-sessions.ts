import { useEffect, useMemo, useState } from 'react'

import {
  type Answered, FOLDER_LINKS, type Link, SESSION_LINKS, sessionAddresses, type SessionFacts, sessionsFrom,
} from '../domain/session'
import type { RowNode } from '../domain/tree-node'
import { useAsked } from './use-asked'

const NO_LINKS: Link[] = []

const useLastAnswer = <Value>(value: Value | undefined): Value | undefined => {
  const [last, setLast] = useState(value)
  useEffect(() => {
    if (value !== undefined) setLast(value)
  }, [value])
  return value ?? last
}

export const useSessions = () => {
  const links = useAsked<Link[]>('links', { names: [...SESSION_LINKS, ...FOLDER_LINKS] }).value ?? NO_LINKS
  const addresses = sessionAddresses(links)
  const method = addresses.length > 0 ? 'request' : undefined
  const asked = { addresses }
  const nodes = useLastAnswer(useAsked<Answered<RowNode>[]>(method, { name: 'read-tree-node', ...asked }).value)
  const facts = useLastAnswer(useAsked<Answered<SessionFacts>[]>(method, { name: 'read-session', ...asked }).value)

  const sessions = useMemo(() => sessionsFrom(nodes ?? [], facts ?? []), [nodes, facts])
  return { links, sessions }
}
