import { useMemo } from 'react'
import { withAskingAgents } from '@imhalawa/forge-sdk/work/asking-agents'
import { finishedLast } from '@imhalawa/forge-sdk/work/needs'
import type { Link, Session } from '@imhalawa/forge-sdk/work/session'
import type { DrawnNode } from '@imhalawa/forge-sdk/work/tree-node'
import { itemOf } from '@imhalawa/forge-sdk/work/work-item'

import type { Failure } from '../core-client/core-client'
import { drawingProblem } from '../domain/drawable-rows'
import { useAsked } from './use-asked'

export const unreadable = (answer: unknown): Failure | undefined => {
  const problem = drawingProblem(answer)
  return problem ? { code: 'invalid-answer', message: `This page cannot be drawn. ${problem}` } : undefined
}

const TREE_QUERY = 'read-tree'

export const useWork = (hasTree: boolean, sessions: Session[], links: Link[]) => {
  const method = hasTree ? 'request' : undefined
  const { value, problem, reload } = useAsked<{ roots: DrawnNode[] }>(method, { name: TREE_QUERY })

  const { tasks, undrawable } = useMemo(() => {
    const undrawable = value && unreadable(value)
    const roots = value && !undrawable ? value.roots : []
    return { undrawable, tasks: finishedLast(withAskingAgents(roots.map(itemOf), sessions, links)) }
  }, [value, sessions, links])

  return { tasks, isRead: value !== undefined, problem: problem ?? undrawable, reload }
}
