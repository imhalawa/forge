import { useMemo } from 'react'

import type { Failure } from '../core-client/core-client'
import { withAskingAgents } from '../domain/asking-agents'
import { drawingProblem } from '../domain/drawable-rows'
import { finishedLast } from '../domain/needs'
import type { Link, Session } from '../domain/session'
import type { DrawnNode } from '../domain/tree-node'
import { itemOf } from '../domain/work-item'
import { useAsked } from './use-asked'

export const unreadable = (answer: unknown): Failure | undefined => {
  const problem = drawingProblem(answer)
  return problem ? { code: 'invalid-answer', message: `This page cannot be drawn. ${problem}` } : undefined
}

const VIEW_QUERY = 'read-view'

export const useWork = (view: string | undefined, sessions: Session[], links: Link[]) => {
  const method = view ? 'request' : undefined
  const { value, problem, reload } = useAsked<{ roots: DrawnNode[] }>(method, { name: VIEW_QUERY, address: view })

  const { tasks, undrawable } = useMemo(() => {
    const undrawable = value && unreadable(value)
    const roots = value && !undrawable ? value.roots : []
    return { undrawable, tasks: finishedLast(withAskingAgents(roots.map(itemOf), sessions, links)) }
  }, [value, sessions, links])

  return { tasks, isRead: value !== undefined, problem: problem ?? undrawable, reload }
}
